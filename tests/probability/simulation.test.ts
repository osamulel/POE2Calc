import { expect, it } from 'vitest'
import { solve, type Graph } from '../../packages/optimization-engine/index.js'
import { simulate, simulateParallel } from '../../packages/simulation-engine/index.js'

const graph: Graph = {
  start: 'a',
  states: {
    a: {
      actions: [
        {
          id: 'spin',
          cost: 2,
          outcomes: [
            { p: 0.25, to: 'win' },
            { p: 0.75, to: 'lost' },
          ],
        },
      ],
    },
    lost: { actions: [{ id: 'restart', cost: 1, outcomes: [{ p: 1, to: 'a' }] }] },
    win: { goal: true, actions: [] },
  },
}
const settings = {
  trials: 20_000,
  seed: 139,
  attemptActions: ['spin'],
  lossStates: ['lost'],
  restartActions: ['restart'],
}

it('repete o resultado em paralelo e confere gasto e chance da política limitada', async () => {
  const strategy = solve(graph, { objective: 'chance', budget: 8 }).strategies[0]!
  const stats = simulate(graph, strategy, settings)
  const parallel = await simulateParallel(graph, strategy, { ...settings, workers: 2 })
  expect({ ...parallel, settings: stats.settings }).toEqual(stats)
  expect(stats.interval[0]).toBeLessThan(strategy.probability)
  expect(stats.interval[1]).toBeGreaterThan(strategy.probability)
  expect(Math.abs(stats.cost!.mean - strategy.expectedCost)).toBeLessThan(0.08)
  expect(stats.cost!.p95).toBe(8)
  expect(stats.lossProbability).toBeCloseTo(0.75, 1)
  expect(stats.restartProbability).toBeCloseTo(0.75, 1)
  expect(stats.attempts!.mean).toBeCloseTo(1 + 0.75 + 0.75 ** 2, 1)
})

it('registra precisão, tentativas e convergência no custo até o sucesso', () => {
  const strategy = solve(graph, { objective: 'cost', budget: 8 }).strategies[0]!
  const stats = simulate(graph, strategy, { ...settings, precision: 0.03 })
  expect(stats.completed).toBeLessThan(settings.trials)
  expect(stats.converged).toBe(true)
  expect(stats.goalReached).toBe(1)
  expect(stats.interval[1]! - stats.interval[0]!).toBeLessThanOrEqual(0.06)
  expect(Math.abs(stats.cost!.mean - 11)).toBeLessThan(0.75)
})

it('não transforma observações truncadas em falhas e sinaliza caudas raras', () => {
  const strategy = solve(graph, { objective: 'cost', budget: 8 }).strategies[0]!
  const stats = simulate(graph, strategy, { seed: 3, maxSteps: 1, trials: 20 })
  expect(stats.censored).toBeGreaterThan(0)
  expect(stats.successByBudget).toBeNull()
  expect(stats.cost).toBeNull()
  expect(stats.interval[1]).toBe(1)
  expect(stats.rareOrUnresolved).toBe(true)
  expect(() => simulate(graph, strategy, { seed: 0, trials: 0 })).toThrow()
})
