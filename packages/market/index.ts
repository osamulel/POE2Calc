import { marketMaxAge } from '../domain/index.js'
import { z } from 'zod'
import { getCatalog } from '../game-data/index.js'
import { unavailable } from './inventory.js'
import version from '../../data/reference/version.json' with { type: 'json' }
import {
  exchangeSchema,
  leagueSchema,
  normalizePairs,
  unitQuote,
  unit,
  type MarketQuote,
} from './quotes.js'

export { normalizePairs, resourceId, type MarketQuote, type Observation } from './quotes.js'
export { baseSearch, baseSearchSchema, type BaseSearch } from './search.js'

const leagueUrl = 'https://api.poe2scout.com/poe2/Leagues'
const seasonUrl = leagueUrl + '/' + encodeURIComponent(version.league)
const minute = 60_000
const refreshInterval = 15 * minute
const metadata = { league: version.league, patch: version.patch, source: 'POE2 Scout' }

export type MarketSnapshot = {
  league: string
  patch: string
  source: string
  updatedAt: string | null
  fetchedAt: string | null
  snapshotId: number | null
  prices: Record<string, number>
  quotes: Record<string, MarketQuote>
  excluded: Record<string, 'unavailable' | 'not_in_catalog' | 'name_mismatch'>
  warnings: string[]
}

function empty(warning: string): MarketSnapshot {
  return {
    ...metadata,
    updatedAt: null,
    fetchedAt: null,
    snapshotId: null,
    prices: { [unit]: 1 },
    quotes: { [unit]: unitQuote() },
    warnings: [warning],
    excluded: {},
  }
}

export const manualPricesSchema = z
  .custom<Record<string, number>>(
    (input) => input !== null && typeof input === 'object' && !Object.hasOwn(input, '__proto__'),
  )
  .pipe(
    z.record(
      z
        .string()
        .trim()
        .min(1)
        .max(500)
        .refine(
          (key) => !Object.hasOwn(Object.prototype, key) && key !== 'prototype' && !unavailable.has(key),
        ),
      z.number().nonnegative(),
    ),
  )
  .refine((p) => p[unit] === undefined || p[unit] === 1, {
    message: 'A unidade Exalted Orb sempre vale 1 ex.',
  })

/** Overrides belong to the caller. Never mutate a shared snapshot or silently convert blanks to zero. */
export function applyManualPrices(
  snapshot: MarketSnapshot,
  manual: Record<string, number>,
  at = new Date(),
) {
  const values = manualPricesSchema.parse(manual)
  const result = structuredClone(snapshot)
  for (const [id, ex] of Object.entries(values)) {
    if (id === unit) continue
    result.prices[id] = ex
    const prior = Object.hasOwn(result.quotes, id) ? result.quotes[id] : undefined
    result.quotes[id] = {
      name: id,
      observations: [],
      ...prior,
      ex,
      status: 'manual',
      manualAt: at.toISOString(),
    }
  }
  return result
}

function currentView(snapshot: MarketSnapshot, now: number): MarketSnapshot {
  if (!snapshot.updatedAt || now - Date.parse(snapshot.updatedAt) < marketMaxAge) return snapshot
  return {
    ...snapshot,
    prices: { [unit]: 1 },
    quotes: Object.fromEntries(
      Object.entries(snapshot.quotes).map(([id, q]) => [
        id,
        id === unit ? q : { ...q, ex: null, status: 'stale' },
      ]),
    ),
    warnings: [
      ...snapshot.warnings,
      'Cotações vencidas. Informe os preços em ex para calcular o custo.',
    ],
  }
}

function retryDelay(header: string | null, now: number) {
  if (!header) return 0
  return /^\d+$/.test(header) ? Number(header) * 1000 : Math.max(0, Date.parse(header) - now) || 0
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.body || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Formato de resposta desconhecido.')
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let body = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 16 * 1024 * 1024) {
      await reader.cancel()
      throw new Error('Resposta muito grande.')
    }
    body += decoder.decode(value, { stream: true })
  }
  return JSON.parse(body + decoder.decode())
}

