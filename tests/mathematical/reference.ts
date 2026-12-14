/**
 * Oráculo sintético sem imports executáveis dos motores. Há dois estados
 * transitórios (x, y), vitória w e ações com pesos inteiros somando quatro.
 */
import type { Action, Graph, Strategy } from '../../packages/optimization-engine/index.js'

export const levels = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const

export function scenarios(): Graph[] {
  let cursor = 623
  function next(max: number) {
    cursor = (Math.imul(cursor, 1664525) + 1013904223) >>> 0
    return (cursor >>> 10) % max
  }
  function roll(id: string): Action {
    const win = 1 + next(3)
    const x = next(5 - win)
    const y = 4 - win - x
    return {
      id,
      cost: 1 + next(4),
      outcomes: [
        { to: 'x', p: x / 4, cost: next(2) },
        { to: 'y', p: y / 4, cost: next(2) },
        { to: 'w', p: win / 4, cost: next(2) },
      ].filter((outcome) => outcome.p > 0),
    }
  }
  return Array.from({ length: 80 }, () => ({
    start: 'x',
    states: {
      x: { actions: [roll('xa'), roll('xb')] },
      y: { actions: [roll('ya'), roll('yb')] },
      w: { goal: true, actions: [] },
    },
  }))
}

/** Enumera as quatro políticas, usa a regra de Cramer por inteiros e
 * calcula os dois primeiros momentos da soma de custos de cada política.
 * Cada escolha dá pelo menos 1/4 de chance de sair, então todas são próprias.
 */
export function policyMoments(x: Action, y: Action) {
  function row(m: Action) {
    return m.outcomes.reduce(
      (r, o) => {
        const weight = o.p * 4
        if (o.to === 'x') r.x += weight
        if (o.to === 'y') r.y += weight
        r.c += (m.cost + (o.cost ?? 0)) * weight
        return r
      },
      { x: 0, y: 0, c: 0 },
    )
  }
  const u = row(x)
  const v = row(y)
  const den = (4 - u.x) * (4 - v.y) - u.y * v.x
  const numX = (4 - v.y) * u.c + u.y * v.c
  const numY = (4 - u.x) * v.c + v.x * u.c
  function rhs(m: Action) {
    return m.outcomes.reduce((total, o) => {
      const z = m.cost + (o.cost ?? 0)
      const continuation = o.to === 'x' ? numX : o.to === 'y' ? numY : 0
      return total + o.p * 4 * (z * z * den + 2 * z * continuation)
    }, 0)
  }
  const numSecond = (4 - v.y) * rhs(x) + u.y * rhs(y)
  const sd = Math.sqrt(numSecond - numX * numX) / den
  return { expected: numX / den, sd, xUses: (4 * (4 - v.y)) / den, yUses: (4 * u.y) / den }
}

export function leastMean(g: Graph) {
  return Math.min(
    ...g.states.x!.actions.flatMap((x) => g.states.y!.actions.map((y) => policyMoments(x, y).expected)),
  )
}

/** Enumera as árvores de escolha sem cache. A capacidade de cada folha
 * está expressa em sequências de lançamentos de dado de quatro faces.
 * O orçamento é inteiro, cada aresta consome no mínimo uma unidade.
 */
export function brute(g: Graph, b: number) {
  function count(s: string, balance: number): number {
    if (s === 'w') return 4 ** balance
    let best = 0
    for (const m of g.states[s]!.actions) {
      if (m.outcomes.some((o) => m.cost + (o.cost ?? 0) > balance)) continue
      let wins = 0
      for (const o of m.outcomes) {
        const paid = m.cost + (o.cost ?? 0)
        wins += o.p * 4 ** paid * count(o.to, balance - paid)
      }
      best = Math.max(wins, best)
    }
    return best
  }
  return count(g.start, b) / 4 ** b
}

/** Reproduz a política retornada sem usar escolhedor ou funções de saldo do motor. */
export function replay(g: Graph, plan: Strategy, budget: number) {
  const distribution = new Map<number, number>()
  const usage = new Map<string, number>()
  let hit = 0
  function go(s: string, remaining: number, mass: number) {
    const id = plan.budgetPolicy[s]?.filter((entry) => entry.from <= remaining).at(-1)?.action
    if (!id || s === 'w') {
      if (s === 'w') hit += mass
      const spent = budget - remaining
      distribution.set(spent, (distribution.get(spent) ?? 0) + mass)
      return
    }
    const chosen = g.states[s]!.actions.find((m) => m.id === id)!
    usage.set(id, (usage.get(id) ?? 0) + mass)
    for (const edge of chosen.outcomes) {
      const balance = remaining - chosen.cost - (edge.cost ?? 0)
      if (balance < 0) throw new Error('Política com saldo negativo')
      go(edge.to, balance, mass * edge.p)
    }
  }
  go(g.start, budget, 1)
  const amounts = [...distribution.entries()].sort((a, b) => a[0] - b[0])
  function quantile(q: number) {
    for (const [v, p] of amounts) {
      q -= p
      if (q <= 0) return v
    }
    throw new Error('Distribuição sem massa suficiente')
  }
  const mean = amounts.reduce((s, [c, p]) => s + c * p, 0)
  const second = amounts.reduce((s, [c, p]) => s + c * c * p, 0)
  return {
    total: amounts.reduce((s, [, p]) => s + p, 0),
    hit,
    mean,
    sd: Math.sqrt(second - mean ** 2),
    quantiles: { p50: quantile(0.5), p75: quantile(0.75), p90: quantile(0.9), p95: quantile(0.95) },
    usage: Object.fromEntries(usage),
  }
}
