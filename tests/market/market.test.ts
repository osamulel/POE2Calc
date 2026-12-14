import { describe, expect, test, vi } from 'vitest'
import fc from 'fast-check'
import {
  applyManualPrices,
  baseSearch,
  createMarketClient,
  normalizePairs,
  resourceId,
} from '../../packages/market/index.js'
import version from '../../data/reference/version.json' with { type: 'json' }

// Cenários sintéticos isolados. Valores deliberadamente pequenos para permitir cálculos manuais.
const ex = 'Exalted Orb'
const divine = 'Divine Orb'
const chaos = 'Chaos Orb'
const mark = 'Marca de Teste'
const key = 'marca-de-teste'
const info = {
  BaseCurrencyText: ex,
  BaseCurrencyBaseItemTypeId: 'Metadata/Items/Currency/CurrencyAddModToRare',
}
const ccy = (name: string) => ({
  Text: name,
  BaseItemTypeId: name === ex ? info.BaseCurrencyBaseItemTypeId : 'test/' + name,
})
const pair = (a: string, qtyA: number, b: string, qtyB: number) => ({
  ...info,
  CurrencyExchangeSnapshotId: 42,
  CurrencyOne: ccy(a),
  CurrencyTwo: ccy(b),
  CurrencyOneData: { VolumeTraded: qtyA },
  CurrencyTwoData: { VolumeTraded: qtyB },
})
const catalog = new Map([ex, divine, chaos, mark].map((name) => [ccy(name).BaseItemTypeId, name]))
const anchors = [pair(ex, 1000, divine, 10), pair(chaos, 10, ex, 20)]
const start = Date.UTC(2026, 11, 14, 14)
const clock = () => start + 60 * 60 * 1000
const leagues = [
  { Value: 'Other', IsCurrent: true },
  { Value: version.league, IsCurrent: true },
]
const snapshot = { ...info, Epoch: start / 1000 }
const listing = [...anchors, pair(mark, 10, ex, 30), pair('Omen of Chaotic Quantity', 10, ex, 100)]
function transport(prices: unknown = listing) {
  return vi.fn(async (url: Parameters<typeof fetch>[0]) => {
    switch (String(url).split('/').at(-1)) {
      case 'Leagues':
        return Response.json(leagues)
      case 'ExchangeSnapshot':
        return Response.json(snapshot)
      case 'SnapshotPairs':
        return Response.json(prices)
      default:
        throw new Error('URL não prevista')
    }
  })
}

