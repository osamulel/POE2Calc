import type { Goal, Item, Target } from './types'

type Fields = (string | undefined)[]
function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+%−-]+/gu, ' ')
    .replace(/[-−](?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Rank whole fields before phrases, then unordered fragments within a single candidate. */
export function searchRows<T>(rows: T[], query: string, fields: (row: T) => Fields): T[] {
  const phrase = normalize(query)
  if (!phrase) return rows
  const terms = phrase.split(' ')
  const ranks: T[][] = [[], [], []]
  for (const row of rows) {
    const values = fields(row).map((v) => normalize(v ?? ''))
    if (values.includes(phrase)) ranks[0]!.push(row)
    else if (values.some((v) => v.includes(phrase))) ranks[1]!.push(row)
    else if (terms.every((term) => values.some((v) => v.includes(term)))) ranks[2]!.push(row)
  }
  return ranks.flat()
}

export const origins = {
  natural: 'Natural',
  essence: 'Essência',
  desecration: 'Desecration',
  unknown: 'Origem desconhecida',
}
function sideLabel(side?: string) {
  return side === 'prefix' ? 'Prefixo' : side === 'suffix' ? 'Sufixo' : 'Lado não identificado'
}
export function lineLabel(a: Item['affixes'][number], side?: string) {
  return ['Explícito', sideLabel(side), origins[a.origin ?? 'unknown'], a.fractured ? 'Fraturado' : '']
    .filter(Boolean)
    .join(' · ')
}
export function goalRestriction(g: Goal) {
  return [
    g.origin && origins[g.origin],
    g.fractured == null ? '' : g.fractured ? 'Fraturado' : 'Sem fratura',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function targetLabel({ mod }: Target) {
  return mod
    ? [
        'Explícito',
        sideLabel(mod.side),
        mod.source === 'natural' ? 'Natural' : 'Essência (Essence)',
      ].join(' · ')
    : ''
}
export function targetFields(t: Target): Fields {
  const m = t.mod
  return [
    t.name,
    m?.name,
    m?.group,
    ...(m?.groups ?? []),
    m?.source,
    m?.side,
    targetLabel(t),
    ...(m?.tags ?? []),
    ...(t.cap?.options ?? []),
  ]
}
export function searchTargets(rows: Target[], query: string) {
  return searchRows(rows, query, (t) => [...targetFields(t), ...(t.mod?.tiers.map((v) => v.text) ?? [])])
}
