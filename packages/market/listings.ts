import { setImmediate } from 'node:timers/promises'
import { z } from 'zod'
import version from '../../data/reference/version.json' with { type: 'json' }
import type { Item } from '../domain/index.js'
import { getCatalog } from '../game-data/index.js'
import { parseItem, type Parsed } from '../item-parser/index.js'
import { matchesImplicit } from '../item-parser/modifiers.js'
import { validateItem } from '../crafting-engine/targets.js'
import { quoteMismatch } from './acquisition.js'
import { publicListings } from './public-items.js'

const minute = 60000
const lifetime = 30 * minute
const method =
  'Mediana em ex da menor oferta por vendedor, mínimo de 3 vendedores e máximo de 2× entre extremos.'
const quotePrice = z.number().positive().max(1e9).nullable()
export const baseQuoteSchema = z.strictObject({
  source: z.string(),
  status: z.enum(['estimated', 'unavailable', 'insufficient', 'conflict']),
  ex: quotePrice,
  sample: z.int().nonnegative(),
  min: quotePrice,
  max: quotePrice,
  method: z.string(),
  updatedAt: z.iso.datetime().nullable(),
  expiresAt: z.iso.datetime().nullable(),
  warnings: z.array(z.string()),
})
export type BaseQuoteResult = z.infer<typeof baseQuoteSchema>
const instant = z.iso.datetime({ offset: true })
const scope = z.object({
  league: z.literal(version.league),
  realm: z.literal('poe2'),
  mode: z.literal(version.mode),
  observedAt: instant,
})
const batch = z.union([
  scope.extend({ listings: z.array(z.unknown()).max(5000), stashes: z.never().optional() }),
  scope.extend({ stashes: z.array(z.unknown()).max(5000), listings: z.never().optional() }),
])
const identifier = z.string().trim().min(1).max(200).toLowerCase()
const row = z.strictObject({
  id: identifier,
  seller: identifier,
  text: z.string().min(1).max(8192),
  amount: z.number().positive().max(1e9),
  currency: z.enum(['exalted', 'ex']),
})
type Snapshot = { updated: number; rows: z.infer<typeof row>[]; parsed: Map<string, Parsed | null> }
function decode(data: unknown, local: boolean): Snapshot {
  const input = batch.parse(typeof data === 'string' ? JSON.parse(data) : data)
  const records = input.listings ?? publicListings(input.stashes!)
  if (records.length > (local ? 100 : 5000)) throw new Error()
  const byId = new Map<string, z.infer<typeof row> | null>()
  for (const record of records) {
    const entry = row.safeParse(record)
    if (!entry.success) continue
    const { id } = entry.data
    const old = byId.get(id)
    if (old === undefined) byId.set(id, entry.data)
    else if (
      old &&
      (old.seller !== entry.data.seller ||
        old.amount !== entry.data.amount ||
        old.text !== entry.data.text)
    )
      byId.set(id, null)
  }
  return {
    updated: Date.parse(input.observedAt),
    rows: [...byId.values()].filter((r) => r !== null),
    parsed: new Map(),
  }
}
async function estimate(item: Item, snapshot: Snapshot, result: BaseQuoteResult, now: number) {
  const { updated, rows, parsed } = snapshot
  result.updatedAt = new Date(updated).toISOString()
  result.expiresAt = new Date(updated + lifetime).toISOString()
  if (updated > now || now >= updated + lifetime) {
    result.warnings.push('A captura está vencida ou no futuro. Atualize as ofertas.')
    return result
  }
  const catalog = getCatalog()
  const base = catalog.bases.find((b) => b.id === item.baseId)
  if (
    !base ||
    !item.ilvl ||
    item.affixes.length > 1 ||
    !['normal', 'magic'].includes(item.rarity) ||
    item.unknownAffixes ||
    item.socketed?.length ||
    item.enchantments?.length ||
    item.allocation ||
    item.reshaped ||
    item.identification === 'unidentified' ||
    item.corrupted ||
    item.fractured ||
    item.mirrored ||
    item.sanctified ||
    (item.desecration && item.desecration !== 'none') ||
    item.affixes.some(
      (a) => !a.tierId || a.fractured || a.origin === 'essence' || a.origin === 'desecration',
    ) ||
    validateItem(item, catalog).length
  ) {
    result.warnings.push(
      'A estimativa exige base normal ou mágica identificada, com iLvl e até um afixo natural conhecido.',
    )
    return result
  }
  const prices = new Map<string, number>()
  const name = base.name.toLowerCase()
  let examined = 0
  for (const record of rows) {
    if (!record.text.toLowerCase().includes(name)) continue
    if (!parsed.has(record.text)) {
      try {
        if (++examined % 10 === 0) await setImmediate()
        const lines = record.text.split(/\r?\n/)
        if (
          [/^\s*(?:quality|qualidade)\b/i, /^\s*(?:sockets|encaixes|engastes):/i].some(
            (re) => lines.filter((l) => re.test(l)).length > 1,
          )
        ) {
          parsed.set(record.text, null)
          continue
        }
        const p = parseItem(record.text, catalog)
        parsed.set(record.text, p.item && !validateItem(p.item, catalog).length ? p : null)
      } catch {
        parsed.set(record.text, null)
      }
    }
    const p = parsed.get(record.text)
    if (!p || quoteMismatch(item, p) || !p.item) continue
    if (
      p.item.implicits?.some(
        (line) => !base.implicits.some((template) => matchesImplicit(line, template)),
      )
    )
      continue
    if (item.grantedSkillLevel != null && item.grantedSkillLevel !== p.item.grantedSkillLevel) continue
    prices.set(record.seller, Math.min(prices.get(record.seller) ?? Infinity, record.amount))
  }
  const values = [...prices.values()].sort((a, b) => a - b)
  const n = values.length
  result.sample = n
  result.min = values[0] ?? null
  result.max = values.at(-1) ?? null
  if (n < 3) {
    result.status = 'insufficient'
    result.warnings.push('Faltam vendedores distintos com peças comparáveis em ex.')
  } else if (values[n - 1] > 2 * values[0]) {
    result.status = 'conflict'
    result.warnings.push('O maior preço supera o dobro do menor. Confira as ofertas manualmente.')
  } else {
    result.status = 'estimated'
    result.ex = (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2
    result.warnings.push('Preço pedido, sem garantia de disponibilidade ou venda.')
  }
  return result
}

export function createBaseQuoteClient({
  url = process.env.BASE_LISTINGS_URL,
  fetcher = fetch,
  now = Date.now,
  enabled = process.env.MARKET_DISABLED !== '1',
}: { url?: string; fetcher?: typeof fetch; now?: () => number; enabled?: boolean } = {}) {
  let cached: Snapshot | undefined
  let pending: Promise<void> | undefined
  let refreshAt = 0
  let failed = false
  async function refresh(endpoint: URL) {
    failed = true
    refreshAt = now() + minute
    const response = await fetcher(endpoint, {
      redirect: 'error',
      credentials: 'omit',
      signal: AbortSignal.timeout(8000),
      headers: { accept: 'application/json' },
    })
    const wait = response.headers.get('retry-after')
    if (wait)
      refreshAt = Math.max(
        refreshAt,
        /^\d+$/.test(wait) ? now() + Number(wait) * 1000 : Date.parse(wait) || 0,
      )
    if (
      !response.ok ||
      !response.body ||
      !response.headers.get('content-type')?.includes('application/json')
    )
      throw new Error()
    const reader = response.body.getReader()
    let body = ''
    const decoder = new TextDecoder()
    for (let size = 0; ;) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > 8 * 1024 * 1024) {
        await reader.cancel()
        throw new Error()
      }
      body += decoder.decode(part.value, { stream: true })
    }
    const snapshot = decode(body + decoder.decode(), false)
    if (
      snapshot.updated > now() ||
      snapshot.updated + lifetime <= now() ||
      (cached && snapshot.updated < cached.updated)
    )
      throw new Error()
    cached = snapshot
    failed = false
    const maxAge = response.headers.get('cache-control')?.match(/\bmax-age=(\d+)/i)
    refreshAt = Math.max(refreshAt, now() + 5 * minute, now() + Number(maxAge?.[1] ?? 0) * 1000)
  }
  return async function getBaseQuote(item: Item, imported?: unknown): Promise<BaseQuoteResult> {
    const local = imported !== undefined
    const result: BaseQuoteResult = {
      source: local ? 'Anúncios importados' : 'Feed de anúncios',
      method,
      status: 'unavailable',
      ex: null,
      sample: 0,
      min: null,
      max: null,
      updatedAt: null,
      expiresAt: null,
      warnings: [],
    }
    try {
      if (local) return await estimate(item, decode(imported, true), result, now())
      if (!enabled || !url) {
        result.warnings.push('Sem feed ativo. Importe anúncios ou informe o preço manualmente.')
        return result
      }
      const endpoint = new URL(url)
      if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw new Error()
      result.source = 'Feed · ' + endpoint.hostname
      if (!pending && now() >= refreshAt)
        pending = refresh(endpoint)
          .catch(() => {})
          .finally(() => {
            pending = undefined
          })
      await pending
      if (!cached) throw new Error()
      if (failed)
        result.warnings.push('Falha na atualização. Usando a última captura dentro da validade.')
      return await estimate(item, cached, result, now())
    } catch {
      result.warnings.push(
        local
          ? 'Importação inválida. Confira o formato, liga, reino, modo e data da captura.'
          : 'Feed indisponível ou inválido. Use a cotação manual.',
      )
      return result
    }
  }
}
export const getBaseQuote = createBaseQuoteClient()