describe('Mercado de teste em ex', () => {
  test('normaliza nomes oficiais preservando a variante e o nível', () => {
    expect(resourceId('Greater Jeweller’s Orb')).toBe('greater-jewellers-orb')
    expect(resourceId("Greater Jeweller's Orb")).toBe('greater-jewellers-orb')
    expect(resourceId('Uncut Skill Gem (Level 20)')).toBe('uncut-skill-gem-level-20')
    expect(resourceId("Mórrigan's Insight")).toBe('morrigans-insight')
  })

  test('o quociente independe da ordem e da escala dos volumes', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5, max: 1000000 }),
        fc.integer({ min: 5, max: 1000000 }),
        fc.integer({ min: 1, max: 100 }),
        (a, b, k) => {
          const p = normalizePairs([pair(mark, a, ex, b)]).prices
          expect(p[key]).toBe(b / a)
          expect(p['exalted-orb']).toBe(1)
          expect(normalizePairs([pair(ex, b * k, mark, a * k)]).prices).toEqual(p)
        },
      ),
    )
  })
  test('calcula a taxa cruzada pelos volumes, preserva os dados originais e não infere a taxa ausente', () => {
    const direct = pair(mark, 100, divine, 25)
    const { quotes, prices } = normalizePairs([direct, ...anchors])
    expect(prices[key]).toBe(25)
    expect(quotes[key].observations[0]).toMatchObject({
      currency: 'divine-orb',
      quantity: 100,
      amount: 25,
      exPerCurrency: 100,
      valueEx: 25,
    })
    expect(normalizePairs([direct]).prices[key]).toBeUndefined()
    expect(normalizePairs([direct]).quotes[key].status).toBe('unknown')
  })
  test('mediana ponderada pelo volume do próprio recurso, mínimo e mediana simples independentes', () => {
    const rows = [
      ...anchors,
      pair(ex, 500, mark, 100),
      pair(mark, 10, chaos, 30),
      pair(mark, 500, divine, 35),
    ]
    const { quotes, prices } = normalizePairs(rows)
    expect(quotes[key]).toMatchObject({ minimumEx: 5, medianEx: 6, ex: 7, status: 'estimated' })
    expect(normalizePairs(rows.reverse()).prices).toEqual(prices)
  })
  test('descarta o par extremo isolado e recusa conflitos sem consenso suficiente', () => {
    const rows = [...anchors, pair(mark, 10, ex, 30), pair(mark, 10, divine, 10)]
    const conflict = normalizePairs(rows)
    expect(conflict.quotes[key].status).toBe('conflicting')
    expect(conflict.prices[key]).toBeUndefined()
    const fixed = normalizePairs([...rows, pair(mark, 10, chaos, 20)])
    expect(fixed.quotes[key].observations[1].rejected).toBe('outlier')
    expect(fixed.prices[key]).toBe(3.5)
  })
  test('volume nulo ou pequeno não produz cotação automática', () => {
    for (const n of [0, 1, 4]) {
      const { prices, quotes } = normalizePairs([pair(mark, n, ex, 100)])
      expect(prices[key]).toBeUndefined()
      expect(quotes[key].status).toBe('low_liquidity')
    }
  })
  test('rejeita misturas, pares repetidos, volumes negativos e identificação ambígua', () => {
    const a = pair(mark, 10, ex, 30)
    expect(() => normalizePairs([a, a])).toThrow()
    expect(() => normalizePairs([a, pair(ex, 30, mark, 10)])).toThrow()
    expect(() => normalizePairs([a, { ...anchors[0], CurrencyExchangeSnapshotId: 21 }])).toThrow()
    expect(() => normalizePairs([a, pair(mark + '!', 8, divine, 20)])).toThrow()
    expect(() => normalizePairs([a, pair(mark, -2, chaos, 80)])).toThrow()
    expect(() => normalizePairs([{ ...a, BaseCurrencyText: 'Chaos Orb' }])).toThrow()
    expect(() =>
      normalizePairs([{ ...a, CurrencyTwo: { Text: ex, BaseItemTypeId: 'Other/Id' } }]),
    ).toThrow()
  })
})

