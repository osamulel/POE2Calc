import { randomUUID } from 'node:crypto'
import { Queue, Worker, UnrecoverableError, type Job } from 'bullmq'
import { Redis } from 'ioredis'
import type { Archive, StoredResult } from '../../packages/database/index.js'
import {
  Cancelled,
  Full,
  InvalidInput,
  limits,
  requestKey,
  type Jobs,
  type JobStatus,
  type Planner,
} from './model.js'
import { run } from './thread.js'

type Payload = { input: unknown; key: string; cancelled?: boolean }
type PlanJob = Job<Payload, StoredResult>
const cancelled = 'Cálculo cancelado.'
const failed = 'O cálculo falhou. Tente novamente.'
const name = (digest: string) => 'craft-' + digest
const key = (digest: string, part: string, id: string) => [name(digest), part, id].join(':')
const cleanup = { age: limits.ttl, count: limits.retained }

function logError(error: Error) {
  console.error(
    JSON.stringify({
      level: 'error',
      service: 'queue',
      type: error.name,
      code: (error as NodeJS.ErrnoException).code,
    }),
  )
}

export function redisJobs(url: string, digest: string, db: Archive): Jobs {
  const redis = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: 5000 })
  redis.on('error', logError)
  const queue = new Queue<Payload, StoredResult>(name(digest), { connection: redis })
  queue.on('error', logError)

  async function read(id: string) {
    const job = await queue.getJob(id)
    if (!job || (job.finishedOn && job.finishedOn + limits.ttl * 1000 <= Date.now())) return
    return job
  }

  async function view(job: PlanJob, cached = false): Promise<JobStatus> {
    const id = job.id!
    const state = await job.getState()
    const progress = typeof job.progress === 'number' ? job.progress : 0
    if (
      job.data.cancelled ||
      (await redis.exists(key(digest, 'cancel', id))) ||
      job.failedReason === cancelled
    ) {
      return { id, cached, status: 'cancelled', progress }
    }
    if (state === 'completed') return { id, cached, status: 'completed', progress: 100 }
    if (state === 'failed')
      return { id, cached, status: 'failed', progress, error: job.failedReason || failed }
    return { id, cached, status: state === 'active' ? 'running' : 'queued', progress }
  }

  return {
    async submit(input, scope) {
      const hash = requestKey(input, scope)
      const previous =
        (await redis.get(key(digest, 'cache', hash))) ?? (await queue.getDeduplicationJobId(hash))
      if (previous) {
        const hit = await read(previous)
        if (hit) {
          const status = await view(hit, true)
          if (!['cancelled', 'failed'].includes(status.status)) return status
        }
      }
      const counts = await queue.getJobCounts('wait', 'active', 'delayed')
      if (Object.values(counts).reduce((sum, n) => sum + n, 0) >= limits.capacity) throw new Full()
      const id = randomUUID()
      const job = await queue.add(
        'optimize',
        { input, key: hash },
        {
          jobId: id,
          deduplication: { id: hash },
          attempts: 2,
          backoff: { type: 'exponential', delay: 500 },
          removeOnComplete: cleanup,
          removeOnFail: cleanup,
        },
      )
      return view(job, job.id !== id)
    },
    async status(id) {
      const job = await read(id)
      if (job) return view(job)
      if (await db?.load(id)) return { id, status: 'completed', progress: 100, cached: true }
    },
    async cancel(id) {
      const job = await read(id)
      if (!job) return this.status(id)
      const status = await view(job)
      if (!['running', 'queued'].includes(status.status) || status.progress >= 95) return status
      // A chave impede o commit e também cobre a corrida entre fila e worker ativo.
      const acquired = await redis.set(key(digest, 'gate', id), 'cancel', 'EX', limits.ttl, 'NX')
      if (!acquired) return this.status(id)
      // Se o worker ficar offline além do TTL, preserve a intenção na própria fila.
      await job.updateData({ ...job.data, cancelled: true })
      await redis.set(key(digest, 'cancel', id), '1', 'EX', limits.ttl)
      await job.removeDeduplicationKey()
      return { ...status, status: 'cancelled' }
    },
    async result(ref, byRecipe = false) {
      const id = byRecipe ? await redis.get(key(digest, 'recipe', ref)) : ref
      const job = id ? await read(id) : undefined
      if (job?.returnvalue) return job.returnvalue
      return db?.load(ref, byRecipe)
    },
    async ping() {
      await redis.ping()
      if (!(await queue.getWorkersCount())) throw new Error('Worker desconectado')
    },
    async close() {
      await queue.close()
      await redis.quit()
    },
  }
}

export function startWorker(url: string, digest: string, db: Archive, compute: Planner = run) {
  const redis = new Redis(url, { maxRetriesPerRequest: null })
  redis.on('error', logError)
  async function processJob(job: PlanJob): Promise<StoredResult> {
    const id = job.id!
    const gate = key(digest, 'gate', id)
    const controller = new AbortController()
    async function stopIfCancelled() {
      if ((await redis.get(gate)) === 'cancel') controller.abort()
    }
    const timer = setInterval(() => {
      void stopIfCancelled().catch(logError)
    }, 200)
    try {
      await stopIfCancelled()
      if (job.data.cancelled || controller.signal.aborted) throw new Cancelled()
      await job.updateProgress(10)
      const result = await compute(job.data.input, controller.signal, (v) => {
        void job.updateProgress(v).catch(logError)
      })
      const acquired = await redis.set(gate, 'save', 'EX', limits.ttl, 'NX')
      if (!acquired && (await redis.get(gate)) === 'cancel') throw new Cancelled()
      await job.updateProgress(95)
      await db?.save(id, job.data.input, result, limits.ttl)
      const writes = redis.multi().set(key(digest, 'cache', job.data.key), id, 'EX', limits.ttl)
      for (const recipe of result.recipes)
        writes.set(key(digest, 'recipe', recipe.id), id, 'EX', limits.ttl)
      await writes.exec()
      return result
    } catch (error) {
      if (error instanceof Cancelled) throw new UnrecoverableError(cancelled)
      if (error instanceof InvalidInput) throw new UnrecoverableError(error.message)
      logError(error as Error)
      throw new Error(failed)
    } finally {
      clearInterval(timer)
    }
  }
  const worker = new Worker<Payload, StoredResult>(name(digest), processJob, {
    connection: redis,
    concurrency: limits.concurrency,
  })
  worker.on('error', logError)
  return {
    ready: () => worker.waitUntilReady(),
    async close() {
      await worker.close()
      await redis.quit()
    },
  }
}
