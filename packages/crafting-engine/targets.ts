import type { Affix, Base, Catalog, Goal, Item, Modifier, PlanRequest, Tier } from '../domain/index.js'
import {
  canInstil,
  capacity,
  inherentSockets,
  implicitOptions,
  limitFor,
  hasAffixPool,
  indexModifiers,
  isGem,
  rareCapacity,
  socketLimit,
} from './capabilities.js'
import { catalystCapabilities } from './catalysts.js'
import { physicalBounds } from './physical.js'
import type { Context } from './types.js'
import { matchesImplicit, validValues } from '../item-parser/modifiers.js'

import {
  essenceTiers,
  numericProperties,
  categoricalProperties,
  validGoalFields,
} from '../domain/index.js'
export const properties = new Set([...numericProperties, ...categoricalProperties])
type Match = boolean | null
export function groups(mod: Modifier): string[] {
  return [...new Set([mod.group, ...(mod.groups ?? [])])]
}
export function overlaps(a: Modifier, b: Modifier) {
  return groups(a).some((g) => groups(b).includes(g))
}
function reservedSide(item: Item) {
  return item.desecration === 'hidden' || item.desecration === 'offered'
    ? item.desecrationSide
    : undefined
}
function uncertainSlots(item: Item) {
  if (item.desecration === 'offered' || item.desecration === 'hidden') return reservedSide(item) ? 0 : 1
  return item.unknownAffixes ?? 0
}
export function affixCount(item: Item) {
  return item.affixes.length + uncertainSlots(item) + Number(!!reservedSide(item))
}
export function sideCount(item: Item, ctx: Context, side: Modifier['side']) {
  return (
    Number(reservedSide(item) === side) +
    item.affixes.filter((a) => ctx.modifiers.get(a.id)?.side === side).length
  )
}
export function span(goal: Goal, low?: number | null, high?: number | null): Match {
  if (goal.min == null && goal.max == null) return true
  if (low == null || high == null) return null
  const min = goal.min ?? -Infinity,
    max = goal.max ?? Infinity
  return low >= min && high <= max ? true : low > max || high < min ? false : null
}
export function tierMeets(tier: Tier, goal: Goal, value?: number): Match {
  const fits = span(goal, value ?? tier.min, value ?? tier.max)
  if (fits === false || goal.tier === undefined) return fits
  if (tier.tier === null) return null
  if (goal.exactTier ? tier.tier !== goal.tier : tier.tier > goal.tier) return false
  return fits
}
function validValue(t: Tier, value: number) {
  if (!Number.isFinite(value)) return false
  if (t.min === null || t.max === null) return false
  if (value < t.min || value > t.max) return false
  if (t.min === t.max || value === t.min || value === t.max) return true
  const stat = t.stats?.[0]
  const width = stat ? stat.max - stat.min : t.max - t.min
  if (!Number.isSafeInteger(width) || width <= 0) return false
  const index = ((value - t.min) * width) / (t.max - t.min)
  return Math.abs(index - Math.round(index)) < 1e-8
}
function possibleTiers(mod: Modifier, affix: Affix) {
  return mod.tiers.filter((t) => {
    if (
      affix.values &&
      (!validValues(t, affix.values) ||
        affix.rolls ||
        (affix.value != null && affix.values[0] !== affix.value))
    )
      return false
    if (affix.rolls && !affix.rolls.some((r) => r.tierId === t.id)) return false
    if (affix.tierId && t.id !== affix.tierId) return false
    if (affix.tier !== undefined && t.tier !== affix.tier) return false
    return affix.value === undefined || validValue(t, affix.value)
  })
}
function modMatch(item: Item, goal: Goal, ctx: Context): Match {
  if (item.rarity === 'unique') return null
  const mod = ctx.modifiers.get(goal.id)
  if (!mod) return false
  const affix = item.affixes.find((a) => a.id === goal.id)
  if (!affix) return item.unknownAffixes ? null : false
  const origin = affix.origin ?? 'unknown'
  const uncertainOrigin = goal.origin !== undefined && goal.origin !== 'unknown' && origin === 'unknown'
  if (goal.origin !== undefined && !uncertainOrigin && goal.origin !== origin) return false
  const uncertainFracture =
    goal.fractured !== undefined && !!item.fractured && !item.affixes.some((a) => a.fractured)
  if (goal.fractured !== undefined && !uncertainFracture && goal.fractured !== !!affix.fractured)
    return false
  const possibilities = possibleTiers(mod, affix).flatMap((t) =>
    affix.rolls
      ? affix.rolls
          .filter((r) => r.tierId === t.id)
          .map((r) => tierMeets({ ...t, min: r.min, max: r.max }, goal))
      : [tierMeets(t, goal, affix.value)],
  )
  if (!possibilities.length) return null
  if (possibilities.every((x) => x === true)) return uncertainOrigin || uncertainFracture ? null : true
  if (possibilities.every((x) => x === false)) return false
  return null
}
/** null = observação insuficiente. Também impede aceitar uma condição proibida por engano. */
export function matches(item: Item, goal: Goal, ctx: Context): Match {
  const { base } = ctx
  if (item.reshaped) return goal.id === 'reshaped' ? true : null
  if (item.recovered)
    return goal.id === 'recovered' ? !!goal.value && item.recovered.includes(goal.value) : null
  if (goal.id === 'identified')
    return item.identification === undefined ? null : item.identification !== 'unidentified'
  if (item.identification === 'unidentified' || item.identification === 'inspect') return null
  const exact = (v?: string) => (goal.value !== undefined ? v === goal.value : !!v)
  switch (goal.id) {
    case 'physicalMinimum':
    case 'physicalMaximum': {
      const bounds = physicalBounds(item, ctx, goal.id)
      return bounds ? span(goal, ...bounds) : null
    }
    case 'quality':
    case 'sockets':
    case 'gemLevel':
    case 'grantedSkillLevel': {
      const n = item[goal.id]
      return n === undefined ? null : span(goal, n, n)
    }
    case 'qualityType':
      return item.qualityType === undefined && item.quality !== 0 ? null : exact(item.qualityType)
    case 'desecration':
      return item.desecration === undefined ? null : exact(item.desecration)
    case 'fractured':
      return String(!!item.fractured || item.affixes.some((a) => a.fractured)) === (goal.value ?? 'true')
    case 'affixCount':
      return span(goal, affixCount(item), affixCount(item))
    case 'encounter':
      return exact(item.encounter)
    case 'allocation':
      return exact(item.allocation)
    case 'identity':
      return exact(item.name ?? base.name)
    case 'enchantment':
      return (item.enchantments ?? []).some(exact)
    case 'socketed':
      return (item.socketed ?? []).some(exact)
    case 'implicit': {
      const template = goal.value
      if (
        item.baseId !== base.id ||
        item.classId !== base.classId ||
        !template ||
        !implicitOptions(base).includes(template)
      )
        return false
      // A meta usa o padrão publicado pela base. A cópia traz os números da peça.
      return (
        !item.implicits?.length ||
        item.implicits.some((line) => line === template || matchesImplicit(line, template))
      )
    }
    case 'mirrored':
    case 'corrupted':
    case 'twiceCorrupted':
      return String(item[goal.id] ?? false) === (goal.value ?? 'true')
    case 'rarity':
      return exact(item.rarity)
    case 'freePrefixes':
    case 'freeSuffixes': {
      const side = goal.id === 'freePrefixes' ? 'prefix' : 'suffix'
      const free = capacity(base, item, side) - sideCount(item, ctx, side)
      const unknown = uncertainSlots(item)
      const other = side === 'prefix' ? 'suffix' : 'prefix'
      const otherFree = capacity(base, item, other) - sideCount(item, ctx, other)
      return span(goal, Math.max(0, free - unknown), free - Math.max(0, unknown - otherFree))
    }
    default:
      return modMatch(item, goal, ctx)
  }
}
export function achieved(item: Item, ctx: Context) {
  if (item.desecration === 'offered') return false
  const counts = new Map<string, number>()
  for (const goal of ctx.request.goals) {
    if (goal.mode === 'optional') continue
    const result = matches(item, goal, ctx)
    if (goal.mode === 'forbidden') {
      if (result !== false) return false
    } else if (goal.group)
      counts.set(goal.group, (counts.get(goal.group) ?? 0) + Number(result === true))
    else if (result !== true) return false
  }
  return [...counts].every(([name, n]) => n >= (ctx.request.groups?.[name] ?? 1))
}
export function contextFor(base: Base, catalog: Catalog, request: PlanRequest): Context {
  return { base, catalog, request, modifiers: indexModifiers(base, catalog) }
}
export function satisfies(item: Item, request: PlanRequest, catalog: Catalog) {
  const base = catalog.bases.find((b) => b.id === item.baseId && b.classId === request.classId)
  if (
    !base ||
    (request.baseId && request.baseId !== base.id) ||
    validateItem(item, catalog).length ||
    request.goals.some((g) => !validGoalFields(g))
  )
    return false
  return achieved(item, contextFor(base, catalog, request))
}
export function checkItem(
  item: Item,
  { base, modifiers, catalog }: Pick<Context, 'base' | 'modifiers'> & { catalog?: Catalog },
): string[] {
  const errors: string[] = []
  if (item.unresolved?.length && (item.rarity === 'magic' || item.rarity === 'rare'))
    errors.push('Classifique ou remova da revisão as linhas desconhecidas antes de calcular as vagas.')
  if (item.baseId !== base.id || item.classId !== base.classId)
    errors.push('A base não pertence a esta classe.')
  if (
    item.quality !== undefined &&
    (!Number.isInteger(item.quality) || item.quality < 0 || item.quality > 50)
  )
    errors.push('Qualidade fora do intervalo permitido.')
  if (
    item.reshapeGold !== undefined &&
    (!['Active Skill Gem', 'Meta Skill Gem', 'Support Skill Gem'].includes(base.classId) ||
      !Number.isSafeInteger(item.reshapeGold) ||
      item.reshapeGold < 1)
  )
    errors.push('Confirme o valor em ouro no serviço Reshape Gems do NPC.')
  if (
    item.identification === 'unidentified' &&
    (item.rarity === 'normal' || !!item.affixes.length || item.desecration || item.unknownAffixes)
  )
    errors.push(
      'Um item não identificado precisa de raridade compatível e não pode exibir afixos ou linhas Desecrated.',
    )
  if (item.qualityType !== undefined) {
    const options = catalystCapabilities(base).find((cap) => cap.id === 'qualityType')?.options
    if (!options?.includes(item.qualityType)) errors.push('Tipo de qualidade incompatível com a classe.')
    if (item.quality === 0) errors.push('Um item sem qualidade não pode ter um tipo de Catalyst ativo.')
  }
  if (item.ilvl !== undefined && (!Number.isInteger(item.ilvl) || item.ilvl < 1 || item.ilvl > 100))
    errors.push('Item Level inválido.')
  if (item.twiceCorrupted && !item.corrupted)
    errors.push('Uma segunda corrupção exige a marca de corrupção.')
  if (
    item.grantedSkillLevel !== undefined &&
    (!['Wand', 'Sceptre', 'Staff'].includes(base.classId) ||
      item.grantedSkillLevel < 1 ||
      item.grantedSkillLevel > 20)
  )
    errors.push('Nível da habilidade concedida incompatível.')
  if (item.encounter && base.classId !== 'Expedition2Logbooks')
    errors.push('Encontro incompatível com esta classe.')
  if (item.allocation && !canInstil(base))
    errors.push('O modelo de alocação desta base não está disponível.')
  if (
    item.gemLevel !== undefined &&
    (!isGem(base) || !Number.isInteger(item.gemLevel) || item.gemLevel < 1 || item.gemLevel > 21)
  )
    errors.push('Nível de gema incompatível com a base.')
  if (item.sockets !== undefined) {
    const value = item.sockets
    const limit = socketLimit(base)
    const max = isGem(base)
      ? limit
      : item.rarity === 'unique' || item.corrupted
        ? Math.max(limit, 6)
        : limit
    if (
      !Number.isInteger(value) ||
      value > max ||
      value < (isGem(base) && !item.corrupted ? 2 : inherentSockets(base))
    )
      errors.push('Quantidade de encaixes fora dos limites da base comum.')
  }
  if ((item.socketed?.length ?? 0) > (item.sockets ?? 0))
    errors.push('Há componentes sem encaixe disponível.')
  if (!Number.isInteger(item.unknownAffixes ?? 0) || (item.unknownAffixes ?? 0) < 0)
    errors.push('Número de afixos não identificados inválido.')
  if (item.rarity === 'unique') {
    if (item.affixes.length)
      errors.push(
        'Afixos de equipamento comum não validam linhas exclusivas de um item único. Confira a identidade e as propriedades suportadas.',
      )
    return errors
  }
  const prefixCap = capacity(base, item, 'prefix'),
    suffixCap = capacity(base, item, 'suffix')
  if (
    (item.rarity === 'magic' && !hasAffixPool(base)) ||
    (item.rarity === 'rare' && !rareCapacity(base))
  )
    errors.push('Raridade não suportada nesta classe.')
  if (affixCount(item) > prefixCap + suffixCap)
    errors.push('A quantidade de afixos supera os espaços desta raridade.')
  const occupied = new Set<string>()
  const sides = { prefix: 0, suffix: 0, other: 0 }
  const reserved = reservedSide(item)
  if (reserved) sides[reserved]++
  const revealed = item.affixes.filter((a) => a.origin === 'desecration')
  if (revealed.length > 1 || (revealed.length > 0 && item.desecration !== 'revealed'))
    errors.push('Confira a linha revelada por Desecration.')
  for (const affix of item.affixes) {
    const mod = modifiers.get(affix.id)
    if (!mod) {
      errors.push('Afixo incompatível ou fora do catálogo: ' + affix.id)
      continue
    }
    if (
      (affix.origin === 'essence' &&
        mod.source !== 'essence' &&
        catalog &&
        !possibleTiers(mod, affix).some((t) => essenceTiers(catalog, base.classId).has(t.id))) ||
      ((affix.origin === 'natural' || affix.origin === 'desecration') && mod.source !== 'natural')
    )
      errors.push('Origem incompatível com ' + mod.name + '.')
    if (groups(mod).some((g) => occupied.has(g)))
      errors.push('Grupo de modificadores repetido: ' + mod.group)
    for (const g of groups(mod)) occupied.add(g)
    sides[mod.side]++
    const possible = possibleTiers(mod, affix)
    if (
      affix.rolls &&
      (!affix.rolls.length ||
        mod.source !== 'natural' ||
        affix.value !== undefined ||
        affix.rolls.some((r) => {
          const t = possible.find((t) => t.id === r.tierId)
          if (!t || (item.ilvl !== undefined && t.level > item.ilvl)) return true
          if (t.min === null || t.max === null) return r.min !== t.min || r.max !== t.max
          return (
            r.min === null ||
            r.max === null ||
            !Number.isFinite(r.min) ||
            !Number.isFinite(r.max) ||
            !validValue(t, r.min) ||
            !validValue(t, r.max) ||
            r.min > r.max
          )
        }))
    )
      errors.push('Intervalo de rolagem incompatível com ' + mod.name + '.')
    if (!possible.length) errors.push('Tier ou valor inválido para ' + mod.name + '.')
    else if (
      item.ilvl !== undefined &&
      possible.every((t) => t.level > item.ilvl!) &&
      mod.source === 'natural'
    ) {
      errors.push('O Item Level informado não permite gerar naturalmente ' + mod.name + '.')
    }
  }
  if (sides.prefix > prefixCap) errors.push('Prefixos acima do limite.')
  if (sides.suffix > suffixCap) errors.push('Sufixos acima do limite.')
  return [...new Set(errors)]
}
export function validateItem(item: Item, catalog: Catalog): string[] {
  const base = catalog.bases.find((b) => b.id === item.baseId)
  return base
    ? checkItem(item, { base, catalog, modifiers: indexModifiers(base, catalog) })
    : ['Base desconhecida.']
}
export function eligibleModifiers(item: Item, catalog: Catalog): Modifier[] {
  const base = catalog.bases.find((b) => b.id === item.baseId)
  if (
    !base ||
    item.recovered ||
    item.identification === 'unidentified' ||
    item.identification === 'inspect' ||
    item.corrupted ||
    item.mirrored ||
    item.sanctified ||
    (item.desecration && item.desecration !== 'none') ||
    item.rarity === 'unique' ||
    item.unknownAffixes ||
    item.ilvl === undefined
  )
    return []
  const ctx = contextFor(base, catalog, {
    classId: item.classId,
    goals: [],
    budget: 0,
    prices: {},
    owned: {},
    objective: 'cost',
  })
  if (checkItem(item, ctx).length) return []
  return [...ctx.modifiers.values()]
    .filter(
      (m) =>
        m.source === 'natural' &&
        m.side !== 'other' &&
        sideCount(item, ctx, m.side) < (item.rarity === 'normal' ? 1 : capacity(base, item, m.side)) &&
        !item.affixes.some((a) => overlaps(m, ctx.modifiers.get(a.id)!)),
    )
    .map((m) => ({ ...m, tiers: m.tiers.filter((t) => t.level <= item.ilvl!) }))
    .filter((m) => m.tiers.length > 0)
}
export function levelFor(ctx: Context): number | null {
  if (!hasAffixPool(ctx.base)) return null
  let level = ctx.base.level ?? 1
  const grouped = new Map<string, number[]>()
  const used: Modifier[] = []
  for (const goal of ctx.request.goals.filter((g) => g.mode === 'required')) {
    const mod = ctx.modifiers.get(goal.id)
    let value = 0
    if (mod) {
      value = Math.min(...mod.tiers.filter((t) => tierMeets(t, goal) !== false).map((t) => t.level))
      if (!goal.group && !used.includes(mod)) {
        if (used.some((other) => overlaps(mod, other))) return Infinity
        used.push(mod)
      }
    } else if (!properties.has(goal.id)) value = Infinity
    if (goal.group) grouped.set(goal.group, [...(grouped.get(goal.group) ?? []), value])
    else level = Math.max(value, level)
  }
  for (const [group, levels] of grouped) {
    const required = ctx.request.groups?.[group] ?? 1
    if (!Number.isInteger(required) || required < 1 || required > levels.length) return Infinity
    level = Math.max(level, levels.sort((a, b) => a - b)[required - 1]!)
  }
  if (
    (['prefix', 'suffix'] as const).some(
      (side) => used.filter((m) => m.side === side).length > (limitFor(ctx.base, side) || 1),
    )
  )
    return Infinity
  return level
}
