import { redisJobs } from './redis.js'
import { revision } from './model.js'
if (!process.env.REDIS_URL) throw new Error('REDIS_URL ausente')
const jobs = redisJobs(process.env.REDIS_URL, revision(), undefined)
try {
  await jobs.ping()
} finally {
  await jobs.close()
}
