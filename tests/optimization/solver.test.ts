import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import {
  choose,
  remainingAfter,
  solve,
  type Action,
  type Graph,
  type Objective,
} from '../../packages/optimization-engine/index.js'

function action(id: string, cost: number, to = 'win', p = 1, other = 'start'): Action {
  return {
    id,
    cost,
    outcomes:
      p === 1
        ? [{ to, p }]
        : [
            { to, p },
            { to: other, p: 1 - p },
          ],
  }
}
function graph(start: Action[], extra: Record<string, Action[]> = {}): Graph {
  return {
    start: 'start',
    states: {
      win: { goal: true, actions: [] },
      start: { actions: start },
      ...Object.fromEntries(Object.entries(extra).map(([id, actions]) => [id, { actions }])),
    },
  }
}
function plans(g: Graph, objective: Objective, budget = 10) {
  return solve(g, { objective, budget }).strategies
}
const example = [action('A', 6, 'win', 0.6), action('B', 4, 'win', 0.45)]

describe('política de custo e probabilidade com saldo', () => {
  it('reproduz o caso A/B e mantém os objetivos separados', () => {
    const g = graph(example)
    const [b, a] = plans(g, 'cost', 6)
    expect(a!.firstAction).toBe('A')
    expect(a!.expectedCost).toBeCloseTo(10)
    expect(a!.usage.A).toBeCloseTo(1 / 0.6)
    expect(b!.firstAction).toBe('B')
    expect(b!.expectedCost).toBeCloseTo(4 / 0.45)
    expect(b!.stdDev).toBeCloseTo((4 * Math.sqrt(0.55)) / 0.45)
    expect(b!.percentiles).toEqual({ p50: 8, p75: 12, p90: 16, p95: 24 })
    expect(b!.probability).toBeCloseTo(0.45)
    const [chance] = plans(g, 'chance', 6)
    expect(chance!.firstAction).toBe('A')
    expect(chance!.probability).toBeCloseTo(0.6)
    expect(chance!.expectedCost).toBeCloseTo(6)
    expect(chance!.spentToSuccess).toBeNull()
    expect(chance!.curve).toEqual([
      { budget: 0, probability: 0 },
      { budget: 4, probability: 0.45 },
      { budget: 6, probability: 0.6 },
    ])
    expect(plans(g, 'chance', 3)).toHaveLength(0)
  })
  it('encontra alternativas depois de uma compra obrigatória se outra não leva à meta', () => {
    const g = graph([action('comprar', 1, 'decidir'), action('inútil', 0, 'falha')], {
      decidir: [action('x', 2), action('y', 3), action('z', 4)],
      falha: [],
    })
    for (const objective of ['chance', 'cost'] as const) {
      const alternatives = plans(g, objective)
      expect(alternatives.map((a) => a.expectedCost)).toEqual([3, 4, 5])
      expect(alternatives.every((a) => a.firstAction === 'comprar')).toBe(true)
    }
  })
  it('altera ação por saldo e contabiliza visitas por par de estado e ação', () => {
    const strategy = plans(graph(example), 'chance', 10)[0]!
    expect(choose(strategy, 'start', 3)).toBeNull()
    expect(choose(strategy, 'start', 4)).toBe('B')
    expect(choose(strategy, 'start', 6)).toBe('A')
    expect(choose(strategy, 'start', 8)).toBe('B')
    expect(strategy.probability).toBeCloseTo(0.78)
    expect(strategy.expectedCost).toBeCloseTo(4 + 0.55 * 6)
    expect(strategy.usageByAction.start).toEqual({ A: 0.55, B: 1 })
    expect(strategy.usageByState.start).toBeCloseTo(1.55)
    expect(strategy.stdDev).toBeCloseTo(6 * Math.sqrt(0.55 * 0.45))
    expect(choose(strategy, 'win', 10)).toBeNull()
    expect(choose(strategy, 'toString', 10)).toBeNull()
  })
  it('distingue aquisição mais cara, bloqueador, nível e recuperação', () => {
    const g = graph(
      [
        action('nível alto', 1, 'high'),
        action('nível baixo', 1, 'low'),
        action('já preparado', 4, 'ready'),
      ],
      {
        high: [action('rolar', 2, 'win', 0.05, 'high')],
        low: [action('rolar', 2, 'win', 0.25, 'low'), action('bloquear', 4, 'ready')],
        ready: [action('rolar', 1, 'win', 0.5, 'failed')],
        failed: [action('recomprar', 0, 'start'), action('recuperar', 1, 'ready')],
      },
    )
    const [best, second, third] = plans(g, 'cost')
    expect(best!.firstAction).toBe('já preparado')
    expect(best!.policy.failed).toBe('recuperar')
    expect(best!.expectedCost).toBeCloseTo(7)
    expect(best!.usageByAction.ready).toEqual({ rolar: 2 })
    expect(best!.usage.recuperar).toBeCloseTo(1)
    expect(second!.firstAction).toBe('nível baixo')
    expect(second!.policy.low).toBe('bloquear')
    expect(second!.expectedCost).toBeCloseTo(8)
    expect(third!.expectedCost).toBeCloseTo(41)
    g.states.failed!.actions[1]!.cost = 99
    expect(plans(g, 'cost')[0]!.policy.failed).toBe('recomprar')
  })
  it('recalcula quando apenas os preços mudam e examina decisões após compra obrigatória', () => {
    const g = graph([action('comprar', 0.1, 'choice')], { choice: structuredClone(example) })
    for (const objective of ['cost', 'chance'] as const) {
      const winner = plans(g, objective, 6.1)[0]!
      const pick = choose(winner, 'choice', remainingAfter(winner, 6.1, 0.1))
      expect(pick).toBe(objective === 'cost' ? 'B' : 'A')
    }
    g.states.choice!.actions[0]!.cost = 3
    const [first, second] = plans(g, 'cost')
    expect(first!.firstAction).toBe('comprar')
    expect(first!.policy.choice).toBe('A')
    expect(second!.policy.choice).toBe('B')
    expect(first!.expectedCost).toBeCloseTo(3.1 / 0.6)
  })
  it('permite custo por resultado, reservando o pior desfecho no modo chance', () => {
    const g = graph([
      {
        id: 'roll',
        cost: 0.001,
        outcomes: [
          { to: 'win', p: 0.75 },
          { to: 'win', p: 0.25, cost: 0.003 },
        ],
      },
    ])
    expect(plans(g, 'chance', 0.003)).toHaveLength(0)
    const limited = plans(g, 'chance', 0.004)[0]!
    expect(limited.expectedCost).toBeCloseTo(0.00175, 8)
    expect(limited.probability).toBe(1)
    expect(limited.spentToSuccess).toBeCloseTo(0.00175, 8)
    expect(remainingAfter(limited, 0.004, 0.001, 0.003)).toBe(0)
    expect(() => remainingAfter(limited, 0.003, 0.001, 0.003)).toThrow()
    const cost = plans(g, 'cost', 0.001)[0]!
    expect(cost.probability).toBeCloseTo(0.75)
    expect(cost.percentiles).toEqual({ p50: 0.001, p75: 0.001, p90: 0.004, p95: 0.004 })
  })
  it('não usa escolha antes da revelação nem força a continuar depois do sucesso', () => {
    const g = graph([action('revelar', 2, 'X', 0.4, 'Y')], {
      X: [action('escolher x', 0), action('desistir', 0, 'dead')],
      Y: [action('escolher y', 2), action('desistir', 0, 'dead')],
      dead: [],
    })
    const [cheap] = plans(g, 'chance', 2)
    expect(cheap!.probability).toBeCloseTo(0.4)
    expect(cheap!.usage).toEqual({ revelar: 1, 'escolher x': 0.4 })
    const [full] = plans(g, 'cost', 3)
    expect(full!.expectedCost).toBeCloseTo(3.2)
    expect(full!.probability).toBeCloseTo(0.4)
    expect(full!.usageByAction.Y).toEqual({ 'escolher y': 0.6 })
    g.start = 'win'
    for (const objective of ['cost', 'chance'] as const) {
      const done = plans(g, objective, 0)[0]!
      expect(done.probability).toBe(1)
      expect(done.firstAction).toBeNull()
      expect(done.expectedCost).toBe(0)
      expect(done.usage).toEqual({})
    }
  })
  it('evita ciclos sem saída e risco de perda definitiva no custo até o acerto', () => {
    const g = graph([action('risco', 1, 'win', 0.9, 'dead'), action('loop', 0, 'start')], { dead: [] })
    expect(plans(g, 'cost')).toHaveLength(0)
    expect(plans(g, 'chance')[0]!.probability).toBeCloseTo(0.9)
    g.states.start!.actions.push(action('seguro', 9))
    expect(plans(g, 'cost')[0]!.firstAction).toBe('seguro')
    expect(plans(g, 'chance', 8)[0]!.firstAction).toBe('risco')
    expect(plans(g, 'chance', 9)[0]!.firstAction).toBe('seguro')
    const impossible = graph([action('loop', 0, 'start')])
    for (const objective of ['cost', 'chance'] as const) expect(plans(impossible, objective)).toEqual([])
  })
  it('resolve ciclos gratuitos estocásticos com vários estados e laços próprios', () => {
    const g = graph([action('sorteio', 0, 'win', 0.2, 'next')], {
      next: [action('novamente', 0, 'start', 0.5, 'next')],
    })
    for (const objective of ['cost', 'chance'] as const) {
      const result = plans(g, objective, 0)[0]!
      expect(result.expectedCost).toBe(0)
      expect(result.probability).toBeCloseTo(1)
      expect(result.usage.sorteio).toBeCloseTo(5)
      expect(result.usage.novamente).toBeCloseTo(8)
    }
  })
  it('preserva a chance de saída rara em um ciclo com dois estados', () => {
    const p = 1e-16
    const g = graph([action('tentativa', 1, 'next')], { next: [action('confirmar', 1, 'win', p)] })
    const result = solve(g, { objective: 'cost', budget: 6, maxPoints: 8 }).strategies[0]!
    expect(result.expectedCost * p).toBeCloseTo(2, 12)
    expect(result.usage.confirmar! * p).toBeCloseTo(1, 12)
    expect(result.probability / p).toBeCloseTo(3, 12)
  })
  it('reconhece melhoria por ação gratuita de saída rara', () => {
    const g = graph([action('A-pagar', 1), action('B-gratis', 0, 'win', 1e-18)])
    for (const objective of ['cost', 'chance'] as const) {
      const strategy = plans(g, objective, 1)[0]!
      expect(strategy.firstAction).toBe('B-gratis')
      expect(strategy.expectedCost).toBe(0)
      expect(strategy.probability).toBeCloseTo(1)
    }
  })
  it('diferencia custo condicionado de um ciclo gratuito', () => {
    const g = graph([
      {
        id: 'start',
        cost: 0,
        outcomes: [
          { p: 0.5, to: 'start' },
          { p: 0.25, to: 'win', cost: 2 },
          { p: 0.25, to: 'start', cost: 1 },
        ],
      },
    ])
    expect(plans(g, 'chance', 2)[0]!.probability).toBeCloseTo(0.5)
    expect(plans(g, 'chance', 3)[0]!.probability).toBeCloseTo(0.75)
    expect(plans(g, 'cost', 3)[0]!.expectedCost).toBeCloseTo(3)
    expect(plans(g, 'cost', 3)[0]!.probability).toBeCloseTo(0.75)
  })
  it('conserva valores fracionários e informa o limite de resolução', () => {
    const g = graph([action('x', 0.1, 'mid')], { mid: [action('y', 0.2)] })
    expect(plans(g, 'chance', 0.2999999999)).toHaveLength(0)
    const strategy = plans(g, 'chance', 0.3)[0]!
    expect(strategy.probability).toBe(1)
    expect(choose(strategy, 'mid', 0.3 - 0.1)).toBe('y')
    expect(remainingAfter(strategy, 0.3, 0.1)).toBe(0.2)
    const tiny = solve(graph([action('ex', 1e-11)]), { objective: 'chance', budget: 1 })
    expect(tiny.warnings.join(' ')).toContain('arredondados')
    expect(tiny.strategies[0]!.optimal).toBe(false)
  })
  it('não perde precisão de preços quando o orçamento passa de dez mil ex', () => {
    const g = graph([action('x', 0.1234567891, 'mid')], { mid: [action('y', 9999.8765432109)] })
    for (const budget of [10000, 10000.0000000001, 50000, 50000.000000001, 1e9]) {
      const r = solve(g, { objective: 'chance', budget })
      const strategy = r.strategies[0]!
      expect(strategy.probability).toBe(1)
      expect(
        remainingAfter(
          strategy,
          remainingAfter(strategy, strategy.effectiveBudget, 0.1234567891),
          9999.8765432109,
        ),
      ).toBeCloseTo(strategy.effectiveBudget - 10000, 9)
      if (budget > 50000) expect(r.warnings.join(' ')).toContain('saldo efetivo')
    }
  })
  it('mantém a última política verificável quando uma cauda deixa de ser representável', () => {
    const g = graph([action('repetir', 0.001, 'win', 0.1)])
    const r = solve(g, { objective: 'chance', budget: 1000 })
    const s = r.strategies[0]!
    expect(s.probability).toBeCloseTo(1)
    expect(s.spentToSuccess).toBeNull()
    expect(s.expectedCost).toBeCloseTo(0.01)
    expect(s.effectiveBudget).toBeLessThan(1000)
    expect(s.optimal).toBe(false)
    expect(r.warnings.join(' ')).toContain('último ponto')
  })
  it('registra ausência de certificação quando a análise do saldo é truncada', () => {
    const result = solve(graph([action('x', 1, 'win', 0.1)]), {
      objective: 'chance',
      budget: 30,
      maxPoints: 3,
    })
    expect(result.warnings.join(' ')).toContain('Limite')
    expect(result.strategies[0]!.optimal).toBe(false)
    expect(result.strategies[0]!.effectiveBudget).toBe(2)
    expect(result.strategies[0]!.probability).toBeCloseTo(0.19)
  })
  it('trata os identificadores como dados e rejeita grafos malformados', () => {
    const g = graph([action('__proto__', 1)])
    expect(plans(g, 'cost')[0]!.usage['__proto__']).toBe(1)
    for (const invalid of [
      graph([action('x', 1, 'missing')]),
      graph([action('x', -1)]),
      graph([action('x', NaN)]),
      graph([action('x', 1), action('x', 2)]),
      graph([{ id: 'x', cost: 1, outcomes: [] }]),
      graph([{ id: 'x', cost: 1, outcomes: [{ to: 'win', p: 0.1 }] }]),
    ]) {
      expect(() => plans(invalid, 'chance')).toThrow()
    }
  })
  it('preserva valor sob permutação e monotonicidade ao aumentar o saldo', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 1, max: 8 }), fc.integer({ min: 1, max: 100 })), {
          minLength: 1,
          maxLength: 5,
        }),
        fc.nat({ max: 40 }),
        (values, b) => {
          const actions = values.map(([cost, p], i) => action(String(i), cost, 'win', p / 100))
          const g = graph(actions)
          const inv = graph(actions.toReversed())
          const c = plans(g, 'cost', b)[0]!
          expect(c.expectedCost).toBeCloseTo(Math.min(...values.map(([cost, p]) => (100 * cost) / p)), 8)
          expect(c).toEqual(plans(inv, 'cost', b)[0])
          const chance = plans(g, 'chance', b)[0]
          expect(chance).toEqual(plans(inv, 'chance', b)[0])
          const p = chance?.probability ?? 0
          expect(chance?.expectedCost ?? 0).toBeLessThanOrEqual(b + 1e-8)
          expect(p).toBeGreaterThanOrEqual(0)
          expect(p).toBeLessThanOrEqual(1)
          expect(plans(g, 'chance', b + 1)[0]?.probability ?? 0).toBeGreaterThanOrEqual(p - 1e-10)
        },
      ),
      { numRuns: 60, seed: 412 },
    )
  })
})
