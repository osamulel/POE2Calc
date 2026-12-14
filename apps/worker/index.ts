import { archive } from '../../packages/database/index.js'
import { revision } from './model.js'
import { closeThreads } from './thread.js'
import { startWorker } from './redis.js'

const url = process.env.REDIS_URL
if (!url)
  throw new Error(
    'REDIS_URL é necessária para o worker externo. Em modo local a API gerencia os cálculos.',
  )
const digest = revision()
const db = archive(process.env.DATABASE_URL, digest)
const worker = startWorker(url, digest, db)
await worker.ready()
console.info(JSON.stringify({ level: 'info', service: 'worker', digest, status: 'ready' }))

async function stop() {
  await worker.close()
  await closeThreads()
  await db?.close()
}
process.once('SIGTERM', stop)
process.once('SIGINT', stop)
