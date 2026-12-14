import { assertDistribution, sum } from '../probability-engine/index.js'

export interface Outcome {
  to: string
  p: number
  /** Despesa adicional obrigatória se este resultado ocorrer. */
  cost?: number
}
export interface Action {
  id: string
  cost: number
  outcomes: Outcome[]
}
export interface Graph {
  start: string
  states: Record<string, { goal?: boolean; actions: Action[] }>
}
export type Objective = 'cost' | 'chance'
export interface SolveOptions {
  objective: Objective
  budget: number
  maxStrategies?: number
  /** Máximo de saldos distintos avaliados por estratégia. */
  maxPoints?: number
}
export type Breakpoint = { from: number; action: string }
export type CurvePoint = { budget: number; probability: number }
export interface Strategy {
  objective: Objective
  firstAction: string | null
  /** Custo até o sucesso (cost) ou até sucesso/parada com o saldo dado (chance). */
  expectedCost: number
  spentToSuccess: number | null
  probability: number
  effectiveBudget: number
  budgetScale: number
  curve: CurvePoint[]
  policy: Record<string, string>
  budgetPolicy: Record<string, Breakpoint[]>
  usage: Record<string, number>
  usageByState: Record<string, number>
  usageByAction: Record<string, Record<string, number>>
  stdDev: number | null
  percentiles: Record<'p50' | 'p75' | 'p90' | 'p95', number | null>
  optimal: boolean
}
export interface SolveResult {
  strategies: Strategy[]
  warnings: string[]
  statesEvaluated: number
}

export const LIMITS = { states: 500, outcomes: 5_000, strategies: 8, points: 20_000, work: 25_000_000 }
export class LimitError extends Error {}
export class Meter {
  work = 0
  states = 0
  warnings = new Set<string>()
  spend(n: number) {
    this.work += n
    if (this.work > LIMITS.work) throw new LimitError('Limite de operações atingido.')
  }
}
export interface Edge {
  to: number
  p: number
  cost: number
  ticks: number
}
export interface Move {
  id: string
  edges: Edge[]
  required: number
}
export interface State {
  id: string
  goal: boolean
  moves: Move[]
}
export interface Model {
  states: State[]
  start: number
  ticks: number
  scale: number
  size: number
  rounded: boolean
  capped: boolean
}
export type Policy = (Move | undefined)[]

function cost(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 1e12)
    throw new RangeError('O custo e o saldo devem estar entre 0 e 10¹² ex.')
  return value
}

function exactInteger(x: number) {
  return Math.abs(Math.round(x) - x) <= 4 * Number.EPSILON * x
}

export function priceTicks(x: number) {
  return exactInteger(x) ? Math.round(x) : Math.ceil(x)
}

export function balanceTicks(x: number) {
  return exactInteger(x) ? Math.round(x) : Math.floor(x)
}

