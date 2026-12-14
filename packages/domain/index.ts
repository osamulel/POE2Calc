export type Catalog = {
  classes: ItemClass[]
  bases: Base[]
  modifiers: Modifier[]
  essences?: { id: string; name: string; mods: Record<string, string> }[]
  estimates?: WeightSnapshot
}
export type WeightSnapshot = {
  patch: string
  league: string
  build: string
  sourceHash: string
  collectedAt: string
  quality: 'ESTIMATED'
  basePools: Record<string, string>
  pools: Record<string, { url: string; weights: Record<string, number> }>
}
export type ItemClass = { id: string; name: string }
export type Base = {
  id: string
  classId: string
  name: string
  tags: string[]
  level: number | null
  implicits: string[]
  requirements?: Record<string, number>
  properties?: Record<string, unknown>
}
export type Modifier = {
  id: string
  name: string
  group: string
  groups?: string[]
  side: 'prefix' | 'suffix' | 'other'
  tags: string[]
  tiers: Tier[]
  classIds: string[]
  baseIds?: string[]
  source: string
}
export type Tier = {
  id: string
  tier: number | null
  level: number
  min: number | null
  max: number | null
  weight: number | null
  /** Apenas na consulta por base. A estimativa não substitui weight. */
  estimatedWeight?: number | null
  stats?: { id: string; min: number; max: number }[]
  text?: string
}
/** Intervalos ainda indistinguíveis depois de observar o resultado da etapa. */
export type RollRange = { tierId: string; min: number | null; max: number | null }
export function essenceTiers(catalog: Catalog, classId: string) {
  return new Set(catalog.essences?.map((e) => e.mods[classId]).filter(Boolean))
}
export type Origin = 'natural' | 'essence' | 'desecration' | 'unknown'
export type Affix = {
  origin?: Origin
  rawText?: string
  values?: number[]
  id: string
  tierId?: string
  tier?: number
  value?: number
  fractured?: boolean
  rolls?: RollRange[]
}
export type Item = {
  baseId: string
  classId: string
  rarity: 'normal' | 'magic' | 'rare' | 'unique'
  ilvl?: number
  quality?: number
  sockets?: number
  gemLevel?: number
  affixes: Affix[]
  identification?: 'identified' | 'unidentified' | 'inspect'
  reshapeGold?: number
  reshaped?: string
  recovered?: string[]
  unboundConfirmed?: boolean
  corrupted?: boolean
  mirrored?: boolean
  allocation?: string
  unknownAffixes?: number
  rawText?: string
  unresolved?: string[]
  displayedProperties?: string[]
  enchantments?: string[]
  implicits?: string[]
  socketed?: string[]
  twiceCorrupted?: boolean
  fractured?: boolean
  desecration?: 'none' | 'hidden' | 'offered' | 'revealed'
  desecrationSide?: 'prefix' | 'suffix'
  desecrationMinLevel?: number
  wellOptions?: Affix[]
  wellFee?: number
  sanctified?: boolean
  grantedSkillLevel?: number
  encounter?: string
  qualityType?: string
  name?: string
}
export type Goal = {
  origin?: Origin
  fractured?: boolean
  id: string
  mode: 'required' | 'optional' | 'forbidden'
  min?: number
  max?: number
  tier?: number
  exactTier?: boolean
  value?: string
  group?: string
}
export type PlanRequest = {
  maxStates?: number
  classId: string
  baseId?: string
  baseLevel?: number
  naturalRolls?: boolean
  recoverRegal?: boolean
  /** Cenário particular de uma única base. Não altera o catálogo. */
  weightOverrides?: Record<string, number>
  item?: Item
  goals: Goal[]
  groups?: Record<string, number>
  objective: 'cost' | 'chance'
  budget: number
  prices: Record<string, number>
  owned: Record<string, number>
  qualityPerUse?: number
  starts?: { item: Item; price: number }[]
}
export function resourceId(name: string) {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

export const numericProperties = new Set([
  'sockets',
  'quality',
  'gemLevel',
  'grantedSkillLevel',
  'freePrefixes',
  'freeSuffixes',
  'affixCount',
  'physicalMinimum',
  'physicalMaximum',
])
export const categoricalProperties = new Set([
  'allocation',
  'identity',
  'enchantment',
  'implicit',
  'socketed',
  'rarity',
  'encounter',
  'mirrored',
  'corrupted',
  'twiceCorrupted',
  'fractured',
  'desecration',
  'qualityType',
  'identified',
  'recovered',
  'reshaped',
])
export function validGoalFields(g: Goal) {
  if (
    (g.origin != null || g.fractured != null) &&
    (numericProperties.has(g.id) || categoricalProperties.has(g.id))
  )
    return false
  if (numericProperties.has(g.id))
    return (
      g.tier == null &&
      g.value == null &&
      [g.min, g.max].some((v) => v != null) &&
      [g.min, g.max].every((v) => v == null || (Number.isSafeInteger(v) && v >= 0))
    )
  if (categoricalProperties.has(g.id)) {
    if (g.min != null || g.max != null || g.tier != null || !g.value) return false
    if (g.id === 'rarity') return ['normal', 'magic', 'rare', 'unique'].includes(g.value)
    if (['mirrored', 'corrupted', 'twiceCorrupted', 'fractured'].includes(g.id))
      return ['true', 'false'].includes(g.value)
    if (g.id === 'identified' || g.id === 'reshaped') return g.value === 'true'
    if (g.id === 'desecration') return g.value === 'hidden'
    return true
  }
  return g.value == null
}
export const marketMaxAge = 4 * 60 * 60 * 1000
