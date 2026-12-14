import { createHash } from 'node:crypto'
import version from '../../data/reference/version.json' with { type: 'json' }
import { resourceId, type Base, type Item } from '../domain/index.js'

// IDs sem prefixo pertencem exclusivamente ao primeiro mercado publicado.
export function marketKey(
  id: string,
  market: Pick<typeof version, 'league' | 'mode' | 'realm'> = version,
) {
  if (
    market.realm === 'poe2' &&
    market.league === 'Conquerors of Wraeclast' &&
    market.mode === 'trade-softcore'
  )
    return id
  return [market.realm, market.league, market.mode, id].map(encodeURIComponent).join('/')
}

const variants = new WeakMap<Base[], Set<string>>()
export function hasVariant(bases: Base[], name: string) {
  let duplicates = variants.get(bases)
  if (!duplicates) {
    duplicates = new Set()
    const seen = new Set<string>()
    for (const b of bases) {
      const slug = resourceId(b.name)
      if (seen.has(slug)) duplicates.add(slug)
      seen.add(slug)
    }
    variants.set(bases, duplicates)
  }
  return duplicates.has(resourceId(name))
}

function canonical(key: string, value: unknown) {
  if (key === 'rawText') return undefined
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
}

// O preço e a posição na lista podem mudar sem trocar a peça.
export function offerKey(name: string, item: Item) {
  const affixes = item.affixes.map((a) => JSON.stringify(a, canonical)).sort()
  const fingerprint = createHash('sha256')
    .update(JSON.stringify({ ...item, affixes }, canonical))
    .digest('hex')
  return marketKey('offer-' + resourceId(name) + '-' + fingerprint)
}

export function atLevel(id: string, ilvl: number) {
  return id.replace(/-ilvl-\d+$/, '') + '-ilvl-' + ilvl
}
