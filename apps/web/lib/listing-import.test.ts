import { test, expect } from 'vitest'
import { prepareListings, marketScope, localTime } from './listing-import'
const now = Date.parse('2026-12-14T14:00:00Z')
const entries = ['10', '10,5', '12'].map((price) => ({ text: 'Rattling Sceptre', price }))
const time = localTime(new Date(now))
const input = { entries, time }
test('prepara valores em ex com pseudônimos e horário local', () => {
  const result = prepareListings(input, now)
  expect(result.observedAt).toBe(new Date(now).toISOString())
  expect(result.listings[1]).toEqual({
    id: '2',
    seller: 'vendedor-2',
    text: 'Rattling Sceptre',
    amount: 10.5,
    currency: 'exalted',
  })
})
test('recusa dados expirados, futuros, incompletos ou inválidos', () => {
  for (const age of [-1, 1800000]) expect(() => prepareListings(input, now + age)).toThrow(/30 minutos/)
  expect(() => prepareListings({ ...input, entries: entries.slice(1) }, now)).toThrow(/3 a 100/)
  for (const price of ['1 ex', '-1', '0', '1e3', '1,2,3', '1000000001'])
    expect(() => prepareListings({ time, entries: [...entries, { price, text: 'item' }] }, now)).toThrow(
      /preço/,
    )
})
test('anonimiza IDs e vendedores sem multiplicar amostras, recusa liga diferente', () => {
  const data = {
    ...marketScope,
    observedAt: new Date(now).toISOString(),
    listings: ['abc', 'def', 'ghi', ' ABC '].map((seller, i) => ({
      id: 'id-' + i,
      seller,
      text: 'item',
      currency: 'ex',
      amount: 12,
    })),
  }
  const result = prepareListings(JSON.stringify(data), now)
  expect(result.listings[0].seller).toBe(result.listings[3].seller)
  expect(JSON.stringify(result)).not.toMatch(/abc|def|ghi|id-1/i)
  expect(() => prepareListings(JSON.stringify({ ...data, mode: 'hardcore' }), now)).toThrow(/mode/)
  expect(() =>
    prepareListings(JSON.stringify({ ...data, listings: data.listings.filter((_, i) => i !== 1) }), now),
  ).toThrow(/distintos/)
})
