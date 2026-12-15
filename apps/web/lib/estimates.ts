import type { BaseQuoteResult } from '@core/market/listings'

export type Estimates = Record<string, BaseQuoteResult>
export function usable(quote: BaseQuoteResult, now = Date.now()) {
  return (
    quote.status === 'estimated' &&
    quote.ex != null &&
    quote.ex > 0 &&
    Date.parse(quote.updatedAt ?? '') <= now &&
    Date.parse(quote.expiresAt ?? '') > now
  )
}

// Imported observations last only for this plan. Recalculate feed quotes on the server.
export function sessionEstimates(
  manual: Record<string, number>,
  estimates: Estimates,
  now = Date.now(),
) {
  const retained = Object.entries(estimates).filter(
    ([id, quote]) => manual[id] == null && usable(quote, now),
  )
  return {
    estimates: Object.fromEntries(retained),
    prices: Object.fromEntries(retained.map(([id, quote]) => [id, quote.ex!])),
  }
}
