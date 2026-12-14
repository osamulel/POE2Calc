import { describe, expect, it } from 'vitest'
import { solve, type Graph } from '../../packages/optimization-engine/index.js'

// Controle sintético. Os preços e as chances foram escolhidos para testar o
// algoritmo e não são estimativas de nenhuma classe do catálogo.
function purchases(p: number, count: number, buy = 1, roll = 1) {
  const states: Graph['states'] = { s0: { actions: [] }, win: { goal: true, actions: [] } }
  for (let i = 0; i < 15; i++) {
    for (const kind of ['magicA', 'magicB', 'normal']) {
      const depth = Math.min(6, count + Number(kind === 'normal'))
      const stem = 's' + Object.keys(states).length + '-'
      states.s0!.actions.push({
        id: 'acquire-' + kind + '-' + i,
        cost: buy,
        outcomes: [{ p: 1, to: stem + '0' }],
      })
      for (let j = 0; j < depth; j++) {
        const to = j + 1 < depth ? stem + (j + 1) : 'win'
        states[stem + j] = {
          actions: [
            {
              id: 'roll',
              cost: roll,
              outcomes: [
                { p, to },
                { p: 1 - p, to: 's0' },
              ],
            },
          ],
        }
      }
    }
  }
  return { start: 's0', states }
}

// Renovação independente por tentativa. A compra custa uma unidade, assim
// como cada sorteio. Uma falha na k-ésima linha reinicia com b-1-k.
function reference(p: number, count: number, budget: number) {
  const win = p ** count
  const curve = Array<number>(budget + 1).fill(0)
  for (let b = count + 1; b <= budget; b++) {
    let chance = win
    for (let k = 1; k <= count; k++) chance += p ** (k - 1) * (1 - p) * curve[b - 1 - k]!
    curve[b] = chance
  }
  const rolls = (1 - win) / (1 - p)
  return { cost: (1 + rolls) / win, chance: curve[budget]!, rolls: rolls / win }
}

describe('custo e chance com recompra da base', () => {
  it.each([1, 2, 3, 4, 5, 6])('resolve 15 bases empatadas com %i acertos sucessivos', (n) => {
    const p = 0.029
    const ref = reference(p, n, 200)
    const result = solve(purchases(p, n), {
      objective: 'cost',
      budget: 200,
      maxPoints: 250,
      maxStrategies: 1,
    })
    const best = result.strategies[0]!
    expect(best.optimal).toBe(true)
    expect(best.effectiveBudget).toBe(200)
    expect(best.expectedCost / ref.cost).toBeCloseTo(1, 12)
    expect(best.usage.roll! / ref.rolls).toBeCloseTo(1, 12)
    expect(best.probability / ref.chance).toBeCloseTo(1, 12)
    if (n > 1) {
      expect(best.percentiles.p95).toBeNull()
      expect(result.warnings.join(' ')).toContain('percentis')
    }
  })

  it('mantém as alternativas empatadas e distingue o gasto limitado do custo até acertar', () => {
    const p = 0.01
    const graph = purchases(p, 1)
    const cost = solve(graph, { objective: 'cost', budget: 200 })
    const chance = solve(graph, { objective: 'chance', budget: 200 })
    const success = 1 - (1 - p) ** 100
    expect(new Set(cost.strategies.map((s) => s.firstAction)).size).toBe(3)
    for (const s of cost.strategies) {
      expect(s.expectedCost).toBeCloseTo(2 / p, 10)
      expect(s.stdDev).toBeCloseTo((2 * Math.sqrt(1 - p)) / p, 10)
      expect(s.probability).toBeCloseTo(success, 12)
      expect(s.percentiles.p95).toBe(2 * Math.ceil(Math.log(0.05) / Math.log1p(-p)))
    }
    expect(chance.strategies[0]!.probability).toBeCloseTo(success, 12)
    expect(chance.strategies[0]!.expectedCost).toBeCloseTo((2 * success) / p, 10)
    expect(chance.strategies[0]!.spentToSuccess).toBeNull()
  })

  it('preserva uma economia real menor que a precisão absoluta da média', () => {
    const p = 1e-5
    const graph = purchases(p, 4)
    graph.states.s0!.actions[0]!.cost = 1.001
    const result = solve(graph, { objective: 'cost', budget: 0, maxPoints: 1, maxStrategies: 1 })
    const best = result.strategies[0]!
    expect(best.firstAction).not.toBe('acquire-magicA-0')
    expect(best.expectedCost / reference(p, 4, 0).cost).toBeCloseTo(1, 12)
    expect(best.probability).toBe(0)
  })

  it('não gasta os limiares de saldo em preços que a política de custo descartou', () => {
    const p = 0.029
    const graph = purchases(p, 1, 1.9)
    let k = 0
    for (const state of Object.values(graph.states))
      for (const action of state.actions) if (action.id === 'roll') action.cost = 0.1 + k++ * 0.001501
    const result = solve(graph, { objective: 'cost', budget: 200, maxPoints: 250, maxStrategies: 1 })
    expect(result.warnings).toEqual([])
    expect(result.strategies[0]!.effectiveBudget).toBe(200)
    expect(result.strategies[0]!.probability).toBeCloseTo(1 - (1 - p) ** 100, 12)
    expect(result.strategies[0]!.percentiles.p95).toBe(204)
  })

  it('exclui da curva de chance os sorteios cuja compra não está disponível', () => {
    const graph = purchases(0.02, 1)
    graph.states.s0!.actions = graph.states.s0!.actions.slice(0, 1)
    // Uma ação de outro ramo, agora inacessível, consumiria milhares de saldos.
    graph.states['s3-0'] = {
      actions: [
        {
          id: 'test-only',
          cost: 0.0001,
          outcomes: [
            { p: 0.001, to: 'win' },
            { p: 0.999, to: 's3-0' },
          ],
        },
      ],
    }
    const result = solve(graph, { objective: 'chance', budget: 200, maxPoints: 210 })
    const best = result.strategies[0]!
    expect(result.warnings).toEqual([])
    expect(best.effectiveBudget).toBe(200)
    expect(best.probability).toBeCloseTo(1 - 0.98 ** 100, 12)
    expect(best.budgetPolicy['s3-0']).toBeUndefined()
    graph.states['s3-0']!.actions[0]!.cost = -1
    expect(() => solve(graph, { objective: 'chance', budget: 200 })).toThrow()
  })

  it('consome uma única base em estoque antes de recomprar por um preço fracionário', () => {
    const p = 0.02
    const graph = purchases(p, 1, 0.3, 0.1)
    graph.states.stock = {
      actions: [{ id: 'stock', cost: 0, outcomes: [{ p: 1, to: 's2-0' }] }],
    }
    graph.start = 'stock'
    // 0,10 ex pelo primeiro uso, depois quatro tentativas a 0,40 ex.
    for (const objective of ['cost', 'chance'] as const) {
      const result = solve(graph, { objective, budget: 1.7, maxStrategies: 1 })
      const best = result.strategies[0]!
      const success = 1 - (1 - p) ** 5
      expect(best.usage.stock).toBe(1)
      expect(best.probability).toBeCloseTo(success, 12)
      const attempts = objective === 'cost' ? 1 / p : success / p
      expect(best.usage.roll).toBeCloseTo(attempts, 11)
      expect(best.expectedCost).toBeCloseTo(attempts * 0.4 - 0.3, 11)
    }
  })
})
