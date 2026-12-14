import { expect, it } from 'vitest'
import { getCatalog } from '../../packages/game-data/index.js'
import { optimize } from '../../packages/contracts/index.js'
import { buildGraph, satisfies } from '../../packages/crafting-engine/index.js'
import { solve } from '../../packages/optimization-engine/index.js'
import { advance } from '../../packages/recipe-generator/index.js'
import type { PlanRequest, Item } from '../../packages/domain/index.js'

// Ações e alvos do catálogo vigente. Apenas os preços, saldos e itens de entrada são cenários de teste.
const catalog = getCatalog()
const boots = catalog.bases.find((b) => b.name === 'Ornate Greaves')!
const item: Item = {
  classId: boots.classId,
  baseId: boots.id,
  ilvl: 80,
  rarity: 'normal',
  affixes: [],
  sockets: 0,
}
const request: PlanRequest = {
  baseId: item.baseId,
  classId: item.classId,
  item,
  prices: { 'artificers-orb': 3, 'artificers-shard': 1 },
  owned: {},
  budget: 5,
  objective: 'cost',
  goals: [{ id: 'sockets', mode: 'required', min: 1 }],
}
const modifier = (group: string) =>
  catalog.modifiers.find(
    (m) => m.group === group && m.classIds.includes('Boots') && m.source === 'natural',
  )!

it('só o preço dos fragmentos inverte a família recomendada, as compras e as instruções', () => {
  const before = optimize(request)
  const after = optimize({ ...request, prices: { ...request.prices, 'artificers-shard': 0.2 } })
  const [orb, fragments] = [before.recipes[0]!, after.recipes[0]!]
  expect(orb.steps[0]!.actionId).toBe('artificers-orb')
  expect(fragments.steps[0]!.actionId).toBe('combine-artificers-orb')
  expect(orb.shopping).toMatchObject([{ id: 'artificers-orb', quantity: 1, additional: 3 }])
  expect(fragments.shopping).toMatchObject([{ id: 'artificers-shard', quantity: 10, additional: 2 }])
  expect(orb.steps[0]!.instructions.join(' ')).not.toContain('Shard')
  expect(fragments.steps[0]!.instructions[0]).toContain("10 unidades de Artificer's Shard")
  for (const r of [orb, fragments]) {
    expect(r.shopping.map((x) => x.name).join(' ')).not.toMatch(/essence|omen|desecrat/i)
    const outcome = advance(r, r.steps[0]!.id, r.steps[0]!.outcomes[0]!.id)
    expect(outcome.decision).toBe('success')
    expect(satisfies(outcome.item!, request, catalog)).toBe(true)
  }
})
it.each(['chance', 'cost'] as const)(
  'a ordem das candidatas de duas famílias não afeta a decisão %s',
  (objective) => {
    const { graph } = buildGraph(request, catalog)
    const original = solve(graph, { budget: 5, objective }).strategies[0]!
    expect(graph.states[graph.start]!.actions).toHaveLength(2)
    for (const state of Object.values(graph.states)) state.actions.reverse()
    const permuted = solve(graph, { budget: 5, objective }).strategies[0]!
    expect(original.firstAction).toBe('artificers-orb')
    expect([original.expectedCost, original.probability]).toEqual([3, 1])
    expect([permuted.expectedCost, permuted.probability, permuted.firstAction]).toEqual([
      original.expectedCost,
      original.probability,
      original.firstAction,
    ])
  },
)

