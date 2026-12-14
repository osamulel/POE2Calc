import type { Base, Goal, Item, Modifier } from '../domain/index.js'
import type { Context } from './types.js'
export const physicalSource =
  'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Classes/Item.lua#L2700'
export function physicalGoal(goal: Goal) {
  return goal.id === 'physicalMinimum' || goal.id === 'physicalMaximum'
}
export function physicalBase(base: Base) {
  return (
    !!base.properties &&
    typeof base.properties.physical_damage_min === 'number' &&
    typeof base.properties.physical_damage_max === 'number' &&
    !base.implicits.some((name) => /physical damage/i.test(name))
  )
}
export function physicalMod(m: Modifier) {
  return m.tiers.some((t) =>
    t.stats?.some((s) =>
      [
        'local_minimum_added_physical_damage',
        'local_maximum_added_physical_damage',
        'local_physical_damage_+%',
      ].includes(s.id),
    ),
  )
}
/** Envelope conservador. A wiki trunca, o PoB arredonda. Cada stat local é aplicado uma única vez. */
export function physicalBounds(item: Item, ctx: Context, property: string): [number, number] | null {
  if (
    !physicalBase(ctx.base) ||
    item.rarity === 'unique' ||
    item.quality === undefined ||
    item.qualityType ||
    item.unknownAffixes ||
    item.socketed?.length ||
    item.enchantments?.length ||
    item.unresolved?.length ||
    item.corrupted ||
    item.implicits?.some((i) => /physical damage/i.test(i))
  )
    return null
  const minimum = property === 'physicalMinimum'
  const stat = minimum ? 'local_minimum_added_physical_damage' : 'local_maximum_added_physical_damage'
  const total = Number(ctx.base.properties![minimum ? 'physical_damage_min' : 'physical_damage_max'])
  let lower = total,
    upper = total,
    incMin = 100,
    incMax = 100
  for (const affix of item.affixes) {
    const mod = ctx.modifiers.get(affix.id)
    if (!mod) return null
    if (!physicalMod(mod)) continue
    const options = mod.tiers.filter(
      (t) =>
        (!affix.tierId || affix.tierId === t.id) &&
        (affix.tier === undefined || affix.tier === t.tier) &&
        (affix.value === undefined ||
          t.min === null ||
          t.max === null ||
          (affix.value >= t.min && affix.value <= t.max)),
    )
    if (!options.length) return null
    for (const id of [stat, 'local_physical_damage_+%']) {
      const bounds = options.map((t) => {
        const s = t.stats?.find((v) => v.id === id)
        const actual = s && t.stats?.length === 1 && affix.value !== undefined ? affix.value : undefined
        return [actual ?? s?.min ?? 0, actual ?? s?.max ?? 0]
      })
      const lo = Math.min(...bounds.map((p) => p[0]!)),
        hi = Math.max(...bounds.map((p) => p[1]!))
      if (id === stat) {
        lower += lo
        upper += hi
      } else {
        incMin += lo
        incMax += hi
      }
    }
  }
  const quality = 100 + item.quality
  return [Math.floor((lower * incMin * quality) / 10000), Math.round((upper * incMax * quality) / 10000)]
}
