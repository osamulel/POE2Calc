import type { StoredResult } from '../../packages/database/index.js'
import { Worker } from 'node:worker_threads'
import { Cancelled, Full, InvalidInput, limits, type Planner } from './model.js'

type Operation =
  'wellEstimate' | 'purchaseCandidates' | 'optimize' | 'validateAction' | 'simulate' | 'parse'
const idle = new Set<Worker>()

// O catálogo pertence ao processo da thread. Reutilize apenas após a resposta
// final e descarte a thread inteira ao exceder tempo, cancelar ou falhar.
function acquire() {
  const cached = idle.values().next().value
  if (cached) {
    idle.delete(cached)
    cached.ref()
    return cached
  }
  const thread = new Worker(new URL('./thread.mjs', import.meta.url), {
    execArgv: [],
    resourceLimits: { maxOldGenerationSizeMb: limits.heap },
  })
  thread.on('exit', () => idle.delete(thread))
  thread.on('error', () => idle.delete(thread))
  return thread
}

function execute(
  operation: Operation,
  input: unknown,
  signal: AbortSignal,
  progress: (value: number) => void,
) {
  return new Promise<unknown>((resolve, reject) => {
    if (signal.aborted) return reject(new Cancelled())
    const thread = acquire()
    function cleanup(healthy: boolean) {
      clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
      thread.off('exit', onExit)
      thread.off('error', onError)
      thread.off('message', receive)
      if (healthy && idle.size < limits.concurrency) {
        idle.add(thread)
        thread.unref()
      } else void thread.terminate()
    }
    function onError(error: unknown) {
      reject(error)
      cleanup(false)
    }
    function onExit(code: number) {
      onError(new Error(`Worker finalizado inesperadamente (${code}).`))
    }
    function abort() {
      onError(new Cancelled())
    }
    function receive(msg: { progress?: number; error?: string; result?: unknown }) {
      // Em desenvolvimento o Node comunica importações ao supervisor pelo
      // mesmo canal. Esses avisos não encerram a tarefa da aplicação.
      if (Object.hasOwn(msg, 'watch:import') || Object.hasOwn(msg, 'watch:require')) return
      if (msg.progress) return progress(msg.progress)
      if (msg.error) reject(new InvalidInput(msg.error))
      else if (msg.result && typeof msg.result === 'object') resolve(msg.result)
      else return onError(new Error('Resposta inválida do motor.'))
      cleanup(true)
    }
    const timeout = setTimeout(
      () =>
        onError(new InvalidInput('Limite de tempo atingido. Reduza o número de objetivos ou de bases.')),
      limits.timeout,
    )
    signal.addEventListener('abort', abort, { once: true })
    thread.once('error', onError)
    thread.once('exit', onExit)
    thread.on('message', receive)
    try {
      thread.postMessage({ operation, input })
    } catch (error) {
      onError(error)
    }
  })
}

export async function closeThreads() {
  const threads = [...idle]
  idle.clear()
  await Promise.all(threads.map((t) => t.terminate()))
}

export const run: Planner = async (input, signal, progress) => {
  const result = (await execute('optimize', input, signal, progress)) as StoredResult
  if (!Array.isArray(result.recipes)) throw new Error('Resposta inválida do planejador.')
  return result
}

let concurrent = 0
// Simulações, verificações e a análise de textos extensos ficam fora do laço de eventos da API.
export async function evaluate(operation: Exclude<Operation, 'optimize'>, input: unknown) {
  if (concurrent >= limits.concurrency) throw new Full()
  concurrent++
  try {
    return await execute(operation, input, new AbortController().signal, () => undefined)
  } finally {
    concurrent--
  }
}