it('a taxa de uso explícito desconta o recurso próprio sem zerar seu valor econômico', () => {
  const recipe = optimize({ ...request, owned: { 'artificers-orb': 1 } }).recipes[0]!
  expect(recipe.shopping[0]).toMatchObject({ initial: 0, owned: 1, expected: 1, additional: 0 })
  expect(recipe.metrics?.expectedCost).toBe(0)
  expect(recipe.economicCost).toBe(3)
  expect(advance(recipe, '1', '0').remaining).toBe(5)
})
it('resultados sem cotação não recebem custo nem probabilidade de orçamento', () => {
  const p = optimize({ ...request, prices: {} })
  expect(p.recipes.length).toBeGreaterThan(0)
  expect(p.recipes.every((r) => !r.priced && r.metrics === null && r.economicCost === null)).toBe(true)
  expect(p.missingPrices).toContain('artificers-orb')
  expect(p.audit.some((a) => a.status === 'missing-price')).toBe(true)
})
it('distingue Omen indisponível de pesos ausentes em alvo com afixo natural', () => {
  const q = optimize({
    ...request,
    goals: [{ id: modifier('MovementVelocity').id, min: 30, mode: 'required' }],
  })
  expect(
    q.audit.some((a) => a.action === 'Omen of Recombination' && a.status === 'rule' && a.reason),
  ).toBe(true)
  expect(q.audit.some((a) => a.status === 'missing-data' && /pesos/i.test(a.reason))).toBe(true)
})
it('a essência garantida é necessária no subgrafo de uma bota mágica com velocidade já observada', () => {
  const speed = modifier('MovementVelocity')
  const life = modifier('IncreasedLife')
  const q: PlanRequest = {
    ...request,
    item: { ...item, rarity: 'magic', affixes: [{ id: speed.id, value: 30 }] },
    goals: [
      { id: speed.id, min: 30, mode: 'required' },
      { id: life.id, min: 30, mode: 'required' },
    ],
    prices: {
      'lesser-essence-of-the-body': 1,
      'essence-of-the-body': 3,
      'greater-essence-of-the-body': 5,
    },
  }
  const result = optimize(q)
  const r = result.recipes[0]!
  expect(r.metrics?.expectedCost).toBe(1)
  expect(r.shopping).toMatchObject([{ id: 'lesser-essence-of-the-body' }])
  const state = advance(r, r.steps[0]!.id, r.steps[0]!.outcomes[0]!.id)
  expect(satisfies(state.item!, q, catalog)).toBe(true)
  expect(state.item!.affixes).toContainEqual({ id: speed.id, value: 30 })
})
it('protege uma condição proibida contra um afixo desconhecido em uma transição de raridade', () => {
  const q = optimize({
    ...request,
    goals: [
      { id: 'rarity', mode: 'required', value: 'magic' },
      { id: modifier('IncreasedLife').id, mode: 'forbidden' },
    ],
    prices: { 'orb-of-transmutation': 1 },
  })
  expect(q.recipes).toHaveLength(0)
})
it('uma segunda perda de Fireball encerra a rota com 2 ex, sem cobrar uma terceira compra', () => {
  const base = catalog.bases.find((b) => b.name === 'Fireball')!
  const q: PlanRequest = {
    baseId: base.id,
    classId: base.classId,
    budget: 10,
    objective: 'chance',
    owned: {},
    prices: { fireball: 1, 'vaal-orb': 1, 'crystallised-corruption': 2 },
    goals: [{ id: 'twiceCorrupted', value: 'true', mode: 'required' }],
  }
  const result = optimize(q)
  expect(result.warnings.join(' ')).toMatch(/ESTIMATIVA/i)
  const recipe = result.recipes[0]!
  expect(recipe.metrics?.expectedCost).toBe(6)
  expect(recipe.metrics?.probability).toBe(0.75)
  expect(recipe.firstAttempt).toBe(0.5)
  expect(recipe.destructionChance).toBe(0.5)
  expect(recipe.restartChance).toBe(0.5)
  expect(recipe.expectedAttempts).toBe(1.5)
  let budget = q.budget
  let next: string | null = '1'
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const actionId of ['buy-fireball', 'vaal-orb', 'crystallised-corruption']) {
      const step = recipe.steps.find((s) => s.id === next)!
      expect(step.actionId).toBe(actionId)
      const branch = step.outcomes.find((o) => o.after === null) ?? step.outcomes[0]!
      const res = advance(recipe, step.id, branch.id, budget)
      budget = res.remaining
      next = res.nextStepId
      if (actionId === 'crystallised-corruption') {
        expect(res.item).toBeNull()
        expect(res.decision).toBe(attempt ? 'stop' : 'restart')
      }
    }
  }
  expect(next).toBeNull()
  expect(budget).toBe(2)
})

it("um encaixe comum não torna as botas compatíveis com Aldur's Legacy", () => {
  const q = optimize({
    ...request,
    item: { ...item, sockets: 1, socketed: [] },
    prices: { 'aldurs-legacy': 1 },
    goals: [{ id: 'socketed', value: "Aldur's Legacy", mode: 'required' }],
  })
  expect(q.recipes).toHaveLength(0)
})
