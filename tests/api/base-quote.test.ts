import { expect, it, vi } from 'vitest'
import { buildApp } from '../../apps/api/server.js'
import { dispatch } from '../../apps/api/dispatch.js'
import { localJobs } from '../../apps/worker/local.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { createBaseQuoteClient } from '../../packages/market/listings.js'
import { type PlanResult, service } from '../../packages/contracts/index.js'
import { listingFixture } from '../market/listing-fixture.js'

const id = 'magic-rattling-sceptre-globalminionspellskillgemlevelweaponprefix3-ilvl-55'
const base = getCatalog().bases.find((b) => b.name === 'Rattling Sceptre')!
const request = {
  baseId: base.id,
  classId: base.classId,
  baseLevel: 55,
  goals: [
    { id: 'IncreaseSocketedGemLevel.natural.068310b5da7e', mode: 'required', min: 3 },
    { id: 'LocalIncreasedSpiritPercent.natural.29684b3e9579', mode: 'required', min: 40 },
  ],
  objective: 'cost',
  budget: 100,
  prices: { 'regal-orb': 1 },
}
it('estima o cetro antes da busca e respeita ajuste, estoque e privacidade no recálculo', async ({
  onTestFinished,
}) => {
  const source = listingFixture()
  const fetcher = vi.fn(async () => Response.json(source))
  const baseQuote = createBaseQuoteClient({ url: 'https://example.org/poe2', enabled: true, fetcher })
  const app = await buildApp({
    service: dispatch,
    prices: async () => ({}),
    jobs: localJobs(undefined),
    baseQuote,
  })
  onTestFinished(() => app.close())
  const send = (path: string, payload: object) =>
    app.inject({ method: 'POST', url: '/api/' + path, payload })
  async function calculate(path: string, payload: object) {
    const response = await send('planning/' + path, payload)
    expect(response.statusCode, response.body).toBe(202)
    const { id } = response.json()
    const events = await app.inject('/api/planning/jobs/' + id + '/progress')
    expect(events.body).toContain('"status":"completed"')
    const result = await app.inject('/api/planning/results/' + id)
    expect(result.body).not.toContain('seller-')
    return result.json<PlanResult>()
  }
  const plan = await calculate('optimize', request)
  expect(plan.baseQuotes?.[id]).toMatchObject({
    sample: 3,
    status: 'estimated',
    ex: 10,
    source: 'Feed · example.org',
  })
  const purchase = plan.recipes.flatMap((r) => r.steps).find((s) => s.resources[0]?.id === id)!
  expect(purchase.cost).toBe(10)
  const item = purchase.outcomes[0].after!
  const quote = await send('market/base-quote', { item, imported: source })
  expect(quote.json()).toMatchObject({
    source: 'Anúncios importados',
    status: 'estimated',
    sample: 3,
    ex: 10,
  })
  expect(quote.headers['cache-control']).toBe('private, no-store')
  expect((await send('market/base-quote', { item: { ...item, ilvl: 56 } })).json().ex).toBeNull()
  const manual = await calculate('recalculate', {
    ...request,
    prices: { ...request.prices, [id]: 17 },
    owned: { [id]: 1 },
  })
  expect(manual.baseQuotes?.[id]).toBeUndefined()
  const owned = manual.recipes.flatMap((r) => r.steps).find((s) => s.resources[0]?.id === id)!
  expect(owned.cost).toBe(0)
  expect(owned.resources[0]).toMatchObject({ owned: 1, price: 17 })
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect((await send('planning/optimize', { ...request, baseQuotes: plan.baseQuotes })).statusCode).toBe(
    400,
  )
  expect((await send('market/base-quote', { item, url: 'https://example.net' })).statusCode).toBe(400)
}, 30000)
it('retira estimativa que venceu durante a espera na fila', async () => {
  const source = listingFixture()
  const item = (
    service('parse', { text: source.listings[0].text }) as {
      item: Parameters<ReturnType<typeof createBaseQuoteClient>>[0]
    }
  ).item
  const quote = await createBaseQuoteClient({ enabled: false })(item, source)
  const result = service('optimize', {
    ...request,
    baseQuotes: { [id]: { ...quote, expiresAt: new Date(0).toISOString() } },
  }) as PlanResult
  expect(result.baseQuotes?.[id]).toMatchObject({ ex: null, status: 'unavailable' })
  expect(result.missingPrices).toContain(id)
})
