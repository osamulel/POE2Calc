/**
 * Auditoria de uma tentativa. Lê os arquivos de entrada diretamente e passa o
 * pedido pelo contrato público. A referência não chama naturalPools, weighted,
 * matches ou o solver. Apenas os preços de teste e, em --synthetic, os pesos
 * faltantes são controlados. Nenhum resultado altera dados ou cobertura.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type {
  Base,
  Catalog,
  Item,
  Modifier,
  PlanRequest,
  Tier,
  WeightSnapshot,
} from '../../packages/domain/index.js'
import { optimize, planSchema } from '../../packages/contracts/index.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { advance } from '../../packages/recipe-generator/index.js'

const source = (name: string) =>
  JSON.parse(readFileSync(new URL('../../data/' + name + '.json', import.meta.url), 'utf8'))
const data: Catalog & { meta: Pick<WeightSnapshot, 'patch' | 'sourceHash' | 'build' | 'league'> } =
  source('current/catalog')
const weights: WeightSnapshot = source('reference/weights')
const actions: { name: string; availability: string; classIds: string[] }[] = source('reference/actions')
const authorized = (name: string) =>
  new Set(
    actions.filter((a) => a.name === name && a.availability === 'available').flatMap((a) => a.classIds),
  )
const normal = authorized('Orb of Transmutation')
const magic = authorized('Orb of Augmentation')
const classes = new Set(
  data.modifiers.filter((m) => m.source === 'natural' && m.side !== 'other').flatMap((m) => m.classIds),
)
export const bases = data.bases.filter((b) => classes.has(b.classId))
export const level = 83
type Line = { mod: Modifier; tier: Tier; weight?: number }
export type Trial = { base: Base; ilvl: number; pool: Line[]; occupied?: Line }

export function checkSnapshot() {
  assert.equal(weights.quality, 'ESTIMATED')
  for (const key of ['patch', 'league', 'build', 'sourceHash'] as const)
    assert.equal(weights[key], data.meta[key], key)
  const active = getCatalog().estimates
  assert.ok(active, 'O processo não ativou a revisão de pesos.')
  assert.deepEqual(active.basePools, weights.basePools)
  for (const [id, pool] of Object.entries(weights.pools))
    assert.deepEqual(active.pools[id]?.weights, pool.weights, id)
}

export function exclusion(b: Base) {
  if (!normal.has(b.classId)) return 'sem autorização de Transmutation'
  if (b.implicits.includes('Can roll Ring Modifiers')) return 'pool especial de Grasping Mail'
  if (b.name === 'Waystone (Tier 16)') return 'Waystone de corrupção'
  return null
}

export function fresh(base: Base, ilvl = level): Trial {
  const profile = weights.pools[weights.basePools[base.id]]
  const pool: Line[] = []
  for (const mod of data.modifiers) {
    if (mod.source !== 'natural' || mod.side === 'other' || !mod.classIds.includes(base.classId))
      continue
    if (mod.baseIds && !mod.baseIds.includes(base.id)) continue
    for (const tier of mod.tiers) {
      if (tier.level > ilvl) continue
      const weight = tier.weight ?? profile?.weights[tier.id]
      if (weight != null) assert.ok(Number.isFinite(weight) && weight > 0, tier.id)
      pool.push({ mod, tier, weight })
    }
  }
  assert.ok(pool.length, base.id)
  assert.equal(new Set(pool.map((l) => l.tier.id)).size, pool.length, base.id)
  return { base, ilvl, pool }
}

export const gaps = (t: Trial) => t.pool.filter((l) => l.weight == null)
const groups = (m: Modifier) => [m.group, ...(m.groups ?? [])]
/** Tenta primeiro o ilvl da comparação, depois os limites anteriores às lacunas. */
export function augmentation(t: Trial): Trial | undefined {
  const { base } = t
  if (!magic.has(base.classId) || !t.pool.some((l) => l.weight != null)) return
  const levels = new Set([t.ilvl, ...gaps(t).map((l) => l.tier.level - 1)])
  for (const ilvl of [...levels].sort((a, b) => b - a)) {
    if (ilvl < (base.level ?? 1)) continue
    const lines = t.pool.filter((l) => l.tier.level <= ilvl)
    for (const side of ['prefix', 'suffix']) {
      const occupied = lines.find((l) => l.mod.side === side)
      if (!occupied) continue
      const taken = new Set(groups(occupied.mod))
      const pool = lines.filter((l) => l.mod.side !== side && !groups(l.mod).some((g) => taken.has(g)))
      if (pool.length > 1 && pool.every((l) => l.weight != null)) return { base, ilvl, pool, occupied }
    }
  }
}

