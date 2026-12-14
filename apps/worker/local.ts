import { randomUUID } from 'node:crypto'
import type { Archive, StoredResult } from '../../packages/database/index.js'
import {
  Full,
  InvalidInput,
  limits,
  requestKey,
  type Jobs,
  type JobStatus,
  type Planner,
} from './model.js'
import { run } from './thread.js'

interface Task {
  view: JobStatus
  controller: AbortController
  input: unknown
  key: string
  result?: StoredResult
  expires: number
}

export function localJobs(db: Archive, compute: Planner = run, config = limits): Jobs {
  const cache = new Map<string, Task>()
  const byKey = new Map<string, Task>()
  const queue: Task[] = []
  const busy = new Set<Promise<void>>()
  function prune() {
    let retained = 0
    for (const [id, task] of [...cache].reverse()) {
      if (!Number.isFinite(task.expires)) continue
      if (task.expires <= Date.now() || ++retained > config.retained) {
        cache.delete(id)
        if (byKey.get(task.key) === task) byKey.delete(task.key)
      }
    }
  }
  function schedule() {
    while (queue.length && busy.size < config.concurrency) {
      const task = queue.shift()!
      if (task.controller.signal.aborted) continue
      const promise = execute(task).finally(() => {
        busy.delete(promise)
        schedule()
      })
      busy.add(promise)
    }
  }
  async function execute(task: Task) {
    const { view, input, controller } = task
    view.status = 'running'
    view.progress = 10
    try {
      const result = await compute(input, controller.signal, (v) => {
        view.progress = v
      })
      if (controller.signal.aborted) return
      view.progress = 95
      await db?.save(view.id, input, result, config.ttl)
      task.result = result
      view.progress = 100
      view.status = 'completed'
    } catch (error) {
      if (!controller.signal.aborted) {
        view.status = 'failed'
        if (error instanceof InvalidInput) view.error = error.message
        else {
          console.error(
            JSON.stringify({
              level: 'error',
              message: 'Erro no processamento',
              type: (error as Error)?.name,
            }),
          )
          view.error = 'O cálculo falhou. Tente novamente.'
        }
      }
    } finally {
      task.expires = Date.now() + config.ttl * 1000
      prune()
    }
  }
  return {
    async submit(input, scope) {
      prune()
      const key = requestKey(input, scope)
      const hit = byKey.get(key)
      if (hit && !['failed', 'cancelled'].includes(hit.view.status)) return { ...hit.view, cached: true }
      if (queue.length + busy.size >= config.capacity) throw new Full()
      const view: JobStatus = { id: randomUUID(), status: 'queued', progress: 0, cached: false }
      const task = { view, input, key, controller: new AbortController(), expires: Infinity }
      cache.set(view.id, task)
      byKey.set(key, task)
      queue.push(task)
      schedule()
      return { ...view }
    },
    async status(id) {
      prune()
      const task = cache.get(id)
      if (task) return { ...task.view }
      if (await db?.load(id)) return { id, status: 'completed', progress: 100, cached: true }
    },
    async cancel(id) {
      const task = cache.get(id)
      if (!task || task.view.progress >= 95 || !['running', 'queued'].includes(task.view.status))
        return this.status(id)
      task.view.status = 'cancelled'
      task.controller.abort()
      const i = queue.indexOf(task)
      if (i >= 0) queue.splice(i, 1)
      task.expires = Date.now() + config.ttl * 1000
      return { ...task.view }
    },
    async result(id, byRecipe = false) {
      prune()
      const task = byRecipe
        ? [...cache.values()].find((t) => t.result?.recipes.some((r) => r.id === id))
        : cache.get(id)
      return task?.result ?? db?.load(id, byRecipe)
    },
    async ping() {},
    async close() {
      queue.length = 0
      for (const task of cache.values()) task.controller.abort()
      await Promise.all(busy)
      cache.clear()
      byKey.clear()
    },
  }
}
