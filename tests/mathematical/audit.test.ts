import { describe, expect, it } from 'vitest'
import { solve, type Graph } from '../../packages/optimization-engine/index.js'
import { branch, condition, draws, weighted } from '../../packages/probability-engine/index.js'
import { simulate } from '../../packages/simulation-engine/index.js'
import { brute, leastMean, levels, policyMoments, replay, scenarios } from './reference.js'

describe('auditoria independente · cenários sintéticos', () => {
  it('enumera quatro políticas estacionárias por grafo e confere visitas e segundos momentos', () => {
    for (const g of scenarios()) {
      const sol = solve(g, { objective: 'cost', budget: 8, maxStrategies: 1 })
      expect(sol.warnings).toEqual([])
      const plan = sol.strategies[0]!
      expect(plan.expectedCost).toBeCloseTo(leastMean(g), 11)
      const [x, y] = ['x', 'y'].map(
        (s) => g.states[s]!.actions.find((m) => m.id === plan.policy[s]) ?? g.states[s]!.actions[0]!,
      )
      const actual = policyMoments(x!, y!)
      expect(plan.expectedCost).toBeCloseTo(actual.expected, 11)
      expect(plan.stdDev).toBeCloseTo(actual.sd, 10)
      expect(plan.usageByState.x).toBeCloseTo(actual.xUses, 11)
      expect(plan.usageByState.y ?? 0).toBeCloseTo(actual.yUses, 11)
    }
  })

  it('compara 720 problemas de orçamento com enumeração integral e reexecuta as políticas', () => {
    for (const g of scenarios()) {
      let prior = 0
      for (const budget of levels) {
        const sol = solve(g, { objective: 'chance', budget, maxStrategies: 1 })
        const p = brute(g, budget)
        expect(p).toBeGreaterThanOrEqual(prior)
        prior = p
        if (!p) {
          expect(sol.strategies).toHaveLength(0)
          continue
        }
        expect(sol.warnings).toEqual([])
        const plan = sol.strategies[0]!
        expect(plan.probability).toBeCloseTo(p, 11)
        const played = replay(g, plan, budget)
        expect(played.total).toBe(1)
        expect(played.hit).toBe(p)
        expect(plan.expectedCost).toBeCloseTo(played.mean, 11)
        expect(plan.stdDev).toBeCloseTo(played.sd, 10)
        expect(plan.percentiles).toEqual(played.quantiles)
        expect(plan.usage).toEqual(played.usage)
        expect(plan.spentToSuccess).toBe(p === 1 ? played.mean : null)
      }
    }
  })

  it('compara seleção com enumeração de bilhetes inteiros e distingue eventos dependentes', () => {
    const tickets = ['A', 'A', 'B', 'B', 'B', 'C']
    const pool = ['A', 'B', 'C'].map((value) => ({
      value,
      weight: tickets.filter((ticket) => ticket === value).length,
    }))
    const first = weighted(pool)
    const seen = condition(first, (v) => v !== 'B')
    expect(seen.find((x) => x.value === 'A')!.p).toBeCloseTo(2 / 3, 14)
    for (const replacement of [false, true]) {
      const table = new Map<string, number>()
      for (const a of tickets) {
        const remaining = tickets.filter((v) => replacement || v !== a)
        for (const b of remaining) {
          const odds = 1 / tickets.length / remaining.length
          table.set(a + b, (table.get(a + b) ?? 0) + odds)
        }
      }
      const sampled = draws(pool, 2, replacement)
      expect(sampled).toHaveLength(table.size)
      for (const e of sampled) expect(e.p).toBeCloseTo(table.get(e.value.join(''))!, 14)
    }
    const seq = branch(first, (a) => weighted(pool.filter((x) => a !== x.value)))
    const pB = seq.filter((x) => x.value === 'B').reduce((s, v) => s + v.p, 0)
    expect(pB).toBeCloseTo((2 / 6) * (3 / 4) + (1 / 6) * (3 / 5), 14)
  })

  it('confere solução de renovação e Monte Carlo com custos condicionais, reinício e recuperação', () => {
    const graph: Graph = {
      start: 'roll',
      states: {
        roll: {
          actions: [
            {
              id: 'take',
              cost: 2,
              outcomes: [
                { p: 0.5, to: 'w' },
                { p: 0.25, to: 'retain' },
                { p: 0.25, to: 'replace', cost: 1 },
              ],
            },
          ],
        },
        retain: { actions: [{ id: 'recover', cost: 1, outcomes: [{ p: 1, to: 'roll' }] }] },
        replace: { actions: [{ id: 'restart', cost: 2, outcomes: [{ p: 1, to: 'roll' }] }] },
        w: { goal: true, actions: [] },
      },
    }
    // C = 2 (1/2), 3+C' (1/4), 5+C' (1/4), ciclos independentes.
    // E C = 6. E C² = 69. Orçamento 8 aceita S, RS, LS e RRS.
    const exact = 0.5 + 0.25 * 0.5 * 2 + 0.25 ** 2 * 0.5
    const plan = solve(graph, { objective: 'cost', budget: 8 }).strategies[0]!
    expect(plan.expectedCost).toBeCloseTo(6, 10)
    expect(plan.stdDev).toBeCloseTo(Math.sqrt(33), 10)
    expect(plan.probability).toBeCloseTo(exact, 10)
    const result = simulate(graph, plan, {
      seed: 314159,
      trials: 50_000,
      attemptActions: ['take'],
      lossStates: ['replace'],
      restartActions: ['restart'],
    })
    expect(result.censored).toBe(0)
    expect(result.interval[0]).toBeLessThan(exact)
    expect(result.interval[1]).toBeGreaterThan(exact)
    expect(Math.abs(result.cost!.mean - 6)).toBeLessThan(5 * Math.sqrt(33 / result.completed))
    expect(Math.abs(result.attempts!.mean - 2)).toBeLessThan(5 * Math.sqrt(2 / result.completed))
    expect(Math.abs(result.restartProbability! - 1 / 3)).toBeLessThan(0.012)
    expect(result.lossProbability).toBe(result.restartProbability)
  })
})

