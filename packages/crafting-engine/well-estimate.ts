import actions from '../../data/reference/actions.json' with { type: 'json' }
import { resourceId, type Affix, type Item } from '../domain/index.js'
import { desecrate, wellErrors } from './desecration.js'
import { achieved, checkItem, matches } from './targets.js'
import type { Context } from './types.js'

/** An id belongs to a single use of a material, including across page reloads. */
export type WellObservation = {
  id: string
  patch: string
  actionId: string
  firstReveal: boolean
  item: Item
}

export type WellEstimate = {
  status: 'estimated' | 'insufficient'
  attempts: number
  hits: number
  probability: number | null
  lower: number | null
  upper: number | null
  excluded: number
}

// Display policy only. Precision is conveyed by the interval, not by crossing this threshold.
export const minimumWellAttempts = 30

function summarize(hits: number, attempts: number, total: number): WellEstimate {
  const excluded = total - attempts
  if (!attempts)
    return {
      status: 'insufficient',
      attempts,
      hits,
      probability: null,
      lower: null,
      upper: null,
      excluded,
    }
  // Two-sided 95% Wilson score interval, without continuity correction.
  const z = 1.959963984540054
  const p = hits / attempts
  const denominator = attempts + z * z
  const center = (hits + (z * z) / 2) / denominator
  const radius = (z * Math.sqrt(attempts * p * (1 - p) + (z * z) / 4)) / denominator
  const enough = attempts >= minimumWellAttempts
  return {
    status: enough ? 'estimated' : 'insufficient',
    attempts,
    hits,
    probability: enough ? p : null,
    lower: hits === 0 ? 0 : Math.max(0, center - radius),
    upper: hits === attempts ? 1 : Math.min(1, center + radius),
    excluded,
  }
}

const materials = actions.filter(
  (r) =>
    r.availability === 'available' &&
    r.family === 'desecration' &&
    /^(Gnawed|Preserved|Ancient) /.test(r.name),
)
const omens = actions.filter(
  (r) => r.availability === 'available' && r.family === 'omens' && r.name.endsWith(' Necromancy'),
)

function directedAction(item: Item, actionId: string, patch: string) {
  const { classId, ilvl, desecrationSide: side } = item
  if (!ilvl || !side || !item.affixes.length) return false
  const omen = omens.find(
    (o) =>
      o.patch === patch &&
      o.classIds.includes(classId) &&
      o.trigger?.includes('only ' + side + ' modifiers'),
  )
  return (
    !!omen &&
    materials.some(
      (m) =>
        m.patch === patch &&
        m.classIds.includes(classId) &&
        actionId === resourceId(m.name) + '-' + resourceId(omen.name) &&
        (m.minimumModifierLevel ?? undefined) === item.desecrationMinLevel &&
        (m.maximumItemLevel == null || ilvl <= m.maximumItemLevel),
    )
  )
}

function affixKey(a: Affix) {
  return JSON.stringify([
    a.id,
    a.origin ?? 'unknown',
    !!a.fractured,
    a.tierId,
    a.tier,
    a.value,
    a.values,
    a.rolls?.map((r) => JSON.stringify([r.tierId, r.min, r.max])).sort(),
  ])
}

// Never pool a different item level, range of rolls, origin, occupied group or directed side.
// Display text, ordering, fees and the pending offer are not determinants of the pre-reveal state.
function stateKey(item: Item) {
  return JSON.stringify([
    item.classId,
    item.baseId,
    item.name,
    item.rarity,
    item.ilvl,
    item.identification,
    item.desecrationSide,
    item.desecrationMinLevel,
    item.affixes.map(affixKey).sort(),
    item.quality,
    item.qualityType,
    item.sockets,
    item.gemLevel,
    item.grantedSkillLevel,
    item.socketed,
    item.enchantments,
    item.implicits,
    item.allocation,
    item.encounter,
  ])
}

/** Undefined is an unusable observation, never an implicit failure. */
function score(item: Item, ctx: Context): boolean | undefined {
  if (item.desecration !== 'offered' || checkItem(item, ctx).length) return
  const moves = desecrate(item, ctx, () => {})
  if (moves.length !== 3) return
  let uncertain = false
  for (const move of moves) {
    const result = move.outcomes[0]!.item!
    if (achieved(result, ctx)) return true
    if (ctx.request.goals.some((g) => g.mode !== 'optional' && matches(result, g, ctx) === null))
      uncertain = true
  }
  return uncertain ? undefined : false
}

/** Empirical chance that at least one choice completes the current request, before paying any fee.
 * Each observed first reveal contributes one Bernoulli trial, regardless of how many choices work.
 * The result is conditional on recordable offers. It cannot predict a renewal or budgeted retries.
 */
export function estimateWell(
  ctx: Context,
  hidden: Item,
  actionId: string,
  patch: string,
  observations: readonly WellObservation[],
): WellEstimate {
  if (
    !observations.length ||
    hidden.desecration !== 'hidden' ||
    !directedAction(hidden, actionId, patch) ||
    checkItem(hidden, ctx).length ||
    wellErrors(hidden, ctx).length ||
    hidden.corrupted ||
    hidden.mirrored ||
    hidden.sanctified ||
    hidden.twiceCorrupted ||
    hidden.fractured ||
    hidden.unresolved?.length ||
    hidden.reshaped ||
    hidden.recovered ||
    ctx.request.classId !== hidden.classId ||
    (ctx.request.baseId && ctx.request.baseId !== hidden.baseId)
  )
    return summarize(0, 0, observations.length)

  const key = stateKey(hidden)
  const records = new Map<string, { signature: string; hit: boolean } | null>()
  for (const observation of observations) {
    const id = observation.id.trim()
    if (!id) continue
    const item = observation.item
    if (
      observation.patch !== patch ||
      observation.actionId !== actionId ||
      observation.firstReveal !== true ||
      item.desecration !== 'offered' ||
      stateKey(item) !== key
    ) {
      records.set(id, null)
      continue
    }
    const prior = records.get(id)
    if (prior === null) continue
    const hit = score(item, ctx)
    const signature = JSON.stringify(item.wellOptions?.map(affixKey).sort())
    // Replaying the same record is harmless. Conflicting copies invalidate the entire id.
    records.set(
      id,
      hit === undefined || (prior && prior.signature !== signature) ? null : { signature, hit },
    )
  }
  let attempts = 0,
    hits = 0
  for (const trial of records.values())
    if (trial) {
      attempts++
      if (trial.hit) hits++
    }
  return summarize(hits, attempts, observations.length)
}
