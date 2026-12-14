import { getMarketPrices } from './index.js'
import { inventory } from './inventory.js'

const { prices, quotes, excluded, warnings, ...metadata } = await getMarketPrices()
if (!metadata.snapshotId) throw new Error(warnings.join(' '))
const states = new Map(Object.values(quotes).map((quote) => [quote.itemId, quote.status]))
const active = inventory.filter((a) => a.availability === 'available')
const inputs = [...new Set(active.flatMap((a) => a.resourceIds))].sort()
const missing = inputs.filter((id) => !['unit', 'estimated'].includes(states.get(id) ?? ''))
const families = new Map<string, Set<string>>()
for (const { family, resourceIds } of active) {
  const ids = families.get(family) ?? new Set<string>()
  for (const id of resourceIds) ids.add(id)
  families.set(family, ids)
}
const byFamily = [...families].map(([name, needed]) => ({
  name,
  resources: needed.size,
  missing: missing.filter((id) => needed.has(id)).length,
}))
const totals: Record<string, number> = {}
for (const q of Object.values(quotes)) totals[q.status] = (totals[q.status] ?? 0) + 1
console.log(
  JSON.stringify(
    {
      ...metadata,
      warnings,
      totals,
      pricedIncludingUnit: Object.keys(prices).length,
      excludedCount: Object.keys(excluded).length,
      activeActions: active.length,
      inputs: inputs.length,
      missingCount: missing.length,
      byFamily,
      missing: missing.map((id) => ({ id, status: states.get(id) ?? 'missing' })),
    },
    null,
    2,
  ),
)
