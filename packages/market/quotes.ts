import { resourceId } from '../domain/index.js'
import { z } from 'zod'

// The v1 schema accepts integer strings as well as JSON numbers.
const count = z
  .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  .pipe(z.int().nonnegative())
const currency = z.object({
  Text: z.string().trim().min(1),
  BaseItemTypeId: z.string().min(1),
})
const volume = z.object({ VolumeTraded: count })
const ex = {
  BaseCurrencyBaseItemTypeId: z.literal('Metadata/Items/Currency/CurrencyAddModToRare'),
  BaseCurrencyText: z.literal('Exalted Orb'),
}

export const leagueSchema = z.array(z.object({ Value: z.string(), IsCurrent: z.boolean() }))
export const exchangeSchema = z.object({ ...ex, Epoch: count })
const pairsSchema = z
  .array(
    z.object({
      ...ex,
      CurrencyExchangeSnapshotId: count,
      CurrencyOne: currency,
      CurrencyTwo: currency,
      CurrencyOneData: volume,
      CurrencyTwoData: volume,
    }),
  )
  .min(1)

export { resourceId } from '../domain/index.js'
export const unit = 'exalted-orb'
const bridges = new Set(['divine-orb', 'chaos-orb'])
const minimumVolume = 5

export type Observation = {
  /** Aggregate volumes in the resource and its counter-currency, not counts of individual trades. */
  quantity: number
  amount: number
  currency: string
  exPerCurrency: number | null
  valueEx: number | null
  rejected?: 'low_liquidity' | 'no_conversion' | 'outlier'
}
export type MarketQuote = {
  name: string
  itemId?: string
  ex: number | null
  status: 'unit' | 'estimated' | 'low_liquidity' | 'conflicting' | 'unknown' | 'manual' | 'stale'
  minimumEx?: number
  medianEx?: number
  observations: Observation[]
  manualAt?: string
}

export function unitQuote(): MarketQuote {
  return { name: 'Exalted Orb', ex: 1, status: 'unit', observations: [] }
}

function median(values: number[]) {
  const mid = Math.floor(values.length / 2)
  return values.length % 2 === 1 ? values[mid] : (values[mid - 1] + values[mid]) / 2
}

// Multiple pairs can refer to the same resource. Preserve original volumes and rates.
// Protect the median against a stray illiquid or anomalous pair. Never convert unknowns to zero.
function summarize(quote: MarketQuote): void {
  const candidates = quote.observations
    .filter((o): o is Observation & { valueEx: number } => !o.rejected && o.valueEx !== null)
    .sort((a, b) => a.valueEx - b.valueEx)
  if (!candidates.length) {
    if (quote.observations.some((o) => o.rejected === 'low_liquidity')) quote.status = 'low_liquidity'
    return
  }
  if (candidates.length >= 3) {
    const center = median(candidates.map((o) => o.valueEx))
    for (const o of candidates) {
      if (o.valueEx > 2 * center || o.valueEx < center / 2) o.rejected = 'outlier'
    }
  }
  const retained = candidates.filter((o) => !o.rejected)
  if (
    retained.length < Math.min(2, candidates.length) ||
    retained[retained.length - 1].valueEx > 2 * retained[0].valueEx
  ) {
    quote.status = 'conflicting'
    return
  }
  quote.status = 'estimated'
  quote.minimumEx = retained[0].valueEx
  quote.medianEx = median(retained.map((o) => o.valueEx))
  // Weight by quantity of the target to avoid giving a larger vote to inflated ask prices.
  const total = retained.reduce((sum, o) => sum + o.quantity, 0)
  let cumulative = 0
  for (let i = 0; i < retained.length; i++) {
    const o = retained[i]
    cumulative += o.quantity
    if (2 * cumulative < total) continue
    quote.ex = 2 * cumulative === total ? (o.valueEx + retained[i + 1].valueEx) / 2 : o.valueEx
    break
  }
}

/** Normalize a single league and snapshot, never read other leagues or infer values from names alone. */
export function normalizePairs(
  raw: unknown,
  eligible?: (id: string, itemId: string, name: string) => boolean,
) {
  const rows = pairsSchema.parse(raw)
  const snapshotId = rows[0].CurrencyExchangeSnapshotId
  const quotes: Record<string, MarketQuote> = Object.create(null)
  quotes[unit] = { ...unitQuote(), itemId: ex.BaseCurrencyBaseItemTypeId.value }
  const rates = new Map([[unit, 1]])
  const seen = new Set<string>()

  function add(item: z.infer<typeof currency>) {
    const id = resourceId(item.Text)
    if (eligible && !eligible(id, item.BaseItemTypeId, item.Text)) return null
    if (!id || (quotes[id] && quotes[id].itemId !== item.BaseItemTypeId)) {
      throw new Error('Identificação ambígua de material na cotação.')
    }
    quotes[id] ??= {
      name: item.Text,
      itemId: item.BaseItemTypeId,
      ex: null,
      status: 'unknown',
      observations: [],
    }
    return id
  }

  const pairs = rows.map((row) => {
    const a = add(row.CurrencyOne)
    const b = add(row.CurrencyTwo)
    const qtyA = row.CurrencyOneData.VolumeTraded
    const qtyB = row.CurrencyTwoData.VolumeTraded
    if (row.CurrencyExchangeSnapshotId !== snapshotId) throw new Error('Dados de períodos diferentes.')
    if (!a || !b) return null
    const key = [a, b].sort().join('|')
    if (a === b || seen.has(key)) {
      throw new Error('Pares repetidos ou de períodos diferentes.')
    }
    seen.add(key)
    if (Math.min(qtyA, qtyB) >= minimumVolume) {
      if (a === unit && bridges.has(b)) rates.set(b, qtyA / qtyB)
      if (b === unit && bridges.has(a)) rates.set(a, qtyB / qtyA)
    }
    return { a, b, qtyA, qtyB }
  })

  function observe(id: string, currency: string, quantity: number, amount: number) {
    if (id === unit || (currency !== unit && (!bridges.has(currency) || bridges.has(id)))) return
    const exPerCurrency = rates.get(currency) ?? null
    const valueEx = exPerCurrency && amount && quantity ? (amount * exPerCurrency) / quantity : null
    const rejected =
      Math.min(quantity, amount) < minimumVolume
        ? 'low_liquidity'
        : exPerCurrency === null
          ? 'no_conversion'
          : undefined
    quotes[id].observations.push({ quantity, amount, currency, exPerCurrency, valueEx, rejected })
  }
  for (const pair of pairs) {
    if (!pair) continue
    const { a, b, qtyA, qtyB } = pair
    observe(a, b, qtyA, qtyB)
    observe(b, a, qtyB, qtyA)
  }
  const prices: Record<string, number> = Object.create(null)
  for (const [id, quote] of Object.entries(quotes)) {
    if (id !== unit) summarize(quote)
    if (quote.ex !== null) prices[id] = quote.ex
  }
  return { snapshotId, quotes, prices }
}
