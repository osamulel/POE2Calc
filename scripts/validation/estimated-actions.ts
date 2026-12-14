/**
 * Test one addition on an existing item through the public planner and tutorial.
 * Only prices are controlled (1 ex per resource). Never supply manual weights.
 */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { optimize, planSchema } from '../../packages/contracts/index.js'
import { resourceId, satisfies } from '../../packages/crafting-engine/index.js'
import { compatible, limitFor } from '../../packages/crafting-engine/capabilities.js'
import { naturalPools } from '../../packages/crafting-engine/natural-pool.js'
import { contextFor, overlaps } from '../../packages/crafting-engine/targets.js'
import type { Base, Item, Modifier, PlanRequest, Tier } from '../../packages/domain/index.js'
import { getCatalog, catalogVersion } from '../../packages/game-data/index.js'
import { advance } from '../../packages/recipe-generator/index.js'

const path = (name: string) => new URL('../../data/' + name + '.json', import.meta.url)
const sha = (name: string) =>
  createHash('sha256')
    .update(readFileSync(path(name)))
    .digest('hex')
const catalog = getCatalog()
assert.ok(catalog.estimates?.quality === 'ESTIMATED')
const estimates = catalog.estimates
type Action = {
  id: string
  name: string
  classIds: string[]
  minimumModifierLevel?: number | null
  availability: string
}
const inventory: Action[] = JSON.parse(readFileSync(path('reference/actions'), 'utf8'))
const lookup = (name: string) => {
  const choices = inventory.filter((a) => a.name === name && a.availability === 'available')
  assert.equal(choices.length, 1, name)
  return choices[0]!
}
const starts = {
  'Orb of Transmutation': 'normal',
  'Orb of Augmentation': 'magic',
  'Regal Orb': 'magic',
  'Exalted Orb': 'rare',
} as const
type Basic = keyof typeof starts
type Variant = { basic: Basic; action: Action; omen?: Action; side?: 'prefix' | 'suffix' }
type Line = { mod: Modifier; tier: Tier }
const variants: Variant[] = []
for (const basic of Object.keys(starts) as Basic[]) {
  for (const prefix of ['', 'Greater ', 'Perfect ']) {
    const action = lookup(prefix + basic)
    variants.push({ basic, action })
    if (basic === 'Exalted Orb')
      for (const [side, word] of [
        ['prefix', 'Sinistral'],
        ['suffix', 'Dextral'],
      ] as const)
        variants.push({ basic, action, side, omen: lookup('Omen of ' + word + ' Exaltation') })
  }
}

// Equivalent bases have the same natural tier set and capacity. Use the lowest
// drop level per set so that low-level windows remain reachable.
const examples = new Map<string, Base>()
for (const base of catalog.bases) {
  const pool = estimates.basePools[base.id]
  if (
    !pool ||
    base.implicits.includes('Can roll Ring Modifiers') ||
    base.tags.includes('map_key_highest')
  )
    continue
  const key = [base.classId, pool, limitFor(base, 'prefix'), limitFor(base, 'suffix')].join('/')
  const last = examples.get(key)
  if (!last || (base.level ?? 1) < (last.level ?? 1)) examples.set(key, base)
}

function prepare(v: Variant, base: Base, ilvl: number, lines: Line[], target: 'prefix' | 'suffix') {
  const item: Item = {
    classId: base.classId,
    baseId: base.id,
    ilvl,
    rarity: starts[v.basic],
    affixes: [],
  }
  const weights = estimates.pools[estimates.basePools[base.id]].weights
  const selected: Line[] = []
  const occupied = (line: Line) => selected.some((l) => overlaps(l.mod, line.mod))
  for (const side of ['prefix', 'suffix'] as const) {
    const options = lines.filter((l) => l.mod.side === side)
    const take = (line: Line) => {
      if (!occupied(line)) selected.push(line)
    }
    if (v.basic === 'Orb of Augmentation' && side !== target) {
      if (!options.length) return
      take(options[0])
      continue
    }
    if (!v.side || side === v.side) {
      for (const line of options) {
        if ((line.tier.weight ?? weights[line.tier.id]) != null || occupied(line)) continue
        if (item.rarity === 'normal' || v.basic === 'Orb of Augmentation') return
        const max = item.rarity === 'magic' ? 1 : limitFor(base, side) - Number(side === target)
        if (selected.filter((l) => l.mod.side === side).length >= max) {
          // A base can have just one rare suffix slot. A magic item already
          // filling that slot keeps it blocked after Regal (Penumbra Amulet).
          if (side !== target && max === limitFor(base, side)) break
          return
        }
        take(line)
      }
    }
  }
  const minimum = item.rarity === 'rare' ? 3 : item.rarity === 'magic' ? 1 : 0
  const fillers = v.omen
    ? [...lines].sort((a, b) => Number(a.mod.side === target) - Number(b.mod.side === target))
    : lines
  for (const line of fillers) {
    if (selected.length >= minimum) break
    const side = line.mod.side
    if (side === 'other' || occupied(line)) continue
    const cap = item.rarity === 'magic' ? 1 : limitFor(base, side) - Number(side === target || !!v.omen)
    if (selected.filter((l) => l.mod.side === side).length < cap) selected.push(line)
  }
  if (selected.length < minimum) return
  item.affixes = selected.map((l) => ({ id: l.mod.id, tierId: l.tier.id }))
  return item
}

