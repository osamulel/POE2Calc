import { Worker } from 'node:worker_threads'
import { seededRandom } from '../probability-engine/index.js'
import { choose, remainingAfter, type Graph, type Strategy } from '../optimization-engine/index.js'
import { compile, LimitError } from '../optimization-engine/model.js'

export interface SimulationOptions {
  seed: number
  trials: number
  /** Meia largura desejada para o intervalo da chance no orçamento. */
  precision?: number
  minTrials?: number
  maxSteps?: number
  workers?: number
  /** A semântica desses eventos depende do grafo do chamador. */
  restartActions?: string[]
  attemptActions?: string[]
  lossStates?: string[]
}

interface Trial {
  cost: number
  steps: number
  attempts: number
  within: boolean
  censored: boolean
  success: boolean
  lost: boolean
  restarted: boolean
}

interface Task {
  offset: number
  count: number
}
const BATCH = 2048
const MAX_TRANSITIONS = 25_000_000
const ALPHA = 0.05

function validate(graph: Graph, strategy: Strategy, options: SimulationOptions) {
  compile(graph, strategy.effectiveBudget)
  const {
    seed,
    trials,
    precision,
    minTrials = Math.min(1000, trials),
    maxSteps = 4096,
    workers = 1,
  } = options
  if (
    ![seed, trials, minTrials, maxSteps, workers].every(Number.isSafeInteger) ||
    trials < 1 ||
    trials > 1_000_000 ||
    minTrials < 1 ||
    minTrials > trials ||
    maxSteps < 1 ||
    maxSteps > 10_000 ||
    workers < 1 ||
    workers > 8 ||
    (precision !== undefined && (!(precision > 0) || precision > 1))
  )
    throw new RangeError('Parâmetros de simulação inválidos.')
  return { ...options, seed, trials, minTrials, precision, maxSteps, workers }
}

function trialSeed(seed: number, i: number) {
  // Mistura final de MurmurHash3 para separar as trilhas por índice global.
  let x = (seed + i) | 0
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return x ^ (x >>> 16)
}

export function batch(
  graph: Graph,
  strategy: Strategy,
  options: SimulationOptions,
  task: Task,
): Trial[] {
  const attemptActions = new Set(options.attemptActions)
  const lossStates = new Set(options.lossStates)
  const restartActions = new Set(options.restartActions)
  const records: Trial[] = []
  const choices = new Map(
    Object.entries(graph.states).map(([id, s]) => [id, new Map(s.actions.map((a) => [a.id, a]))]),
  )
  let transitions = 0
  for (let i = task.offset; i < task.offset + task.count; i++) {
    const random = seededRandom(trialSeed(options.seed, i))
    let state = graph.start
    let budget = strategy.effectiveBudget
    const run: Trial = {
      cost: 0,
      steps: 0,
      attempts: 0,
      within: false,
      censored: false,
      success: false,
      lost: false,
      restarted: false,
    }
    while (!graph.states[state]!.goal) {
      const id = choose(strategy, state, budget)
      if (id === null) break
      if (run.steps >= (options.maxSteps ?? 4096)) {
        run.censored = true
        break
      }
      if (++transitions > MAX_TRANSITIONS) throw new LimitError('Limite de transições atingido.')
      const action = choices.get(state)?.get(id)
      if (!action) throw new RangeError('Política incompatível com o grafo.')
      // 53 bits. O último evento positivo absorve apenas resíduo de arredondamento.
      let u = (Math.floor(random() * 0x20_0000) + random()) / 0x20_0000
      let selected
      for (const outcome of action.outcomes) {
        if (outcome.p <= 0) continue
        selected = outcome
        u -= outcome.p
        if (u < 0) break
      }
      if (!selected) throw new RangeError('Distribuição vazia.')
      run.cost += action.cost + (selected.cost ?? 0)
      budget = remainingAfter(strategy, budget, action.cost, selected.cost)
      state = selected.to
      if (attemptActions.has(id)) run.attempts++
      if (lossStates.has(state)) run.lost = true
      if (restartActions.has(id)) run.restarted = true
      run.steps++
    }
    run.success = !!graph.states[state]!.goal
    run.within =
      run.success &&
      run.cost <= strategy.effectiveBudget + 4 * Number.EPSILON * run.steps * strategy.effectiveBudget
    records.push(run)
  }
  return records
}

// Inversão do limite de Chernoff binomial, com união sobre os pontos de parada.
function bounds(hits: number, n: number, looks: number) {
  const p = hits / n
  const budget = Math.log((2 * looks) / ALPHA) / n
  const endpoint = (outside: number) => {
    let inside = p
    for (let i = 0; i < 55; i++) {
      const q = (outside + inside) / 2
      const divergence =
        (p === 0 ? 0 : p * Math.log(p / q)) + (p === 1 ? 0 : (1 - p) * Math.log((1 - p) / (1 - q)))
      if (divergence > budget) outside = q
      else inside = q
    }
    return outside
  }
  return [endpoint(0), endpoint(1)] as const
}

