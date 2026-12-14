import { expect, it } from 'vitest'
import type { GraphResult } from '../../packages/crafting-engine/types.js'
import type { PlanRequest } from '../../packages/domain/index.js'
import { solve, type Action, type Graph } from '../../packages/optimization-engine/index.js'
import { recipeFrom, advance } from '../../packages/recipe-generator/index.js'
import { scenarios } from './reference.js'

// Fixture isolada sem entidades do jogo. Uma unidade de recurso por uso.
function testInput(graph: Graph): GraphResult {
  const entries = Object.entries(graph.states)
  return {
    graph,
    unpricedGraph: graph,
    minimumLevel: null,
    recommendedLevel: null,
    errors: [],
    audit: [],
    inventory: {},
    warnings: [],
    missingPrices: [],
    states: Object.fromEntries(entries.map(([id]) => [id, null])),
    details: Object.fromEntries(
      entries.map(([id, state]) => [
        id,
        Object.fromEntries(
          state.actions.map((a) => [
            a.id,
            {
              id: a.id,
              name: a.id,
              source: 'synthetic',
              instructions: [],
              warnings: [],
              requirements: [],
              resources: [{ id: a.id, name: a.id, quantity: 1, owned: 0, price: a.cost }],
              labels: a.outcomes.map((o) => o.to),
            },
          ]),
        ),
      ]),
    ),
  }
}
function graph(actions: Action[]): Graph {
  return { start: 'x', states: { x: { actions }, w: { goal: true, actions: [] } } }
}
function request(budget: number): PlanRequest {
  return { classId: 'synthetic', goals: [], objective: 'chance', budget, owned: {}, prices: {} }
}
function project(data: GraphResult, budget: number) {
  const policy = solve(data.graph, { objective: 'chance', budget, maxStrategies: 1 }).strategies[0]!
  return recipeFrom(data, policy, request(budget), 'synthetic', true)
}

it('não perde a troca B → B → A após a segunda falha no mesmo estado', () => {
  const data = testInput(
    graph([
      {
        id: 'A',
        cost: 6,
        outcomes: [
          { p: 0.6, to: 'w' },
          { p: 0.4, to: 'x' },
        ],
      },
      {
        id: 'B',
        cost: 4,
        outcomes: [
          { p: 0.45, to: 'w' },
          { p: 0.55, to: 'x' },
        ],
      },
    ]),
  )
  const r = project(data, 14)
  expect(r.metrics!.probability).toBeCloseTo(1 - 0.4 * 0.55 ** 2, 12)
  expect(r.economicCost).toBeCloseTo(4 * 1.55 + 6 * 0.55 ** 2, 12)
  const first = r.steps[0]!
  expect(first.actionId).toBe('B')
  const second = advance(r, first.id, '1', 14)
  expect(second.nextStepId).toBe(first.id)
  const last = advance(r, first.id, '1', second.remaining)
  const finalStep = r.steps.find((step) => step.id === last.nextStepId)!
  expect(finalStep.actionId).toBe('A')
  expect(advance(r, finalStep.id, '1', last.remaining).decision).toBe('stop')
  expect(advance(r, finalStep.id, '0', last.remaining).decision).toBe('success')
  expect(r.shopping.find((s) => s.id === 'B')!.expected).toBeCloseTo(1.55, 12)
  expect(r.shopping.find((s) => s.id === 'A')!.expected).toBeCloseTo(0.55 ** 2, 12)
})

it('separa tarifa condicional, gasto adicional e valor econômico de material em estoque', () => {
  const data = testInput(
    graph([
      {
        id: 'a',
        cost: 2,
        outcomes: [
          { to: 'w', p: 0.5, cost: 2 },
          { to: 'w', p: 0.5 },
        ],
      },
    ]),
  )
  const r = project(data, 4)
  expect(r.conditionalCost).toBe(1)
  expect(r.economicCost).toBe(3)
  expect(r.shopping[0]!.additional).toBe(2)
  expect(advance(r, r.steps[0]!.id, '0', 4).remaining).toBe(0)
  expect(advance(r, r.steps[0]!.id, '1', 4).remaining).toBe(2)
  data.graph.states.x!.actions[0]!.cost = 0
  data.details.x!.a!.resources[0]!.owned = 1
  const stock = project(data, 2)
  expect(stock.conditionalCost).toBe(1)
  expect(stock.economicCost).toBe(3)
  expect(stock.metrics!.expectedCost).toBe(1)
  expect(stock.shopping[0]!.additional).toBe(0)
})

it('reproduz cada folha da receita limitada sem perder probabilidade ou gasto', () => {
  for (const g of scenarios()) {
    const r = project(testInput(g), 8)
    let p = 0,
      expected = 0
    function visit(id: string, b: number, mass: number) {
      const step = r.steps.find((x) => x.id === id)!
      for (const o of step.outcomes) {
        const next = advance(r, id, o.id, b)
        const carried = mass * o.p
        expected += carried * next.cost!
        if (next.decision === 'success') p += carried
        if (next.nextStepId !== null) visit(next.nextStepId, next.remaining, carried)
      }
    }
    visit(r.steps[0]!.id, 8, 1)
    expect(p).toBe(r.metrics!.probability)
    expect(expected).toBe(r.metrics!.expectedCost)
    expect(r.shopping.reduce((s, x) => s + x.additional!, 0) + r.conditionalCost!).toBe(expected)
    expect(r.shopping.every((row) => row.expected > 0)).toBe(true)
  }
})
