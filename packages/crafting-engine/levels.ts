import type { Item } from '../domain/index.js'
import { capacity } from './capabilities.js'
import { orbVariants } from './evidence.js'
import { naturalActions } from './natural.js'
import { achieved, matches } from './targets.js'
import type { Context, LevelPoint, Transition } from './types.js'

/** Analisa os pontos de mudança do conjunto, mantendo a mesma peça de entrada.
 * Só compete na busca um nível adicional no qual a ação pode concluir o alvo.
 * O preço de uma oferta real nunca é transferido a uma oferta hipotética.
 */
export function levelSearch() {
  const cache = new Map<string, LevelPoint[]>()
  function scan(item: Item, ctx: Context) {
    const { catalog, base, modifiers, request } = ctx
    const rare = { ...item, rarity: 'rare' as const }
    const key = JSON.stringify([
      catalog.estimates?.basePools[base.id] ?? base.id,
      item.rarity,
      item.affixes,
      item.ilvl,
      capacity(base, rare, 'prefix'),
      capacity(base, rare, 'suffix'),
      [...modifiers.keys()],
    ])
    const cached = cache.get(key)
    if (cached) return cached
    const points: LevelPoint[] = []
    const levels = new Set([item.ilvl!])
    for (const mod of modifiers.values())
      if (mod.source === 'natural')
        for (const t of mod.tiers) if (t.level > item.ilvl!) levels.add(t.level)
    const currencies =
      item.rarity === 'normal' ? ['Orb of Transmutation'] : ['Orb of Augmentation', 'Regal Orb']
    for (const currency of currencies)
      for (const v of orbVariants(currency, base.classId))
        if (v.threshold > item.ilvl!) levels.add(v.threshold)
    const scoring = request.recoverRegal ? { ...ctx, request: { ...request, recoverRegal: false } } : ctx
    for (const ilvl of [...levels].sort((a, b) => a - b)) {
      for (const action of naturalActions({ ...item, ilvl }, scoring, () => {})) {
        const chance = action.outcomes.reduce(
          (sum, o) => sum + (o.item && achieved(o.item, ctx) ? o.p : 0),
          0,
        )
        if (chance > 0) points.push({ ilvl, name: action.name, chance, eligible: action.roll!.eligible })
      }
    }
    cache.set(key, points)
    return points
  }

  return (ctx: Context, start: Transition): Transition[] => {
    const { request } = ctx
    const item = start.outcomes[0]?.item
    if (
      !item?.ilvl ||
      request.naturalRolls === false ||
      request.baseLevel !== undefined ||
      request.item ||
      !start.id.startsWith('buy-') ||
      start.id.startsWith('buy-offer-') ||
      !['normal', 'magic'].includes(item.rarity) ||
      item.corrupted ||
      (!ctx.catalog.estimates?.basePools[ctx.base.id] && !request.weightOverrides)
    )
      return [start]
    const pending = request.goals.filter((g) => g.mode === 'required' && matches(item, g, ctx) !== true)
    if (
      pending.length !== 1 ||
      pending[0]!.group ||
      ctx.modifiers.get(pending[0]!.id)?.source !== 'natural'
    )
      return [start]
    const points = scan(item, ctx)
    if (!points.length) return [start]
    const best = new Map<string, LevelPoint>()
    for (const p of points) if ((best.get(p.name)?.chance ?? 0) + 1e-14 < p.chance) best.set(p.name, p)
    const candidates = new Set([item.ilvl, ...[...best.values()].map((p) => p.ilvl)])
    const levels = points.filter((p) => candidates.has(p.ilvl) || p.ilvl === points.at(-1)?.ilvl)
    const result: Transition[] = [{ ...start, levels }]
    for (const ilvl of candidates) {
      if (ilvl === item.ilvl) continue
      const suffix = '-ilvl-' + ilvl
      const levelId = (s: string) => s.replace(/-ilvl-\d+$/, '') + suffix
      const replace = (s: string) =>
        s
          .replace('Item Level ' + item.ilvl, 'Item Level ' + ilvl)
          .replace('iLvl ' + item.ilvl, 'iLvl ' + ilvl)
      result.push({
        ...start,
        levels,
        id: levelId(start.id),
        name: start.name + ' · iLvl ' + ilvl,
        ingredients: start.ingredients.map((i) => ({
          ...i,
          id: levelId(i.id!),
          name: replace(i.name),
        })),
        instructions: start.instructions.map(replace),
        requires: start.requires?.map(replace),
        outcomes: [{ item: { ...item, ilvl }, p: 1, label: replace(start.outcomes[0]!.label) }],
      })
    }
    return result
  }
}