function describe(values: number[]) {
  let mean = 0,
    centered = 0
  for (let i = 0; i < values.length; i++) {
    const delta = values[i]! - mean
    mean += delta / (i + 1)
    centered += delta * (values[i]! - mean)
  }
  values.sort((a, b) => a - b)
  const q = (p: number) => values[Math.ceil(p * values.length) - 1]!
  return {
    mean,
    stdDev: values.length > 1 ? Math.sqrt(centered / (values.length - 1)) : null,
    p50: q(0.5),
    p75: q(0.75),
    p90: q(0.9),
    p95: q(0.95),
  }
}

function collector(settings: ReturnType<typeof validate>) {
  const records: Trial[] = []
  const looks = settings.precision ? Math.ceil(settings.trials / BATCH) : 1
  let hits = 0,
    censored = 0,
    steps = 0
  let interval = [0, 1]
  let converged = false
  function accept(part: Trial[]) {
    for (const record of part) {
      records.push(record)
      if (record.within) hits++
      if (record.censored) censored++
      steps += record.steps
    }
    if (steps > MAX_TRANSITIONS) throw new LimitError('Limite de transições atingido.')
    const n = records.length
    interval = [bounds(hits, n, looks)[0], bounds(hits + censored, n, looks)[1]]
    converged =
      settings.precision !== undefined &&
      n >= settings.minTrials &&
      !censored &&
      (interval[1]! - interval[0]!) / 2 <= settings.precision
    return converged
  }
  function result() {
    const n = records.length
    return {
      method: 'monte-carlo' as const,
      settings,
      completed: n,
      censored,
      converged,
      successByBudget: censored ? null : hits / n,
      interval,
      confidence: 1 - ALPHA,
      rareOrUnresolved: Math.min(hits, n - hits) < 30,
      goalReached: censored ? null : records.filter((r) => r.success).length / n,
      cost: censored ? null : describe(records.map((r) => r.cost)),
      steps: censored ? null : describe(records.map((r) => r.steps)),
      attempts: censored || !settings.attemptActions ? null : describe(records.map((r) => r.attempts)),
      lossProbability:
        censored || !settings.lossStates ? null : records.filter((r) => r.lost).length / n,
      restartProbability:
        censored || !settings.restartActions ? null : records.filter((r) => r.restarted).length / n,
    }
  }
  return { accept, result }
}

export function simulate(graph: Graph, strategy: Strategy, options: SimulationOptions) {
  const settings = validate(graph, strategy, { ...options, workers: 1 })
  const stats = collector(settings)
  for (let offset = 0; offset < settings.trials; offset += BATCH) {
    const count = Math.min(BATCH, settings.trials - offset)
    if (stats.accept(batch(graph, strategy, settings, { offset, count }))) break
  }
  return stats.result()
}

function submit(worker: Worker, task: Task): Promise<Trial[]> {
  return new Promise((resolve, reject) => {
    function cleanup() {
      worker.off('message', ok)
      worker.off('error', fail)
      worker.off('exit', exit)
    }
    function ok(runs: Trial[]) {
      cleanup()
      resolve(runs)
    }
    function fail(e: Error) {
      cleanup()
      reject(e)
    }
    function exit() {
      fail(new Error('O processo de simulação encerrou inesperadamente.'))
    }
    worker.once('message', ok)
    worker.once('error', fail)
    worker.once('exit', exit)
    worker.postMessage(task)
  })
}

export async function simulateParallel(graph: Graph, strategy: Strategy, options: SimulationOptions) {
  const settings = validate(graph, strategy, { ...options, workers: options.workers ?? 2 })
  const stats = collector(settings)
  const workers: Worker[] = []
  try {
    for (let i = 0; i < settings.workers; i++) {
      workers.push(
        new Worker(new URL('./worker.mjs', import.meta.url), {
          workerData: { graph, strategy, settings },
          execArgv: [],
          resourceLimits: { maxOldGenerationSizeMb: 128 },
        }),
      )
    }
    for (let offset = 0; offset < settings.trials; offset += BATCH) {
      const count = Math.min(BATCH, settings.trials - offset)
      const tasks = workers.map((worker, i) => {
        const start = Math.floor((i * count) / workers.length)
        const end = Math.floor(((i + 1) * count) / workers.length)
        return submit(worker, { offset: offset + start, count: end - start })
      })
      if (stats.accept((await Promise.all(tasks)).flat())) break
    }
    return stats.result()
  } finally {
    await Promise.all(workers.map((w) => w.terminate()))
  }
}
