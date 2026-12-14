import { z } from 'zod'
import version from '../../data/reference/version.json' with { type: 'json' }

const label = z.string().trim().min(1).max(250)
const bound = z.int().positive()
const modifier = z
  .strictObject({
    name: label,
    min: z.number().optional(),
    max: z.number().optional(),
    fractured: z.boolean().optional(),
  })
  .refine((m) => m.min === undefined || m.max === undefined || m.max >= m.min, {
    message: 'O valor máximo deve ser maior ou igual ao mínimo.',
  })
export const baseSearchSchema = z
  .strictObject({
    base: label.optional(),
    uniqueName: label.optional(),
    allocation: label.optional(),
    itemClass: label.optional(),
    ilvl: bound.optional(),
    maxIlvl: bound.optional(),
    rarity: z.enum(['normal', 'magic', 'rare', 'unique']).optional(),
    modifiers: z.array(modifier).max(30).optional(),
    freePrefixes: z.int().nonnegative().optional(),
    freeSuffixes: z.int().nonnegative().optional(),
    corrupted: z.boolean().optional(),
    mirrored: z.boolean().optional(),
    quality: z.int().nonnegative().optional(),
    sockets: z.int().nonnegative().optional(),
    gemLevel: bound.optional(),
  })
  .refine((q) => q.ilvl === undefined || q.maxIlvl === undefined || q.maxIlvl >= q.ilvl, {
    message: 'O nível máximo deve ser maior ou igual ao mínimo.',
  })

export type BaseSearch = z.infer<typeof baseSearchSchema>
const yesNo = (value: boolean) => (value ? 'Sim' : 'Não')

/** Only a browser link. GGG does not document an API to submit PoE 2 trade filters. */
export function baseSearch(input: BaseSearch) {
  const q = baseSearchSchema.parse(input)
  const filters: string[] = []
  if (q.itemClass) filters.push('Classe · ' + q.itemClass)
  if (q.base) filters.push('Base · ' + q.base)
  if (q.uniqueName) filters.push('Nome do único · ' + q.uniqueName)
  if (q.allocation) filters.push('Passiva alocada · ' + q.allocation)
  if (q.rarity) filters.push('Raridade · ' + q.rarity)
  if (q.ilvl !== undefined) filters.push('Item Level ≥ ' + q.ilvl)
  if (q.maxIlvl !== undefined) filters.push('Item Level ≤ ' + q.maxIlvl)
  if (q.quality !== undefined) filters.push('Qualidade ≥ ' + q.quality + '%')
  if (q.sockets !== undefined) filters.push('Encaixes ≥ ' + q.sockets)
  if (q.gemLevel !== undefined) filters.push('Nível da gema ≥ ' + q.gemLevel)
  if (q.freePrefixes !== undefined) filters.push('Prefixos livres ≥ ' + q.freePrefixes)
  if (q.freeSuffixes !== undefined) filters.push('Sufixos livres ≥ ' + q.freeSuffixes)
  if (q.corrupted !== undefined) filters.push('Corrompido · ' + yesNo(q.corrupted))
  if (q.mirrored !== undefined) filters.push('Espelhado · ' + yesNo(q.mirrored))
  for (const m of q.modifiers ?? []) {
    const pieces = [m.name]
    if (m.fractured !== undefined) pieces.push(m.fractured ? '(fraturado)' : '(sem fratura)')
    if (m.min !== undefined) pieces.push('≥ ' + m.min)
    if (m.max !== undefined) pieces.push('≤ ' + m.max)
    filters.push(pieces.join(' '))
  }
  const league = version.league
  const valid = version.status === 'CONFIRMED' && version.realm === 'poe2' && league
  const url = valid
    ? 'https://www.pathofexile.com/trade2/search/poe2/' + encodeURIComponent(league)
    : null
  const warnings = [
    url
      ? 'O link abre a liga no Trade. Aplique os filtros manualmente, confira várias ofertas e informe o preço em ex.'
      : 'A liga ainda não foi confirmada.',
  ]
  return { league, filters, url, warnings }
}
