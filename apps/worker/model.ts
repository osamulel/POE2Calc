import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { StoredResult } from '../../packages/database/index.js'

export type JobStatus = {
  id: string
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
  progress: number
  cached: boolean
  error?: string
}
export interface Jobs {
  submit(input: unknown, scope: string): Promise<JobStatus>
  status(id: string): Promise<JobStatus | undefined>
  cancel(id: string): Promise<JobStatus | undefined>
  result(id: string, byRecipe?: boolean): Promise<StoredResult | undefined>
  ping(): Promise<void>
  close(): Promise<void>
}
export type Planner = (
  input: unknown,
  signal: AbortSignal,
  progress: (value: number) => void,
) => Promise<StoredResult>
export class Full extends Error {}
export class Cancelled extends Error {}
export class InvalidInput extends Error {}

export function integer(name: string, fallback: number, min: number, max: number) {
  const n = Number(process.env[name] ?? fallback)
  if (!Number.isInteger(n) || n < min || n > max)
    throw new RangeError(`${name} fora de [${min}, ${max}]`)
  return n
}

export const limits = {
  timeout: integer('POE_TIMEOUT_MS', 60_000, 250, 600_000),
  concurrency: integer('POE_CONCURRENCY', 2, 1, 32),
  capacity: integer('POE_QUEUE_LIMIT', 64, 1, 5000),
  ttl: integer('POE_CACHE_TTL', 1800, 10, 86400),
  retained: integer('POE_CACHE_LIMIT', 128, 1, 10000),
  heap: integer('POE_HEAP_MB', 512, 32, 4096),
}

export type Limits = typeof limits

// Uma revisão diferente do catálogo, código ou lockfile isola a fila e o cache.
export function revision() {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const hash = createHash('sha256').update(readFileSync(resolve(root, 'pnpm-lock.yaml')))
  for (const folder of ['data/current', 'data/reference', 'packages', 'apps/worker']) {
    const walk = (path: string) => {
      const files = readdirSync(resolve(root, path), { withFileTypes: true }).sort((a, b) =>
        a.name < b.name ? -1 : 1,
      )
      for (const file of files) {
        const name = path + '/' + file.name
        if (file.isDirectory() && !['node_modules', 'dist', '.turbo'].includes(file.name)) walk(name)
        else if (file.isFile() && /\.(?:ts|json|mjs)$/.test(name)) {
          hash.update(name).update(readFileSync(resolve(root, name)))
        }
      }
    }
    walk(folder)
  }
  return hash.digest('hex')
}

export function requestKey(input: unknown, scope: string) {
  const canonical = JSON.stringify(input, (_key, value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, value[k]]),
    )
  })
  return createHash('sha256').update(scope).update('\0').update(canonical).digest('hex')
}
