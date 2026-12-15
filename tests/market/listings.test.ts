import { expect, it, vi } from 'vitest'
import { createBaseQuoteClient } from '../../packages/market/listings.js'
import { parseItem } from '../../packages/item-parser/index.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { listingFixture } from './listing-fixture.js'

const time = '2026-12-14T12:00:00Z'
const f = () => listingFixture(time)
const item = parseItem(f().listings[0].text, getCatalog()).item!
const quote = createBaseQuoteClient({ enabled: false, now: () => Date.parse(time) })
it('cota cetro preparado, sem misturar branca nem o nível vizinho', async () => {
  const batch = f()
  expect(await quote(item, JSON.stringify(batch))).toMatchObject({
    status: 'estimated',
    sample: 3,
    ex: 10,
    min: 9,
    max: 11,
  })
  expect((await quote({ ...item, ilvl: 56 }, batch)).ex).toBeNull()
  const normal = { ...item, rarity: 'normal' as const, affixes: [] }
  expect((await quote(normal, batch)).ex).toBeNull()
  for (const row of batch.listings) row.text = row.text.replace('Magic', 'Normal').split('+3')[0]
  expect((await quote(normal, batch)).ex).toBe(10)
})
it('recusa vendedor repetido, id repetido, moeda, dispersão e peças incompatíveis', async () => {
  for (const patch of [
    { id: '2' },
    { seller: 'SELLER-1' },
    { currency: 'divine' },
    { amount: -1 },
    { amount: 200 },
    { text: f().listings[0].text + '\n40% increased Spirit' },
    { text: f().listings[0].text + '\nCorrupted' },
  ]) {
    const data = f()
    Object.assign(data.listings[0], patch)
    expect((await quote(item, data)).ex).toBeNull()
  }
})
it('rejeita liga, reino, modo e data indevidos', async () => {
  for (const patch of [
    { realm: 'pc' },
    { mode: 'hardcore' },
    { league: 'Standard' },
    { observedAt: '2026-12-14T11:30:00Z' },
    { observedAt: '2026-12-14T12:00:01Z' },
  ])
    expect((await quote(item, { ...f(), ...patch })).status).toBe('unavailable')
})
it('importa itens públicos de PoE2 com ItemMod e preço explícito', async () => {
  const { listings, ...scope } = f()
  const stashes = listings.map((r) => ({
    accountName: r.seller,
    league: scope.league,
    public: true,
    items: [
      {
        id: r.id,
        realm: 'poe2',
        verified: true,
        identified: true,
        ilvl: 55,
        baseType: 'Rattling Sceptre',
        rarity: 'Magic',
        explicitMods: [{ description: '+3 to Level of all Minion Skills' }],
        note: '~price ' + r.amount + ' exalted',
      },
    ],
  }))
  expect(await quote(item, { ...scope, stashes })).toMatchObject({ ex: 10 })
  Object.assign(stashes[0].items[0].explicitMods[0], { flags: { desecrated: true } })
  expect((await quote(item, { ...scope, stashes })).ex).toBeNull()
})
it('compartilha consultas e expira mesmo após falha, sem misturar preços locais', async () => {
  let clock = Date.parse(time)
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(f()))
    .mockResolvedValueOnce(new Response('', { status: 429, headers: { 'retry-after': '3600' } }))
  const get = createBaseQuoteClient({
    url: 'https://feed.example.com/path?key=secret',
    fetcher,
    enabled: true,
    now: () => clock,
  })
  const [a, b] = await Promise.all([get(item), get(item)])
  expect(a.ex).toBe(10)
  expect(b).toEqual(a)
  expect(JSON.stringify(a)).not.toMatch(/secret|seller-|Minion/)
  expect(fetcher).toHaveBeenCalledTimes(1)
  const local = f()
  local.listings.forEach((r) => (r.amount = 4))
  expect((await get(item, local)).ex).toBe(4)
  clock += 6 * 60000
  expect((await get(item)).ex).toBe(10)
  clock += 24 * 60000
  expect((await get(item)).ex).toBeNull()
  expect(fetcher).toHaveBeenCalledTimes(2)
})
it('usa o menor preço de cada vendedor, deduplica cópias e calcula a mediana par', async () => {
  const data = f()
  const row = data.listings[0]
  data.listings.push(
    { ...row },
    { ...row, id: 'outro', amount: 12 },
    { ...row, id: 'nova', seller: 'vendedor', amount: 13 },
  )
  expect(await quote(item, data)).toMatchObject({ sample: 4, ex: 10.5, min: 9, max: 13 })
})
it('bloqueia feed HTTP e não tenta consultar a rede na importação inválida', async () => {
  const fetcher = vi.fn()
  const get = createBaseQuoteClient({ url: 'http://feed.example.com', enabled: true, fetcher })
  for (const input of [undefined, 'nao-json', null]) {
    expect((await get(item, input)).status).toBe('unavailable')
  }
  expect(fetcher).not.toHaveBeenCalled()
})
