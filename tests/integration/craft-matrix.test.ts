import proof from './validated-necromancy.json' with { type: 'json' }
import actions from '../../data/reference/actions.json' with { type: 'json' }
import type { Step } from '../../packages/recipe-generator/index.js'
import { afterAll, expect, it } from 'vitest'
import { buildApp } from '../../apps/api/server.js'
import { dispatch } from '../../apps/api/dispatch.js'
import { localJobs } from '../../apps/worker/local.js'
import { optimize, planSchema, type PlanResult } from '../../packages/contracts/index.js'
import type { Affix, Item, PlanRequest } from '../../packages/domain/index.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { createMarketClient } from '../../packages/market/index.js'
import { compatible } from '../../packages/crafting-engine/capabilities.js'
import { satisfies } from '../../packages/crafting-engine/index.js'
const catalog = getCatalog()
const base = (name: string) => catalog.bases.find((b) => b.name === name)!

// Observações e preços sintéticos. Os IDs, tiers e valores vêm do catálogo ativo.
const app = await buildApp({
  service: dispatch,
  prices: createMarketClient({ enabled: false }),
  jobs: localJobs(undefined, async (input) => optimize(planSchema.parse(input))),
})
afterAll(() => app.close())
const post = (path: string, payload: object) =>
  app.inject({ method: 'POST', url: '/api/' + path, payload })
