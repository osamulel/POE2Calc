import { buildApp } from '../../apps/api/server.js'
import { dispatch } from '../../apps/api/dispatch.js'
import { localJobs } from '../../apps/worker/local.js'
import { it, expect } from 'vitest'
import { optimize } from '../../packages/contracts/index.js'
import { measureWell, observeWell, wellEstimateSchema } from '../../packages/contracts/well.js'
import { getCatalog } from '../../packages/game-data/index.js'
import type { PlanRequest } from '../../packages/domain/index.js'

const catalog = getCatalog()
const base = catalog.bases.find((b) => b.name === 'Rattling Sceptre')!
function scenario() {
  const skill = {
    id: 'IncreaseSocketedGemLevel.natural.068310b5da7e',
    tierId: 'GlobalMinionSpellSkillGemLevelWeaponPrefix3',
    value: 3,
  }
  const initial: PlanRequest = {
    classId: base.classId,
    baseId: base.id,
    objective: 'chance',
    budget: 40,
    owned: {},
    prices: { 'essence-of-command': 2.25, 'preserved-jawbone': 1, 'omen-of-sinistral-necromancy': 1 },
    item: { classId: base.classId, baseId: base.id, rarity: 'magic', ilvl: 60, affixes: [skill] },
    goals: [
      { id: skill.id, mode: 'required', min: 3 },
      { id: 'AllDamage.natural.80efc54cfc7a', mode: 'required', min: 75 },
      { id: 'LocalIncreasedSpiritPercent.natural.29684b3e9579', mode: 'required', min: 40 },
    ],
  }
  const { recipes, patch } = optimize(initial)
  const step = recipes
    .find((r) => r.guided === 'well' && r.steps.at(-1)?.actionId.startsWith('preserved-'))!
    .steps.at(-1)!
  const request = { ...initial, item: step.outcomes[0]!.after! }
  const { candidates } = observeWell({ request }, catalog)
  function line(name: string, tier: number, value?: number) {
    const mod = candidates!.find((m) => m.name === name)!
    const t = mod.tiers.find((t) => t.tier === tier)!
    return { id: mod.id, tierId: t.id, value: value ?? t.min ?? undefined }
  }
  const options = [
    line('#% increased Spirit', 5, 40),
    line('#% increased Spirit · +# to maximum Mana', 2),
    line('+# to maximum Mana', 6),
  ]
  const { item } = observeWell({ request, options, fee: 0 }, catalog)
  const actionId = step.actionId
  return {
    patch,
    request,
    actionId,
    record: { id: 'first', patch, actionId, item: item!, firstReveal: true },
  }
}
it('reavalia a oferta registrada do cetro após serializar a pausa do roteiro', () => {
  const { patch, request, actionId, record } = scenario()
  expect(request.item).toMatchObject({
    unknownAffixes: 1,
    desecration: 'hidden',
    desecrationSide: 'prefix',
  })
  expect(record.item.unknownAffixes).toBeUndefined()
  const input = { request, actionId, observations: [record] }
  const before = JSON.stringify(input)
  expect(measureWell(JSON.parse(before), catalog, patch)).toMatchObject({
    hits: 1,
    attempts: 1,
    excluded: 0,
    probability: null,
  })
  expect(JSON.stringify(input)).toBe(before)
  const changed = { ...request, goals: request.goals.map((g) => (g.min === 40 ? { ...g, min: 45 } : g)) }
  expect(measureWell({ ...input, request: changed }, catalog, patch)).toMatchObject({
    hits: 0,
    attempts: 1,
  })
  const observations = Array.from({ length: 120 }, (_, i) => ({ ...record, id: String(i) }))
  expect(measureWell({ ...input, observations }, catalog, patch)).toMatchObject({
    hits: 120,
    attempts: 120,
    probability: 1,
  })
  expect(
    wellEstimateSchema.safeParse({ ...input, observations: [...observations, record] }).success,
  ).toBe(false)
})
it('verifica a transição real e não aceita o nome de ação como prova de elegibilidade', () => {
  const { patch, request, actionId, record } = scenario()
  const input = { request, actionId, observations: [record] }
  for (const state of [
    { desecrationSide: 'suffix' },
    { desecrationMinLevel: 40 },
    { unknownAffixes: 0 },
    { corrupted: true },
    { desecration: 'offered' },
  ]) {
    expect(() =>
      measureWell(
        { ...input, request: { ...request, item: { ...request.item, ...state } } },
        catalog,
        patch,
      ),
    ).toThrow()
  }
  for (const actionId of [
    'preserved-jawbone',
    'ancient-jawbone-omen-of-sinistral-necromancy',
    'exalted-orb',
  ]) {
    expect(() => measureWell({ ...input, actionId }, catalog, patch)).toThrow()
  }
  expect(() =>
    measureWell({ ...input, observations: [{ ...record, firstReveal: undefined }] }, catalog, patch),
  ).toThrow()
  expect(
    measureWell({ ...input, observations: [{ ...record, firstReveal: false }] }, catalog, patch),
  ).toMatchObject({ attempts: 0, excluded: 1 })
})
it('mede pela API com o patch do servidor e rejeita a tentativa de especificar outro', async () => {
  const app = await buildApp({ service: dispatch, prices: async () => ({}), jobs: localJobs(undefined) })
  try {
    const { request, actionId, record } = scenario()
    const input = {
      request,
      actionId,
      observations: Array.from({ length: 120 }, (_, i) => ({ ...record, id: String(i) })),
    }
    const post = (payload: object) =>
      app.inject({ method: 'POST', url: '/api/crafting/well/estimate', payload })
    const valid = await post(input)
    expect(valid.statusCode, valid.body).toBe(200)
    expect(valid.json()).toMatchObject({ attempts: 120, hits: 120, excluded: 0, status: 'estimated' })
    expect((await post({ ...input, patch: 'false' })).statusCode).toBe(400)
    expect((await post({ ...input, actionId: 'orb-of-annulment' })).statusCode).toBe(400)
  } finally {
    await app.close()
  }
}, 15000)