function find(v: Variant, bases: Base[]) {
  const names = [...(v.omen ? [v.omen.name] : []), v.action.name]
  const prices = Object.fromEntries(names.map((n) => [resourceId(n), 1]))
  const threshold = v.action.minimumModifierLevel ?? 0
  for (const base of bases) {
    const weights = estimates.pools[estimates.basePools[base.id]].weights
    const mods = catalog.modifiers.filter(
      (m) => m.source === 'natural' && compatible(m, base) && m.side !== 'other',
    )
    const min = Math.max(base.level ?? 1, threshold, 1)
    const levels = new Set([83, ...mods.flatMap((m) => m.tiers.map((t) => t.level - 1))])
    for (const ilvl of [...levels].filter((n) => n >= min && n <= 83).sort((a, b) => b - a)) {
      const lines: Line[] = mods.flatMap((mod) => {
        const legal = mod.tiers.filter((t) => t.level <= ilvl).sort((a, b) => b.level - a.level)
        return legal.filter((t, i) => i === 0 || t.level >= threshold).map((tier) => ({ mod, tier }))
      })
      for (const target of ['prefix', 'suffix'] as const) {
        if (v.side && v.side !== target) continue
        const item = prepare(v, base, ilvl, lines, target)
        if (!item) continue
        const q: PlanRequest = {
          classId: base.classId,
          baseId: base.id,
          baseLevel: ilvl,
          item,
          goals: [],
          prices,
          owned: {},
          objective: 'chance',
          budget: names.length,
        }
        const roll = naturalPools(item, contextFor(base, catalog, q)).find(
          (r) => r.name === v.action.name && r.omen === v.omen?.name,
        )
        if (!roll || roll.candidates.some((l) => !(weights[l.tier.id] > 1))) continue
        const goal = roll.candidates.find((l) => l.mod.side === target)?.mod
        if (!goal) continue
        q.goals = [{ id: goal.id, mode: 'required' }]
        // With a single remaining tier, test the upper endpoint of an integer
        // interval. Both branches remain observable even when the group is certain.
        let fraction = 1
        if (roll.candidates.every((l) => l.mod.id === goal.id)) {
          if (roll.candidates.length !== 1) continue
          const { min, max, stats } = roll.candidates[0].tier
          if (
            min == null ||
            max == null ||
            min >= max ||
            stats?.length !== 1 ||
            stats[0].min !== min ||
            stats[0].max !== max ||
            !Number.isSafeInteger(max - min)
          )
            continue
          q.goals[0].min = max
          fraction = 1 / (max - min + 1)
        }
        return { q: planSchema.parse(q), base, item, names, goal, roll, weights, fraction }
      }
    }
  }
}