describe('Ingestão externa e cache', () => {
  test('usa somente a liga ativa, filtra mecânicas indisponíveis e não compartilha preços manuais', async () => {
    const fetcher = transport()
    const get = createMarketClient({ fetcher, now: clock, enabled: true, catalog })
    const [normal, manual] = await Promise.all([get(), get({ [key]: 12, base: 0 })])
    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(fetcher.mock.calls[2][0]).toBe(
      'https://api.poe2scout.com/poe2/Leagues/' + encodeURIComponent(version.league) + '/SnapshotPairs',
    )
    expect(normal.prices[key]).toBe(3)
    expect(normal.prices['omen-of-chaotic-quantity']).toBeUndefined()
    expect(normal.excluded['omen-of-chaotic-quantity']).toBe('unavailable')
    expect(normal.updatedAt).toBe(new Date(start).toISOString())
    expect(manual.prices[key]).toBe(12)
    expect(manual.prices.base).toBe(0)
    expect(manual.quotes[key]).toMatchObject({
      status: 'manual',
      manualAt: new Date(clock()).toISOString(),
    })
    normal.prices[key] = 500
    expect((await get()).prices[key]).toBe(3)
    expect(fetcher).toHaveBeenCalledTimes(3)
  })
  test('barra um nome antigo e um ID ausente antes de converter por eles', async () => {
    const changed = new Map(catalog)
    changed.delete(ccy(divine).BaseItemTypeId)
    changed.set(ccy(chaos).BaseItemTypeId, 'Nome atual')
    const fetcher = transport([
      ...anchors,
      pair(mark, 20, chaos, 5),
      pair(mark, 5, divine, 20),
      pair(mark, 100, ex, 70),
    ])
    const s = await createMarketClient({ fetcher, now: clock, enabled: true, catalog: changed })()
    expect(s.excluded).toEqual({ 'chaos-orb': 'name_mismatch', 'divine-orb': 'not_in_catalog' })
    expect(s.prices).toEqual({ [key]: 0.7, 'exalted-orb': 1 })
    expect(s.quotes[key].observations).toHaveLength(1)
  })
  test('a entrada manual deve ser numérica e não redefine a unidade', async () => {
    const get = createMarketClient({ enabled: false })
    const s = await get()
    expect(s.prices).toEqual({ 'exalted-orb': 1 })
    for (const input of [
      { a: -1 },
      { a: Infinity },
      { a: NaN },
      { a: '' },
      { 'exalted-orb': 0 },
      JSON.parse('{"__proto__":21}'),
      { constructor: 88 },
    ]) {
      expect(() => applyManualPrices(s, input)).toThrow()
    }
  })
  test('honra Retry-After e deixa os preços explícitos disponíveis durante a indisponibilidade', async () => {
    let now = clock()
    const fetcher = transport()
    fetcher.mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { 'retry-after': '7200' } }),
    )
    const get = createMarketClient({ fetcher, now: () => now, enabled: true, catalog })
    const s = await get({ [key]: 3 })
    expect(s.warnings.join(' ')).toMatch(/429/)
    expect(s.prices[key]).toBe(3)
    now += 119 * 60 * 1000
    expect((await get()).prices[key]).toBeUndefined()
    expect(fetcher).toHaveBeenCalledTimes(1)
    now += 60 * 1000
    expect((await get()).prices[key]).toBe(3)
  })
  test('falha transitória preserva a última leitura recente e remove preços vencidos', async () => {
    let now = clock()
    const fetcher = transport()
    const get = createMarketClient({ fetcher, now: () => now, enabled: true, catalog })
    await get()
    fetcher.mockRejectedValue(new Error('Sem rede'))
    now += 16 * 60 * 1000
    const cached = await get()
    expect(cached.prices[key]).toBe(3)
    expect(cached.warnings.join(' ')).toMatch(/última cotação/)
    now += 3 * 60 * 60 * 1000
    const stale = await get()
    expect(stale.prices[key]).toBeUndefined()
    expect(stale.quotes[key]).toMatchObject({ ex: null, status: 'stale' })
    expect(stale.warnings.join(' ')).toMatch(/vencidas/)
    expect((await get({ [key]: 9 })).prices[key]).toBe(9)
  })
  test('desativa as cotações se a liga mudar, se o relógio for inválido ou se o JSON quebrar', async () => {
    const inactive = transport()
    inactive.mockResolvedValueOnce(Response.json([{ Value: version.league, IsCurrent: false }]))
    const old = transport()
    old
      .mockResolvedValueOnce(Response.json(leagues))
      .mockResolvedValueOnce(Response.json({ ...snapshot, Epoch: 0 }))
    const future = transport()
    future
      .mockResolvedValueOnce(Response.json(leagues))
      .mockResolvedValueOnce(Response.json({ ...snapshot, Epoch: clock() / 1000 + 1 }))
    for (const fetcher of [inactive, old, future, transport({}), transport([])]) {
      const s = await createMarketClient({ fetcher, now: clock, enabled: true, catalog })()
      expect(s.prices).toEqual({ 'exalted-orb': 1 })
      expect(s.warnings).not.toHaveLength(0)
    }
    expect(inactive).toHaveBeenCalledTimes(1)
  })
})

describe('Pesquisa de bases no Trade', () => {
  test('prepara filtros textuais com nível, espaços livres, fratura e corrupção sem vazar dados na URL', () => {
    const { url, filters, warnings } = baseSearch({
      itemClass: 'Boots',
      base: 'Test Base',
      ilvl: 72,
      maxIlvl: 80,
      rarity: 'rare',
      freePrefixes: 1,
      freeSuffixes: 2,
      corrupted: false,
      mirrored: false,
      sockets: 2,
      quality: 10,
      modifiers: [{ name: 'Teste', min: 0, max: 5, fractured: true }],
    })
    expect(url).toBe(
      'https://www.pathofexile.com/trade2/search/poe2/' + encodeURIComponent(version.league),
    )
    expect(filters).toEqual(
      expect.arrayContaining([
        'Item Level ≥ 72',
        'Item Level ≤ 80',
        'Prefixos livres ≥ 1',
        'Sufixos livres ≥ 2',
        'Corrompido · Não',
        'Teste (fraturado) ≥ 0 ≤ 5',
        'Base · Test Base',
      ]),
    )
    expect(warnings.join(' ')).toMatch(/manualmente/)
  })
  test('rejeita intervalos inválidos e campos externos desconhecidos', () => {
    expect(() => baseSearch({ ilvl: 70, maxIlvl: 40 })).toThrow()
    expect(() => baseSearch({ modifiers: [{ name: 'Teste', min: 13, max: 10 }] })).toThrow()
    expect(() => baseSearch({ ...{ url: 'not allowed' }, ilvl: 50 })).toThrow()
  })
})