async function plan(q: PlanRequest) {
  const response = await post('planning/optimize', q)
  expect(response.statusCode, response.body).toBe(202)
  const id = response.json().id
  await app.inject('/api/planning/jobs/' + id + '/progress')
  const result = (await app.inject('/api/planning/results/' + id)).json<PlanResult>()
  expect(result.errors).toEqual([])
  return result
}
function fixture(name: string) {
  const b = base(name)
  function line(group: string): Affix {
    const m = catalog.modifiers.find(
      (m) => m.group === group && m.source === 'natural' && compatible(m, b),
    )!
    const t = m.tiers.find((t) => t.level <= 82 && t.stats?.length === 1 && t.min != null)!
    return { id: m.id, tierId: t.id, value: t.min! }
  }
  const item: Item = { baseId: b.id, classId: b.classId, rarity: 'rare', ilvl: 82, affixes: [] }
  const q: PlanRequest = {
    classId: b.classId,
    baseId: b.id,
    item,
    budget: 3,
    objective: 'chance',
    prices: {},
    owned: {},
    goals: [],
  }
  return { q, item, line }
}
function verifyMaterials(item: Item, steps: Step[], patch: string) {
  const evidence = proof.filter((row) => row.classId === item.classId)
  const expected = evidence.map((row) => {
    expect(row).toMatchObject({ baseId: item.baseId, patch })
    return actions.find((a) => a.id === row.actionId)!.name
  })
  expect(expected.length).toBeGreaterThan(0)
  expect(new Set(steps.flatMap((step) => step.resources.map((resource) => resource.name)))).toEqual(
    new Set(expected),
  )
  for (const step of steps) {
    expect(step.instructions.length).toBeGreaterThan(1)
    expect(step.outcomes).toMatchObject([
      { decision: 'stop', complete: false, after: { desecration: 'hidden' } },
    ])
  }
}
const required = (a: Affix) => ({ id: a.id, min: a.value, mode: 'required' as const })
it.each([
  ['Crude Bow', 'IncreasedAccuracy', 'AdditionalArrows', 'Dexterity', 'LifeLeech'],
  ['Rough Greaves', 'MovementVelocity', 'ColdResistance', 'FireResistance', 'ChaosResistance'],
])(
  '%s confirma uma das três opções, rejeita lado cheio e retoma sem nova taxa',
  async (name, keep, ...groups) => {
    const { q, item, line } = fixture(name)
    const options = groups.map(line)
    item.affixes = [line(keep)]
    item.desecration = 'offered'
    item.wellFee = 2
    item.wellOptions = options
    q.goals = [required(item.affixes[0]), required(options[1])]
    const r = (await plan(q)).recipes[0]
    expect(r.steps[0].actionId).toBe('well-choice-2')
    const path = 'recipes/' + r.id + '/advance'
    const input = { stepId: r.steps[0].id, outcomeId: r.steps[0].outcomes[0].id, budget: 3 }
    expect((await post(path, { ...input, outcomeId: 'invalid' })).statusCode).toBe(400)
    const result = (await post(path, input)).json()
    expect(result).toMatchObject({
      decision: 'success',
      remaining: 1,
      cost: 2,
      item: { desecration: 'revealed', affixes: [...item.affixes, options[1]] },
    })
    expect(result.item.wellOptions).toBeUndefined()
    expect((await plan({ ...q, item: result.item, budget: 1 })).recipes[0].steps).toEqual([])
    const full = { ...item, affixes: [...item.affixes, ...options] }
    expect(optimize({ ...q, item: full }).errors.length).toBeGreaterThan(0)
  },
)
it('Stocky Mitts só tem uma remoção possível entre duas linhas', async () => {
  const { q, item, line } = fixture('Stocky Mitts')
  const good = { ...line('IncreasedLife'), fractured: true },
    bad = line('Dexterity')
  item.affixes = [good, bad]
  q.goals = [required(good), { id: bad.id, mode: 'forbidden' }]
  q.prices = { 'orb-of-annulment': 2 }
  const r = (await plan(q)).recipes[0]
  expect(r.steps[0].outcomes).toMatchObject([{ after: { affixes: [good] }, complete: true }])
  expect(r.metrics).toMatchObject({ probability: 1, expectedCost: 2 })
})
it('Rough Greaves preserva vida e velocidade ao cotar o encaixe', async () => {
  const { q, item, line } = fixture('Rough Greaves')
  item.affixes = [line('IncreasedLife'), line('MovementVelocity')]
  item.sockets = 0
  q.goals = [...item.affixes.map(required), { id: 'sockets', mode: 'required', min: 1 }]
  expect((await plan(q)).recipes.some((r) => r.priced)).toBe(false)
  q.prices = { 'artificers-orb': 3 }
  const r = (await plan(q)).recipes[0]
  expect(r.metrics).toMatchObject({ probability: 1, expectedCost: 3 })
  expect(r.steps[0].outcomes[0].after).toMatchObject({ sockets: 1, affixes: item.affixes })
})
it.each([
  [
    'Crude Bow',
    'preserved-jawbone',
    'IncreasedAccuracy',
    'AdditionalArrows',
    'Dexterity',
    'LifeLeech',
    'LifeGainPerTarget',
  ],
  [
    'Rough Greaves',
    'preserved-rib',
    'MovementVelocity',
    'ColdResistance',
    'FireResistance',
    'ChaosResistance',
    'LightningResistance',
  ],
])(
  '%s pausa, valida e replaneja a partir da escolha no Well',
  async (name, bone, keep, want, ...others) => {
    const { q, item, line } = fixture(name)
    const options = others.map(line)
    item.affixes = [line(keep)]
    q.prices = { [bone]: 2, 'omen-of-dextral-necromancy': 1 }
    q.budget = 5
    q.goals = [required(item.affixes[0]), required(line(want))]
    const result = await plan(q)
    const guided = result.recipes.find((r) => r.guided === 'well' && r.steps[0].actionId.includes(bone))!
    expect(guided.metrics).toBeNull()
    const step = guided.steps[0]
    verifyMaterials(item, [step], result.patch)
    const action = { request: q, actionId: step.actionId }
    expect((await post('crafting/validate', action)).json()).toMatchObject({
      valid: true,
      observation: true,
    })
    expect((await post('crafting/simulate', action)).json()).toMatchObject({
      p: null,
      observation: true,
      item: { desecration: 'hidden' },
    })
    const paused = (
      await post('recipes/' + guided.id + '/advance', {
        stepId: step.id,
        outcomeId: step.outcomes[0].id,
        budget: q.budget,
      })
    ).json()
    expect(paused).toMatchObject({
      decision: 'stop',
      remaining: 2,
      cost: 3,
      item: { desecration: 'hidden', unknownAffixes: 1, desecrationSide: 'suffix' },
    })
    const request = { ...q, item: paused.item, budget: paused.remaining }
    const well = (data: object) => post('crafting/well', { request, fee: 1, options, ...data })
    expect((await well({ choice: 3 })).statusCode).toBe(400)
    expect((await well({ options: [item.affixes[0], ...options.slice(1)], choice: 0 })).statusCode).toBe(
      400,
    )
    const miss = (await well({ choice: 0 })).json()
    expect(miss).toMatchObject({ remaining: 1, cost: 1, complete: false, matches: [true, false] })
    const resumed = await plan({ ...q, item: miss.item, budget: miss.remaining })
    expect(resumed.recipes.some((r) => r.guided === 'well' && r.steps[0].actionId.includes(bone))).toBe(
      false,
    )
    const shown = [options[0], line(want), options[2]]
    const preview = (await well({ options: shown })).json()
    expect(preview.options.map((o: { complete: boolean }) => o.complete)).toEqual([false, true, false])
    const stored = { ...request, item: preview.item }
    expect((await well({ request: stored, choice: 1 })).statusCode).toBe(400)
    expect(
      (await post('crafting/well', { request: { ...stored, budget: 0 }, choice: 1 })).statusCode,
    ).toBe(400)
    const hit = (await post('crafting/well', { request: stored, choice: 1 })).json()
    expect(hit).toMatchObject({
      complete: true,
      remaining: 1,
      cost: 1,
      item: { affixes: [item.affixes[0], { ...line(want), origin: 'desecration' }] },
    })
    expect((await plan({ ...q, item: hit.item, budget: 1 })).recipes[0].steps).toEqual([])
    const blocked = await plan({ ...q, item: { ...item, affixes: [...item.affixes, ...options] } })
    expect(blocked.recipes.some((r) => r.guided === 'well' && r.steps[0].actionId.includes(bone))).toBe(
      false,
    )
  },
  // As rotas de validação e simulação inicializam uma thread com o catálogo.
  30_000,
)
it('Iron Ring distingue a mesma linha natural, revelada e sem origem', () => {
  const { q, item, line } = fixture('Iron Ring')
  const fire = line('FireResistance')
  q.goals = [{ ...required(fire), origin: 'natural' }]
  for (const origin of ['natural', 'desecration', 'unknown'] as const) {
    const ring: Item = {
      ...item,
      affixes: [{ ...fire, origin }],
      desecration: origin === 'desecration' ? 'revealed' : undefined,
    }
    expect(satisfies(ring, q, catalog)).toBe(origin === 'natural')
    expect(satisfies(ring, { ...q, goals: [required(fire)] }, catalog)).toBe(true)
  }
})
it('a mesma meta em botas distingue cotação ausente, preço informado e busca parcial', async () => {
  const { q, item, line } = fixture('Rough Greaves')
  item.rarity = 'magic'
  item.affixes = [line('MovementVelocity')]
  item.sockets = 0
  q.goals = [
    required(item.affixes[0]),
    required(line('IncreasedLife')),
    { id: 'sockets', mode: 'required', min: 1 },
  ]
  q.budget = 5
  expect((await plan(q)).recipes.some((r) => r.priced)).toBe(false)
  q.prices = { 'regal-orb': 2, 'artificers-orb': 3 }
  const result = await plan(q)
  const recipe = result.recipes.find((r) => r.priced && r.metrics)!
  // O encaixe só é comprado se o Regal atingir o tier de vida.
  const p = 20 / 2151
  expect(recipe.metrics!.probability).toBeCloseTo(p, 12)
  expect(recipe.shopping.reduce((s, r) => s + (r.additional ?? 0), 0)).toBeCloseTo(2 + 3 * p, 12)
  expect(recipe.steps.map((s) => s.cost)).toEqual([2, 3])
  const limited = await plan({ ...q, maxStates: 2 })
  expect(limited.audit.some((a) => a.status === 'limit')).toBe(true)
})

