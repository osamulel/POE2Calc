import { service } from '../../packages/contracts/index.js'
import { archive, type CatalogRecord } from '../../packages/database/index.js'
import { getCatalog, essences } from '../../packages/game-data/index.js'
import { getMarketPrices } from '../../packages/market/index.js'
import { localJobs } from '../worker/local.js'
import { integer, revision } from '../worker/model.js'
import { dispatch } from './dispatch.js'
import { redisJobs } from '../worker/redis.js'
import { buildApp } from './server.js'

function* rows(): Iterable<CatalogRecord> {
  const catalog = getCatalog()
  for (const kind of ['classes', 'bases', 'modifiers'] as const) {
    for (const entity of catalog[kind]) {
      yield { kind, id: entity.id, details: entity }
    }
  }
  for (const entity of essences) yield { kind: 'essences', id: entity.id, details: entity }
  if (catalog.estimates) {
    const { pools, ...metadata } = catalog.estimates
    yield { kind: 'weightSources', id: 'natural', details: metadata }
    for (const [id, details] of Object.entries(pools)) yield { kind: 'weightPools', id, details }
  }
  for (let offset = 0; ;) {
    const page = service('actions', { limit: 500, offset }) as { items: { id: string }[]; total: number }
    for (const entity of page.items) yield { kind: 'actions', id: entity.id, details: entity }
    offset += page.items.length
    if (!page.items.length || offset >= page.total) break
  }
}

const digest = revision()
const db = archive(process.env.DATABASE_URL, digest)
await db?.catalog(service('version', {}), rows)
const redis = process.env.REDIS_URL
const jobs = redis ? redisJobs(redis, digest, db) : localJobs(db)
const app = await buildApp({
  service: dispatch,
  prices: getMarketPrices,
  jobs,
  db,
  logger: true,
})
await app.listen({
  host: process.env.API_HOST || '127.0.0.1',
  port: integer('API_PORT', 3001, 1, 65535),
})
app.log.info({ digest, queue: redis ? 'redis' : 'local', database: Boolean(db) }, 'API pronta')
const stop = () => app.close()
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
