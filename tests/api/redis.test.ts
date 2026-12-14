import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import { expect, it } from 'vitest'
import { archive } from '../../packages/database/index.js'
import { migrate } from '../../packages/database/migrate.js'
import { redisJobs, startWorker } from '../../apps/worker/redis.js'
import { Cancelled, type Jobs } from '../../apps/worker/model.js'

const redis = process.env.TEST_REDIS_URL
const pg = process.env.TEST_DATABASE_URL

async function waitFor(jobs: Jobs, id: string, target: string) {
  for (let i = 0; i < 120; i++) {
    const job = await jobs.status(id)
    if (job?.status === target) return job
    if (job?.status === 'failed') throw new Error(job.error)
    await sleep(40)
  }
  throw new Error('Tempo excedido para estado ' + target)
}

// Sempre em banco de teste indicado explicitamente. Os itens são sintéticos.
it.skipIf(!redis || !pg)(
  'BullMQ, Redis, migração, busca de receita e cancelamento de worker',
  async () => {
    const digest = 'test-' + randomUUID()
    await migrate(pg)
    await migrate(pg)
    const db = archive(pg, digest)!
    const service = redisJobs(redis!, digest, db)
    const worker = startWorker(redis!, digest, db, async (input, signal) => {
      if (input === 'wait')
        await new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Cancelled()))
        })
      return { recipes: [{ id: randomUUID() }] }
    })
    try {
      await db.catalog({ test: true }, () => [{ kind: 'test', id: 'fixture', details: {} }])
      await db.catalog({ test: true }, () => {
        throw new Error('Não deve regravar o catálogo.')
      })
      await db.prices({ patch: 'test', league: 'test', updatedAt: 'test', snapshotId: 1 })
      await db.ping()
      await worker.ready()
      await service.ping()
      const first = await service.submit({ value: 'x' }, 'scope')
      const done = await waitFor(service, first.id, 'completed')
      expect(done.progress).toBe(100)
      const same = await service.submit({ value: 'x' }, 'scope')
      expect(same).toMatchObject({ id: first.id, cached: true })
      const output = await service.result(first.id)
      const recipeId = output!.recipes[0]!.id
      expect(await db.load(first.id)).toEqual(output)
      expect(await db.load(recipeId, true)).toEqual(output)
      expect(await service.result(recipeId, true)).toEqual(output)
      const second = await service.submit('wait', 'scope')
      await waitFor(service, second.id, 'running')
      const cancelled = await service.cancel(second.id)
      expect(cancelled?.status).toBe('cancelled')
      await sleep(300)
      expect((await service.status(second.id))?.status).toBe('cancelled')
      expect(await service.result(second.id)).toBeUndefined()
      expect(await db.load(second.id)).toBeUndefined()
    } finally {
      await worker.close()
      await service.close()
      await db.close()
    }
  },
  15000,
)