const objectives = ['chance', 'cost'] as const
for (const objective of objectives)
  for (const min of [undefined, 40])
    for (const start of ['magic', 'rare', 'buy']) {
      it(`Rattling Sceptre iLvl 60 · ${objective} · Spirit ${min ?? 'livre'} · ${start}`, () => {
        const { q, item } = fixture('Rattling Sceptre')
        const minions = {
          id: 'IncreaseSocketedGemLevel.natural.068310b5da7e',
          tierId: 'GlobalMinionSpellSkillGemLevelWeaponPrefix3',
          value: 3,
        }
        const damage = {
          id: 'AllDamage.natural.80efc54cfc7a',
          tierId: 'NearbyAlliesAllDamage6',
          tier: 3,
        }
        item.ilvl = 60
        item.affixes = [minions]
        if (start === 'magic') item.rarity = 'magic'
        if (start === 'rare') item.affixes.push(damage)
        if (start === 'buy') delete q.item
        q.baseLevel = 60
        q.objective = objective
        q.budget = 40
        q.goals = [
          required(minions),
          { ...required(damage), min: 75 },
          { id: 'LocalIncreasedSpiritPercent.natural.29684b3e9579', mode: 'required', min },
        ]
        q.prices = {
          'essence-of-command': 2.25,
          'omen-of-sinistral-exaltation': 20,
          'greater-exalted-orb': 6.2726,
          'omen-of-sinistral-necromancy': 1,
          'ancient-jawbone': 1,
          'preserved-jawbone': 1,
        }
        const { recipes, patch } = optimize(planSchema.parse(q))
        const paths = recipes.filter((r) => r.guided === 'well')
        expect(paths.map((p) => p.steps.at(-1)!.actionId).sort()).toEqual(
          ['ancient', 'gnawed', 'preserved'].map((v) => v + '-jawbone-omen-of-sinistral-necromancy'),
        )
        verifyMaterials(
          item,
          paths.map((r) => r.steps.at(-1)!),
          patch,
        )
        for (const path of paths) {
          expect(path.metrics).toBeNull()
          expect(path.firstAttempt).toBeUndefined()
          const step = path.steps.at(-1)!
          expect(step.before).toMatchObject({ rarity: 'rare', ilvl: 60, affixes: [minions, damage] })
          expect(step.outcomes).toMatchObject([
            {
              decision: 'stop',
              complete: false,
              after: { affixes: [minions, damage], unknownAffixes: 1, desecrationSide: 'prefix' },
            },
          ])
          if (!step.actionId.startsWith('gnawed')) {
            const materials = (start === 'rare' ? 0 : 3 * 2.25) + 2
            expect(path.attempt).toMatchObject({
              acquisition: start === 'buy' ? null : 0,
              materials,
              additional: start === 'buy' ? null : materials,
            })
          }
        }
        if (objective === 'chance' && start !== 'buy') {
          // 4 Mana, 3 híbridos, 2 Spirit puros e quatro grupos de dano com três tiers cada.
          const total = 4 * 1000 + 1200 + 600 + 4 * 1400
          const direct = recipes.find(
            (r) => r.steps.at(-1)?.actionId === 'roll-omen-of-sinistral-exaltation-greater-exalted-orb',
          )!
          expect(direct.steps.at(-1)!.roll).toMatchObject({
            eligible: 21,
            threshold: 35,
            totalWeight: total,
            acceptedWeight: 600,
          })
          expect(direct.firstAttempt).toBeCloseTo(600 / total, 12)
          expect(direct.metrics!.probability).toBeCloseTo(600 / total, 12)
          expect(direct.attempt!.additional).toBeCloseTo(start === 'rare' ? 26.2726 : 33.0226, 8)
          expect(
            recipes.find((r) => r.steps.at(-1)?.actionId === 'roll-greater-exalted-orb')!.firstAttempt,
          ).toBeCloseTo(600 / 31500, 12)
        }
        if (objective === 'chance' && start === 'buy' && min === 40) {
          const preview = recipes.find(
            (r) => r.steps.at(-1)?.actionId === 'roll-omen-of-sinistral-exaltation-greater-exalted-orb',
          )!
          expect(preview.attempt).toMatchObject({
            acquisition: null,
            additional: null,
            materials: 33.0226,
          })
          const key = preview.shopping[0].id
          q.prices[key] = 10
          q.budget = 44
          const quoted = optimize(planSchema.parse(q))
          const action = preview.steps.at(-1)!.actionId
          const directed = quoted.recipes.find((r) => r.steps.at(-1)?.actionId === action)!
          expect(directed.attempt!.additional).toBeCloseTo(43.0226, 8)
          const limited = optimize(planSchema.parse({ ...q, budget: 40 }))
          expect(
            limited.recipes.some(
              (r) => r.steps.at(-1)?.actionId === action && (r.metrics?.probability ?? 0) > 0,
            ),
          ).toBe(false)
          const owned = optimize(planSchema.parse({ ...q, owned: { [key]: 1 }, budget: 40 }))
          expect(
            owned.recipes.find((r) => r.steps.at(-1)?.actionId === action)!.attempt!.additional,
          ).toBeCloseTo(33.0226, 8)
        }
      })
    }