it('valida a saída de um ciclo gratuito com risco definitivo e compra após revelação', () => {
  // Cada rodada recomeça gratuitamente em 1/2 dos casos, perde em 1/8 e
  // revela a compra por 3 ex em 3/8. Há 2 rodadas em média.
  const graph: Graph = {
    start: 'show',
    states: {
      show: {
        actions: [
          {
            id: 'open',
            cost: 0,
            outcomes: [
              { p: 0.5, to: 'show' },
              { p: 0.125, to: 'lose' },
              { p: 0.375, to: 'buy' },
            ],
          },
        ],
      },
      lose: { actions: [] },
      buy: { actions: [{ id: 'choose', cost: 3, outcomes: [{ p: 1, to: 'win' }] }] },
      win: { goal: true, actions: [] },
    },
  }
  const plan = solve(graph, { objective: 'chance', budget: 3 }).strategies[0]!
  expect(plan.probability).toBeCloseTo(3 / 4, 12)
  expect(plan.usage.open).toBeCloseTo(2, 12)
  expect(plan.expectedCost).toBeCloseTo(9 / 4, 12)
  expect(plan.stdDev).toBeCloseTo(3 * Math.sqrt(3 / 16), 12)
  expect(plan.spentToSuccess).toBeNull()
  expect(solve(graph, { objective: 'cost', budget: 3 }).strategies).toEqual([])
  expect(solve(graph, { objective: 'chance', budget: 2 }).strategies).toEqual([])
})

it('confere os dois lados do limite de custo até o acerto em centésimos de ex', () => {
  const graph: Graph = {
    start: 'buy',
    states: {
      buy: { actions: [{ id: 'base', cost: 0.01, outcomes: [{ p: 1, to: 'roll' }] }] },
      roll: {
        actions: [
          {
            id: 'attempt',
            cost: 0.02,
            outcomes: [
              { p: 0.25, to: 'win' },
              { p: 0.75, to: 'buy' },
            ],
          },
        ],
      },
      win: { goal: true, actions: [] },
    },
  }
  for (const budget of [0.0599999999, 0.06, 0.0600000001, 0.09]) {
    const n = Math.floor((budget + 1e-14) / 0.03)
    const limited = solve(graph, { objective: 'chance', budget }).strategies[0]!
    const avg = solve(graph, { objective: 'cost', budget }).strategies[0]!
    expect(limited.probability).toBeCloseTo(1 - 0.75 ** n, 12)
    expect(avg.probability).toBeCloseTo(1 - 0.75 ** n, 12)
    expect(limited.expectedCost).toBeCloseTo(0.12 * (1 - 0.75 ** n), 12)
    expect(avg.expectedCost).toBeCloseTo(0.12, 12)
  }
})