// Dar preferência a uma linha com todos os seus tiers conhecidos. Assim, no
// teste negativo, basta que falte o peso de uma alternativa fora da meta.
export function target(t: Trial) {
  const counts = new Map<string, number>()
  const incomplete = new Set<string>()
  for (const { mod, weight } of t.pool) {
    counts.set(mod.id, 1 + (counts.get(mod.id) ?? 0))
    if (weight == null) incomplete.add(mod.id)
  }
  return [...counts].sort(
    ([a, x], [b, y]) => Number(incomplete.has(a)) - Number(incomplete.has(b)) || y - x,
  )[0]![0]
}
export function request(t: Trial, id = target(t)): PlanRequest {
  const { base, occupied, ilvl } = t
  const item: Item = {
    classId: base.classId,
    baseId: base.id,
    ilvl,
    rarity: occupied ? 'magic' : 'normal',
    affixes: occupied ? [{ id: occupied.mod.id, tierId: occupied.tier.id }] : [],
  }
  return {
    classId: base.classId,
    baseId: base.id,
    baseLevel: ilvl,
    item,
    goals: [{ id, mode: 'required' }],
    objective: 'chance',
    budget: 1,
    prices: { [occupied ? 'orb-of-augmentation' : 'orb-of-transmutation']: 1 },
    owned: {},
  }
}

/** Exclusivamente para o teste SINTÉTICO da entrada MANUAL. */
export function synthetic(t: Trial) {
  return Object.fromEntries(gaps(t).map(({ tier }, i) => [tier.id, 1 + (i % 23)]))
}

function close(actual: number, expected: number, what: string) {
  assert.ok(
    Math.abs(actual - expected) <= 1e-12 * Math.max(1, Math.abs(expected)),
    what + ' ' + actual + ' ≠ ' + expected,
  )
}

export function verify(t: Trial, q = request(t)) {
  const { base, occupied, ilvl, pool } = t
  const missing = gaps(t).filter((l) => q.weightOverrides?.[l.tier.id] === undefined)
  const name = occupied ? 'Orb of Augmentation' : 'Orb of Transmutation'
  const actionId = occupied ? 'roll-orb-of-augmentation' : 'roll-orb-of-transmutation'
  const result = optimize(planSchema.parse(q))
  const label = base.id + ' ' + name + ' ilvl ' + ilvl
  assert.deepEqual(result.errors, [], label)
  const recipe = result.recipes.find((r) => r.priced && !r.guided)
  if (missing.length) {
    assert.equal(recipe, undefined, label)
    for (const route of result.recipes.filter((r) => r.guided)) {
      assert.equal(route.metrics, null, label)
      assert.equal(route.firstAttempt, undefined, label)
      assert.equal(route.steps.at(-1)?.outcomes[0]?.decision, 'stop', label)
    }
    assert.ok(
      result.audit.some(
        (a) =>
          a.family === 'Rolagem natural' &&
          a.status === 'missing-data' &&
          a.action === name &&
          a.reason.includes(' ' + missing.length + ' de ' + pool.length + ' '),
      ),
      label + ' sem contagem de lacunas',
    )
    // Um método alternativo pode ter prévia. O sorteio incompleto continua excluído.
    assert.ok(
      result.recipes.every(
        (r) =>
          !r.steps.some(
            (s) =>
              s.actionId === actionId &&
              s.before?.rarity === q.item?.rarity &&
              s.before?.ilvl === ilvl &&
              s.before.affixes.length === q.item?.affixes.length,
          ),
      ),
      label,
    )
    return null
  }
  assert.ok(recipe?.metrics, label + ' sem plano precificado. ' + result.warnings.join(' '))
  const step = recipe.steps[0]
  assert.equal(step.actionId, actionId, label)
  const roll = step.roll
  assert.ok(roll, label)
  assert.equal(roll.eligible, pool.length, label)
  const overrides = pool.filter((l) => q.weightOverrides?.[l.tier.id] !== undefined).length
  assert.equal(roll.overrides, overrides, label)
  assert.equal(roll.status, overrides ? 'MANUAL' : 'ESTIMATED', label)
  if (!overrides) {
    assert.equal(roll.pool, weights.basePools[base.id], label)
    assert.equal(roll.collectedAt, weights.collectedAt, label)
    assert.ok(step.source.includes(weights.pools[weights.basePools[base.id]].url), label)
  }
  const goal = q.goals[0].id
  const accepted = pool.filter((l) => l.mod.id === goal)
  const weight = (l: Line) => q.weightOverrides?.[l.tier.id] ?? l.weight!
  const total = pool.reduce((s, l) => s + weight(l), 0)
  const hit = accepted.reduce((s, l) => s + weight(l), 0)
  const p = hit / total
  assert.ok(p > 0 && p < 1, label)
  close(roll.totalWeight, total, label)
  close(roll.acceptedWeight, hit, label)
  assert.deepEqual(
    roll.accepted.map((a) => a.tierId).sort(),
    accepted.map((l) => l.tier.id).sort(),
    label,
  )
  for (const a of roll.accepted) {
    assert.equal(a.fraction, 1, label)
    assert.equal(a.weight, weight(accepted.find((l) => l.tier.id === a.tierId)!), label)
  }
  close(recipe.metrics.probability, p, label)
  close(recipe.metrics.expectedCost, 1, label)
  assert.deepEqual(
    recipe.shopping.map((r) => [r.name, r.initial, r.additional]),
    [[name, 1, 1]],
    label,
  )
  assert.equal(step.outcomes.length, 2, label)
  for (const success of [true, false]) {
    const branch = step.outcomes.find((o) => o.complete === success)
    assert.ok(branch, label)
    close(branch.p, success ? p : 1 - p, label)
    const end = advance(recipe, step.id, branch.id)
    assert.equal(end.decision, success ? 'success' : 'stop', label)
    assert.equal(end.remaining, 0, label)
    assert.equal(end.nextStepId, null, label)
    if (success) {
      assert.ok(end.item, label)
      assert.equal(end.item.baseId, base.id, label)
      assert.equal(end.item.ilvl, ilvl, label)
      assert.equal(end.item.rarity, 'magic', label)
      assert.deepEqual(
        end.item.affixes.map((a) => a.id).sort(),
        [...(occupied ? [occupied.mod.id] : []), goal].sort(),
        label,
      )
    }
  }
  return {
    id: goal,
    ilvl,
    existingTier: occupied?.tier.id ?? null,
    status: roll.status,
    eligible: pool.length,
    accepted: accepted.length,
    total,
    hit,
    p,
  }
}