function verify(v: Variant, caseData: NonNullable<ReturnType<typeof find>>) {
  const { q, base, item, names, goal, roll, weights, fraction } = caseData
  const full = names.join(' + ')
  const label = base.classId + ' ' + full + ' ' + base.name + ' iLvl ' + item.ilvl
  const result = optimize(q)
  assert.deepEqual(result.errors, [], label)
  const recipe = result.recipes.find(
    (r) => r.priced && r.steps[0]?.actionId === 'roll-' + resourceId(full),
  )
  assert.ok(recipe?.metrics, label + ' sem receita ' + result.recipes.map((r) => r.steps[0]?.name))
  const step = recipe.steps[0]
  assert.ok(step.instructions.length && step.source && step.warnings.length, label)
  const pool = estimates.basePools[base.id]
  assert.ok(step.source.includes(estimates.pools[pool].url), label)
  const trace = step.roll
  assert.ok(trace?.status === 'ESTIMATED' && trace.overrides === 0 && trace.pool === pool, label)
  assert.equal(trace.threshold, v.action.minimumModifierLevel ?? 0, label)
  assert.equal(trace.side, v.side, label)
  assert.equal(trace.eligible, roll.candidates.length, label)
  const sum = (list: Line[]) => list.reduce((s, l) => s + weights[l.tier.id], 0)
  const hits = roll.candidates.filter((l) => l.mod.id === goal.id)
  const total = sum(roll.candidates),
    hit = sum(hits) * fraction
  assert.equal(trace.totalWeight, total, label)
  assert.equal(trace.acceptedWeight, hit, label)
  assert.deepEqual(trace.accepted.map((a) => a.tierId).sort(), hits.map((h) => h.tier.id).sort(), label)
  assert.ok(Math.abs(recipe.metrics.probability - hit / total) < 1e-12, label)
  assert.ok(Math.abs(recipe.metrics.expectedCost - names.length) < 1e-12, label)
  assert.deepEqual(
    recipe.shopping.map((r) => [r.name, r.initial, r.additional]).sort(),
    names.map((n) => [n, 1, 1]).sort(),
    label,
  )
  assert.equal(step.outcomes.length, 2, label)
  for (const success of [true, false]) {
    const outcome = step.outcomes.find((o) => o.complete === success)
    assert.ok(outcome, label)
    assert.ok(Math.abs(outcome.p - (success ? hit : total - hit) / total) < 1e-12, label)
    const end = advance(recipe, step.id, outcome.id)
    assert.equal(end.decision, success ? 'success' : 'stop', label)
    assert.equal(end.remaining, 0, label)
    assert.equal(end.nextStepId, null, label)
    if (success) {
      assert.ok(end.item && satisfies(end.item, q, catalog), label)
      assert.equal(end.item.rarity, roll.rarity, label)
      assert.deepEqual(
        end.item.affixes.map((a) => a.id).sort(),
        [...item.affixes.map((a) => a.id), goal.id].sort(),
        label,
      )
    }
  }
  return {
    status: 'ESTIMATED',
    baseId: base.id,
    pool,
    ilvl: item.ilvl,
    rarity: item.rarity,
    existing: item.affixes.map((a) => a.tierId),
    goal: goal.id,
    ...(q.goals[0].min !== undefined ? { goalMin: q.goals[0].min } : {}),
    step: step.actionId,
    threshold: trace.threshold,
    eligible: trace.eligible,
    totalWeight: total,
    acceptedWeight: hit,
  }
}

const cases = []
for (const v of variants) {
  for (const classId of v.action.classIds) {
    if (v.omen && !v.omen.classIds.includes(classId)) continue
    const bases = [...examples.values()].filter((b) => b.classId === classId)
    const scenario = find(v, bases)
    const result = scenario
      ? verify(v, scenario)
      : { status: bases.length ? 'NO_COMPLETE_DRAW' : 'NO_ESTIMATES' }
    cases.push({ actionId: v.action.id, omenId: v.omen?.id ?? null, classId, ...result })
  }
}
const report = {
  meta: catalogVersion,
  catalogSha256: sha('current/catalog'),
  weightsSha256: sha('reference/weights'),
  actionsSha256: sha('reference/actions'),
  pricePerUnit: 1,
  test: 'scripts/validation/estimated-actions.ts',
  cases,
}
const dest = path('normalized/estimated-actions')
if (process.argv.includes('--write')) {
  writeFileSync(dest, JSON.stringify(report, null, 2) + '\n')
} else {
  assert.deepEqual(report, JSON.parse(readFileSync(dest, 'utf8')))
}
const passed = cases.filter((c) => c.status === 'ESTIMATED')
console.log(
  passed.length,
  'casos estimados de',
  cases.length,
  'em',
  new Set(passed.map((c) => c.classId)).size,
  'classes',
)
