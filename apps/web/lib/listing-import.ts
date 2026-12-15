import { z } from 'zod'
import version from '../../../data/reference/version.json'
import { publicListings } from '../../../packages/market/public-items'

export const marketScope = { league: version.league, realm: version.realm, mode: version.mode }
type Entry = { text: string; price: string }
const key = z.string().trim().min(1).max(200).toLowerCase()
const listing = z.strictObject({
  id: key,
  seller: key,
  amount: z.number().positive().max(1e9),
  currency: z.enum(['exalted', 'ex']),
  text: z.string().trim().min(1).max(8192),
})
const feed = z.object({
  league: z.literal(version.league),
  realm: z.literal(version.realm),
  mode: z.literal(version.mode),
  observedAt: z.iso.datetime({ offset: true }),
  listings: z.array(z.unknown()).optional(),
  stashes: z.array(z.unknown()).optional(),
})

export function localTime(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function prepareListings(input: string | { entries: Entry[]; time: string }, now = Date.now()) {
  let records: unknown[]
  let stamp: number
  if (typeof input === 'string') {
    let raw: unknown
    try {
      raw = JSON.parse(input)
    } catch {
      throw new Error('Confira a sintaxe do JSON.')
    }
    const parsed = feed.safeParse(raw)
    if (!parsed.success)
      throw new Error('Confira league, realm, mode e observedAt (ISO com fuso) no JSON.')
    const { listings, stashes, observedAt } = parsed.data
    if (!!listings === !!stashes) throw new Error('Informe apenas uma lista, listings ou stashes.')
    stamp = Date.parse(observedAt)
    records = listings ?? publicListings(stashes!)
  } else {
    stamp = new Date(input.time).getTime()
    records = input.entries.map(({ text, price }, i) => {
      const amount = price.trim().replace(',', '.')
      if (!/^\d+(?:\.\d+)?$/.test(amount) || Number(amount) <= 0 || Number(amount) > 1e9)
        throw new Error('Anúncio ' + (i + 1) + ' — informe um preço positivo de até 1 bilhão de ex.')
      return {
        id: String(i + 1),
        seller: String(i + 1),
        text,
        amount: Number(amount),
        currency: 'exalted',
      }
    })
  }
  if (!Number.isFinite(stamp) || stamp > now || now - stamp >= 1800000)
    throw new Error('Use uma consulta dos últimos 30 minutos, sem horário futuro.')
  if (records.length < 3 || records.length > 100) throw new Error('Inclua de 3 a 100 anúncios.')
  const sellers = new Map<string, string>()
  const ids = new Set<string>()
  const listings = records.map((record, i) => {
    const result = listing.safeParse(record)
    if (!result.success)
      throw new Error('Anúncio ' + (i + 1) + ' — confira o texto, identificadores e preço em ex.')
    const { id, seller, text, amount } = result.data
    if (ids.has(id)) throw new Error('Há IDs de anúncio repetidos. Mantenha um registro por item.')
    ids.add(id)
    if (!sellers.has(seller)) sellers.set(seller, 'vendedor-' + (sellers.size + 1))
    return { id: String(i + 1), seller: sellers.get(seller)!, text, amount, currency: 'exalted' }
  })
  if (sellers.size < 3) throw new Error('Use pelo menos três vendedores distintos.')
  return { ...marketScope, observedAt: new Date(stamp).toISOString(), listings }
}