export function checkExcluded(t: Trial, manual = false) {
  const q = request(t)
  if (manual) q.weightOverrides = synthetic(t)
  const result = optimize(planSchema.parse(q))
  assert.ok(
    result.recipes.every((r) => r.steps.every((s) => !s.roll)),
    t.base.id,
  )
  assert.ok(
    result.audit.every((a) => a.family !== 'Rolagem natural' || a.status !== 'evaluated'),
    t.base.id,
  )
}

export function audit(base: Base, syntheticTest = false) {
  const t = fresh(base)
  const blocked = exclusion(base)
  const row = {
    classId: base.classId,
    baseId: base.id,
    base: base.name,
    blocked,
    profile: weights.basePools[base.id] ?? null,
    target: target(t),
    catalogTiers: t.pool.length,
    missing: gaps(t).length,
  }
  if (blocked) {
    checkExcluded(t)
    if (syntheticTest) checkExcluded(t, true)
    return { ...row, transmutation: null, augmentation: null, synthetic: false }
  }
  const transmutation = verify(t)
  const alternate = transmutation ? undefined : augmentation(t)
  const augmented = alternate ? verify(alternate) : null
  const manual = syntheticTest && !transmutation
  if (manual) assert.ok(verify(t, { ...request(t), weightOverrides: synthetic(t) }), base.id)
  return { ...row, transmutation, augmentation: augmented, synthetic: manual }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  checkSnapshot()
  const rows = bases.map((b) => audit(b, process.argv.includes('--synthetic')))
  if (process.argv.includes('--jsonl')) {
    for (const row of rows) console.log(JSON.stringify(row))
  } else {
    const summary = (list: typeof rows) => ({
      bases: list.length,
      blocked: list.filter((r) => r.blocked).length,
      transmutation: list.filter((r) => r.transmutation).length,
      augmentation83: list.filter((r) => r.augmentation?.ilvl === level).length,
      augmentationLower: list.filter((r) => r.augmentation && r.augmentation.ilvl < level).length,
      pending: list.filter((r) => !r.blocked && !r.transmutation && !r.augmentation).length,
      synthetic: list.filter((r) => r.synthetic).length,
    })
    console.table(
      Object.fromEntries(
        [...classes].sort().map((c) => [c, summary(rows.filter((r) => r.classId === c))]),
      ),
    )
    console.log(weights.patch, weights.collectedAt, summary(rows))
  }
}