export function createMarketClient(
  options: {
    fetcher?: typeof fetch
    now?: () => number
    enabled?: boolean
    catalog?: ReadonlyMap<string, string>
  } = {},
) {
  const now = options.now ?? Date.now
  const catalog = options.catalog ?? new Map(getCatalog().bases.map((b) => [b.id, b.name]))
  const fetcher = options.fetcher ?? fetch
  let cache: MarketSnapshot | undefined
  let inFlight: Promise<void> | undefined
  let refreshAt = 0
  let failure: string | undefined

  async function refresh() {
    const signal = AbortSignal.timeout(10_000)
    let retryIn = 5 * minute
    let ttl = refreshInterval
    async function request(url: string) {
      const response = await fetcher(url, {
        headers: { 'User-Agent': 'POE2Calc/0.1 (PoE2 crafting planner)', Accept: 'application/json' },
        signal,
        redirect: 'error',
      })
      if (!response.ok) {
        retryIn = Math.max(retryIn, retryDelay(response.headers.get('retry-after'), now()))
        await response.body?.cancel()
        throw new Error('HTTP ' + response.status)
      }
      const max = response.headers.get('cache-control')?.match(/(?:^|,\s*)max-age=(\d+)/i)?.[1]
      if (max) ttl = Math.max(ttl, Number(max) * 1000)
      return readJson(response)
    }
    try {
      const leagues = leagueSchema.parse(await request(leagueUrl))
      if (!leagues.some((l) => l.IsCurrent && l.Value === version.league)) {
        cache = empty(
          'A fonte não confirmou a liga atual. Revise o catálogo antes de usar preços automáticos.',
        )
        refreshAt = now() + ttl
        failure = undefined
        return
      }
      const header = exchangeSchema.parse(await request(seasonUrl + '/ExchangeSnapshot'))
      const time = header.Epoch * 1000
      if (time > now() || time < now() - marketMaxAge) throw new Error('Horário de mercado inválido.')
      const excluded: MarketSnapshot['excluded'] = Object.create(null)
      const data = normalizePairs(await request(seasonUrl + '/SnapshotPairs'), (id, itemId, name) => {
        if (unavailable.has(id)) excluded[id] = 'unavailable'
        else if (!catalog.has(itemId)) excluded[id] = 'not_in_catalog'
        else if (catalog.get(itemId) !== name) excluded[id] = 'name_mismatch'
        return !excluded[id]
      })
      if (Object.keys(data.prices).length <= 1) throw new Error('Nenhum par com liquidez suficiente.')
      cache = {
        ...metadata,
        ...data,
        excluded,
        updatedAt: new Date(time).toISOString(),
        fetchedAt: new Date(now()).toISOString(),
        warnings: [],
      }
      refreshAt = now() + ttl
      failure = undefined
    } catch (error) {
      refreshAt = now() + retryIn
      const reason =
        error instanceof Error && /^HTTP \d{3}$/.test(error.message) ? ' (' + error.message + ')' : ''
      failure =
        'Não foi possível atualizar o POE2 Scout' +
        reason +
        '. ' +
        (cache?.updatedAt ? 'Confira a data da última cotação.' : 'Informe os preços manualmente em ex.')
    }
  }
  return async function prices(manual: Record<string, number> = {}): Promise<MarketSnapshot> {
    if (
      version.realm !== 'poe2' ||
      version.status !== 'CONFIRMED' ||
      version.mode !== 'trade-softcore'
    ) {
      return applyManualPrices(empty('Mercado sem versão confirmada.'), manual, new Date(now()))
    }
    if (!(options.enabled ?? process.env.MARKET_DISABLED !== '1')) {
      return applyManualPrices(
        empty('Consulta automática desativada. Informe os preços em ex.'),
        manual,
        new Date(now()),
      )
    }
    if (now() >= refreshAt) {
      inFlight ??= refresh().finally(() => {
        inFlight = undefined
      })
      await inFlight
    }
    const view = cache ? currentView(cache, now()) : empty(failure ?? 'Mercado indisponível.')
    const result = applyManualPrices(view, manual, new Date(now()))
    if (cache && failure) result.warnings.push(failure)
    return result
  }
}

export const getMarketPrices = createMarketClient()
