import type { Item, Modifier, Tier } from '../domain/index.js'
import { capacity, compatible, hasAffixPool, rareCapacity } from './capabilities.js'
import { knownResource, orbVariants } from './evidence.js'
import { checkItem, groups, sideCount } from './targets.js'
import type { Context } from './types.js'

type Side = 'prefix' | 'suffix'
type Candidate = { mod: Modifier; tier: Tier }

/** A raridade é a da saída. O lado só é explícito quando imposto por um Omen. */
export type NaturalPool = {
  name: string
  omen?: string
  rarity: Item['rarity']
  threshold: number
  side?: Side
  candidates: Candidate[]
}

const omens = [
  ['prefix', 'Omen of Sinistral Exaltation'],
  ['suffix', 'Omen of Dextral Exaltation'],
] as const

// O inventário de ações é fixo por patch. As linhas elegíveis dependem do estado.
const variants = new Map<string, { name: string; threshold: number }[]>()
function currencies(basic: string, classId: string) {
  const key = classId + '/' + basic
  let rows = variants.get(key)
  if (!rows) {
    rows = orbVariants(basic, classId)
    if (knownResource(basic, classId)) rows.unshift({ name: basic, threshold: 0 })
    variants.set(key, rows)
  }
  return rows
}

function eligibleState(item: Item, ctx: Context) {
  if (
    item.rarity === 'unique' ||
    item.corrupted ||
    item.twiceCorrupted ||
    item.mirrored ||
    item.sanctified ||
    item.reshaped ||
    item.recovered ||
    item.identification === 'unidentified' ||
    item.identification === 'inspect' ||
    item.unknownAffixes ||
    item.wellOptions ||
    item.wellFee !== undefined ||
    (item.desecration && item.desecration !== 'none') ||
    (item.fractured && !item.affixes.some((a) => a.fractured)) ||
    (item.rarity === 'magic' && !item.affixes.length) ||
    !hasAffixPool(ctx.base) ||
    checkItem(item, ctx).length
  )
    return false

  // A única aquisição confirmada da Waystone de tier 16 é por corrupção.
  // https://www.poe2wiki.net/wiki/Waystone_(Tier_16)
  if (ctx.base.classId === 'Map' && ctx.base.tags.includes('map_key_highest')) return false
  // Grasping Mail e suas variantes também têm linhas de Ring e Genesis ausentes
  // do índice natural da armadura. Uma distribuição parcial superestimaria os acertos.
  return !ctx.base.implicits.includes('Can roll Ring Modifiers')
}

/** O corte é aplicado a cada tipo de modificador depois de restringir pelo ilvl.
 * Se eliminaria o tipo inteiro, seu melhor tier disponível continua elegível.
 * O grupo de bloqueio pode abranger tipos distintos e não define esta exceção.
 * https://poe2db.tw/us/Minimum_Modifier_Level
 * https://www.poe2wiki.net/wiki/Perfect_Exalted_Orb
 */
function draw(mods: Modifier[], ilvl: number, threshold: number): Candidate[] {
  const seen = new Set<string>()
  const candidates: Candidate[] = []
  const add = (mod: Modifier, tier: Tier) => {
    if (seen.has(tier.id)) return
    seen.add(tier.id)
    candidates.push({ mod, tier })
  }
  for (const mod of mods) {
    let best: Tier | undefined
    for (const tier of mod.tiers) {
      if (tier.level > ilvl) continue
      if (tier.level >= threshold) add(mod, tier)
      if (
        !best ||
        tier.level > best.level ||
        (tier.level === best.level && (tier.tier ?? Infinity) < (best.tier ?? Infinity))
      )
        best = tier
    }
    if (best && best.level < threshold) add(mod, best)
  }
  // Uma mesma semente deve percorrer as opções na mesma ordem mesmo que a
  // ordem de importação das linhas do catálogo mude.
  return candidates.sort((a, b) => {
    if (a.mod.id !== b.mod.id) return a.mod.id < b.mod.id ? -1 : 1
    if (a.tier.level !== b.tier.level) return b.tier.level - a.tier.level
    return a.tier.id === b.tier.id ? 0 : a.tier.id < b.tier.id ? -1 : 1
  })
}

/** Enumera operações que acrescentam exatamente uma linha natural.
 * Não consulta metas, preços ou pesos. Todos os candidatos válidos permanecem
 * no conjunto, inclusive os que inviabilizam a estratégia.
 */
export function naturalPools(item: Item, ctx: Context): NaturalPool[] {
  const { base } = ctx
  const { ilvl } = item
  if (ilvl === undefined || !eligibleState(item, ctx)) return []

  const occupied = new Set<string>()
  for (const affix of item.affixes) {
    const existing = ctx.modifiers.get(affix.id)
    if (!existing || existing.side === 'other' || !compatible(existing, base)) return []
    for (const group of groups(existing)) occupied.add(group)
  }
  const free = [...ctx.modifiers.values()].filter(
    (mod) =>
      mod.source === 'natural' &&
      mod.side !== 'other' &&
      compatible(mod, base) &&
      !groups(mod).some((g) => occupied.has(g)),
  )
  const pools: NaturalPool[] = []
  const append = (basic: string, rarity: 'magic' | 'rare') => {
    const result = { ...item, rarity }
    const prefix = sideCount(item, ctx, 'prefix') < capacity(base, result, 'prefix')
    const suffix = sideCount(item, ctx, 'suffix') < capacity(base, result, 'suffix')
    if (!prefix && !suffix) return
    const mods = free.filter((mod) => (mod.side === 'prefix' ? prefix : suffix))
    for (const { name, threshold } of currencies(basic, base.classId)) {
      if (ilvl < threshold) continue
      const candidates = draw(mods, ilvl, threshold)
      if (!candidates.length) continue
      pools.push({ name, threshold, rarity, candidates })
      if (basic !== 'Exalted Orb') continue
      for (const [side, omen] of omens) {
        if (!knownResource(omen, base.classId)) continue
        const filtered = candidates.filter(({ mod }) => mod.side === side)
        if (filtered.length) pools.push({ name, omen, side, threshold, rarity, candidates: filtered })
      }
    }
  }
  if (item.rarity === 'normal') append('Orb of Transmutation', 'magic')
  if (item.rarity === 'magic') {
    append('Orb of Augmentation', 'magic')
    // Regal preserva as linhas existentes e usa as vagas da raridade Rare.
    if (rareCapacity(base)) append('Regal Orb', 'rare')
  }
  if (item.rarity === 'rare') append('Exalted Orb', 'rare')
  return pools
}
