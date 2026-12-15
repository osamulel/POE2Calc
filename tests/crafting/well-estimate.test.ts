import { it, expect } from 'vitest'
import { catalogVersion, getCatalog } from '../../packages/game-data/index.js'
import { contextFor } from '../../packages/crafting-engine/targets.js'
import { estimateWell, type WellObservation } from '../../packages/crafting-engine/well-estimate.js'
import type { Item, Goal } from '../../packages/domain/index.js'

// Synthetic offers for verification only. No sample data shipped to the planner.
const catalog = getCatalog()
const { patch } = catalogVersion
const base = catalog.bases.find((b) => b.name === 'Rattling Sceptre')!
const actionId = 'preserved-jawbone-omen-of-sinistral-necromancy'
function line(name: string, tier: number, value?: number) {
  const m = catalog.modifiers.find((m) => m.classIds.includes(base.classId) && m.name === name)!
  const t = m.tiers.find((t) => t.tier === tier)!
  return { id: m.id, tierId: t.id, tier, value: value ?? t.min ?? undefined }
}
const skill = line('+# to Level of all Minion Skills', 2)
const damage = line('Allies in your Presence deal #% increased Damage', 3)
const pure = line('#% increased Spirit', 5, 40)
const hybrid = line('#% increased Spirit · +# to maximum Mana', 2)
const mana = line('+# to maximum Mana', 6)
const hidden: Item = {
  classId: base.classId,
  baseId: base.id,
  rarity: 'rare',
  ilvl: 60,
  desecration: 'hidden',
  unknownAffixes: 1,
  desecrationSide: 'prefix',
  affixes: [skill, damage],
}
const goals: Goal[] = [
  { id: skill.id, mode: 'required', min: 3 },
  { id: damage.id, mode: 'required', min: 75 },
  { id: pure.id, mode: 'required', min: 40 },
]
const ctx = contextFor(base, catalog, {
  classId: base.classId,
  budget: 5,
  owned: {},
  prices: {},
  objective: 'chance',
  goals,
})
function observation(id: string, hit = true, override: Partial<Item> = {}): WellObservation {
  return {
    id,
    patch,
    actionId,
    firstReveal: true,
    item: {
      ...hidden,
      unknownAffixes: undefined,
      desecration: 'offered',
      wellFee: 10,
      wellOptions: [hybrid, { ...pure, value: hit ? 40 : 39 }, mana],
      ...override,
    },
  }
}
const sample = Array.from({ length: 30 }, (_, i) => observation(String(i), i < 12))
const estimate = (observations: WellObservation[], current = goals) =>
  estimateWell(
    { ...ctx, request: { ...ctx.request, goals: current } },
    hidden,
    actionId,
    patch,
    observations,
  )

it('não inventa probabilidades sem trios suficientes e conserva a incerteza nos extremos', () => {
  expect(estimate([])).toEqual({
    probability: null,
    status: 'insufficient',
    hits: 0,
    attempts: 0,
    excluded: 0,
    lower: null,
    upper: null,
  })
  const one = estimate([observation('a')])
  expect(one).toMatchObject({
    status: 'insufficient',
    hits: 1,
    attempts: 1,
    upper: 1,
    probability: null,
  })
  expect(one.lower).toBeCloseTo(0.20654931437723745, 12)
  expect(estimate(sample.slice(0, 29))).toMatchObject({
    status: 'insufficient',
    hits: 12,
    attempts: 29,
    probability: null,
  })
})
it('conta um evento por trio e inverte o teste de escore bilateral de 95%', () => {
  const result = estimate(sample)
  expect(result).toMatchObject({
    status: 'estimated',
    attempts: 30,
    hits: 12,
    excluded: 0,
    probability: 0.4,
  })
  // Independent reference by bisection of (12-30p)^2 = z^2 * 30p(1-p).
  expect(result.lower).toBeCloseTo(0.24590628116801855, 12)
  expect(result.upper).toBeCloseTo(0.5767963974667751, 12)
  const both = estimate(sample, [
    { id: hybrid.id, mode: 'required', group: 'g' },
    { id: pure.id, mode: 'required', group: 'g' },
  ])
  expect(both).toMatchObject({ hits: 30, attempts: 30, probability: 1, upper: 1 })
  expect(both.lower).toBeCloseTo(0.8864866068260313, 12)
  // A single choice cannot reveal two different affixes at once.
  const none = estimate(sample, [
    { id: pure.id, mode: 'required' },
    { id: hybrid.id, mode: 'required' },
  ])
  expect(none).toMatchObject({ hits: 0, attempts: 30, probability: 0, lower: 0 })
  expect(none.upper).toBeCloseTo(0.11351339317396872, 12)
  expect(estimate(sample, [{ id: pure.id, mode: 'required', origin: 'natural' }]).hits).toBe(0)
  expect(
    estimate(sample, [{ id: pure.id, mode: 'required', origin: 'desecration', min: 40 }]).hits,
  ).toBe(12)
  expect(estimate(sample, [{ id: pure.id, mode: 'forbidden', min: 40 }]).hits).toBe(30)
})
it('descarta dados inválidos, renovações e estados diferentes sem tratá-los como falhas', () => {
  const rows = [
    { ...observation('a'), patch: patch + ' old' },
    { ...observation('b'), firstReveal: false },
    { ...observation('c'), actionId: 'gnawed-jawbone-omen-of-sinistral-necromancy' },
    observation('d', true, { ilvl: 61 }),
    observation('e', true, { desecrationMinLevel: 40 }),
    observation('f', true, { desecrationSide: 'suffix' }),
    observation('g', true, { wellOptions: [pure, hybrid] }),
    observation('h', true, { wellOptions: [pure, hybrid, { ...mana, value: 99999 }] }),
    observation('i', true, { affixes: [skill, { ...damage, origin: 'natural' }] }),
    observation('j', true, { affixes: [skill, { ...damage, value: 76 }] }),
    observation('k', true, { corrupted: true }),
    observation('l', true, { wellOptions: [mana, pure, pure] }),
    observation('m', true, { affixes: [damage, skill], rawText: 'ignored', wellFee: 0 }),
  ]
  expect(estimate(rows)).toMatchObject({ hits: 1, attempts: 1, excluded: 12 })
  expect(
    estimateWell(ctx, hidden, 'ancient-jawbone-omen-of-sinistral-necromancy', patch, rows),
  ).toMatchObject({ attempts: 0, excluded: 13 })
  expect(estimate(rows, [{ id: 'quality', mode: 'required', min: 10 }])).toMatchObject({
    attempts: 0,
    excluded: 13,
  })
})
it('deduplica por tentativa e rejeita versões contraditórias independentemente da ordem', () => {
  const rows = [
    observation('a'),
    observation('a', true, { wellOptions: [mana, pure, hybrid] }),
    observation('b'),
    observation('b', false),
    observation('c'),
  ]
  expect(estimate(rows)).toMatchObject({ attempts: 2, hits: 2, excluded: 3 })
  expect(estimate(rows)).toEqual(estimate(rows.slice().reverse()))
})
