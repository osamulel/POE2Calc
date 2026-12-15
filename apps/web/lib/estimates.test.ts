import { expect, test } from 'vitest'
import { sessionEstimates, type Estimates } from './estimates'

test('somente a sessão usa uma estimativa importada enquanto estiver válida e sem preço manual', () => {
  const now = Date.now()
  const entries: Estimates = {
    cetro: {
      source: 'Anúncios importados',
      status: 'estimated',
      sample: 3,
      min: 9,
      max: 11,
      ex: 10,
      method: 'mediana',
      warnings: [],
      updatedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 1800000).toISOString(),
    },
  }
  expect(sessionEstimates({}, entries, now).prices).toEqual({ cetro: 10 })
  expect(sessionEstimates({ cetro: 0 }, entries, now).estimates).toEqual({})
  for (const time of [now - 1, now + 1800000])
    expect(sessionEstimates({}, entries, time).prices).toEqual({})
  expect(entries.cetro.ex).toBe(10)
})