export function compile(graph: Graph, budget: number): Model {
  cost(budget)
  const ids = Object.keys(graph.states).sort()
  if (ids.length > LIMITS.states) throw new RangeError('Limite de 500 estados excedido.')
  const positions = new Map(ids.map((id, i) => [id, i]))
  if (!positions.has(graph.start)) throw new RangeError('Estado inicial inexistente.')
  let size = ids.length
  let maximum = 0
  const states = ids.map((id) => {
    const { goal, actions } = graph.states[id]!
    if (!id || !Array.isArray(actions) || (goal !== undefined && typeof goal !== 'boolean'))
      throw new RangeError('Estado inválido.')
    const seen = new Set<string>()
    const moves = actions.map((action) => {
      if (!action.id || typeof action.id !== 'string' || seen.has(action.id))
        throw new RangeError('Ação sem identificador único no estado.')
      seen.add(action.id)
      size += action.outcomes.length
      if (size - ids.length > LIMITS.outcomes)
        throw new RangeError('Limite de 5.000 resultados excedido.')
      assertDistribution(action.outcomes)
      const total = sum(action.outcomes.map((o) => o.p))
      const edges = action.outcomes
        .map((o) => {
          const to = positions.get(o.to)
          if (to === undefined) throw new RangeError('Resultado aponta para estado inexistente.')
          const price = cost(cost(action.cost) + cost(o.cost === undefined ? 0 : o.cost))
          maximum = Math.max(maximum, price)
          return { to, cost: price, p: o.p / total, ticks: 0 }
        })
        .filter((o) => o.p > 0)
      edges.sort((a, b) => a.to - b.to || a.cost - b.cost || a.p - b.p)
      return { id: action.id, edges, required: 0 }
    })
    moves.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    return { id, goal: goal === true, moves: goal ? [] : moves }
  })
  // Valores inteiros apenas para os limiares de saldo. O custo esperado usa o preço original.
  // Mudar o saldo não pode alterar o preço do mesmo caminho. A escala inicial
  // depende só das arestas. Em saldos grandes removemos apenas zeros decimais
  // comuns a todos os débitos, ou limitamos o horizonte de modo explícito.
  const ceiling = 5e14
  let scale = 1e10
  while (maximum * scale > 1e14) scale /= 10
  while (
    scale > 1 &&
    budget * scale > ceiling &&
    states.every((s) => s.moves.every((m) => m.edges.every((e) => exactInteger(e.cost * (scale / 10)))))
  )
    scale /= 10
  let rounded = false
  for (const state of states) {
    for (const move of state.moves) {
      for (const edge of move.edges) {
        const x = edge.cost * scale
        if (!exactInteger(x)) rounded = true
        edge.ticks = priceTicks(x)
        move.required = Math.max(move.required, edge.ticks)
      }
    }
  }
  const raw = budget * scale
  const capped = balanceTicks(raw) > ceiling
  const ticks = Math.min(ceiling, balanceTicks(raw))
  return { states, start: positions.get(graph.start)!, ticks, scale, size, rounded, capped }
}

// Depois da validação integral, descarte estados sem caminho a partir da
// entrada (por exemplo, um item cuja aquisição não tem preço). Para a curva
// de uma política fixa, mantenha só os débitos e destinos que ela visita.
export function reachable(model: Model, policy?: Policy): Model {
  const keep = new Set([model.start])
  const moves = (i: number) => (!policy ? model.states[i]!.moves : policy[i] ? [policy[i]!] : [])
  for (const i of keep) {
    for (const move of moves(i)) for (const edge of move.edges) keep.add(edge.to)
  }
  if (!policy && keep.size === model.states.length) return model
  const ids = [...keep].sort((a, b) => a - b)
  const positions = new Map(ids.map((id, index) => [id, index]))
  let size = ids.length
  const states = ids.map((i) => ({
    ...model.states[i]!,
    moves: moves(i).map((move) => {
      size += move.edges.length
      return { ...move, edges: move.edges.map((e) => ({ ...e, to: positions.get(e.to)! })) }
    }),
  }))
  return { ...model, start: positions.get(model.start)!, size, states }
}

export function smaller(a: number, b: number) {
  return a < b && b - a > 64 * Number.EPSILON * Math.max(Math.abs(a), Math.abs(b))
}

export function clampProbability(x: number) {
  if (!Number.isFinite(x) || x > 1 + 1e-8 || x < -1e-8)
    throw new LimitError('Precisão insuficiente para determinar a probabilidade.')
  return Math.max(0, Math.min(1, x))
}

export function usageRecords(states: State[], visits: Map<string, number>[]) {
  const totals = new Map<string, number>()
  const usageByState = new Map<string, number>()
  const usageByAction = new Map<string, Record<string, number>>()
  visits.forEach((actions, i) => {
    if (!actions.size) return
    const id = states[i]!.id
    usageByState.set(id, sum(actions.values()))
    usageByAction.set(id, Object.fromEntries(actions))
    for (const [action, n] of actions) totals.set(action, (totals.get(action) ?? 0) + n)
  })
  return {
    usageByState: Object.fromEntries(usageByState),
    usageByAction: Object.fromEntries(usageByAction),
    usage: Object.fromEntries(totals),
  }
}
