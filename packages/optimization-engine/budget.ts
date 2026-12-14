import { linear } from './linear.js'
import {
  clampProbability,
  LimitError,
  LIMITS,
  smaller,
  usageRecords,
  type CurvePoint,
  type Meter,
  type Model,
  type Move,
  type Policy,
  type Strategy,
} from './model.js'

// Fila ordenada de limiares de saldo, sem alocar uma tabela para cada fração de ex.
class Thresholds {
  private heap: number[] = []
  private queued = new Set<number>()
  constructor(private direction: 1 | -1) {}
  push(n: number) {
    if (this.queued.has(n)) return
    this.queued.add(n)
    const x = this.direction * n
    let i = this.heap.length
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.heap[parent]! <= x) break
      this.heap[i] = this.heap[parent]!
      i = parent
    }
    this.heap[i] = x
  }
  pop(): number | undefined {
    if (!this.heap.length) return
    const n = this.heap[0]! * this.direction
    this.queued.delete(n)
    const x = this.heap.pop()!
    if (this.heap.length) {
      let i = 0
      while (2 * i + 1 < this.heap.length) {
        let child = 2 * i + 1
        if (this.heap[child + 1] !== undefined && this.heap[child + 1]! < this.heap[child]!) child++
        if (this.heap[child]! >= x) break
        this.heap[i] = this.heap[child]!
        i = child
      }
      this.heap[i] = x
    }
    return n
  }
}

interface Slice {
  at: number
  p: number
  spend: number
  move?: Move
}

function lookup(history: Slice[], at: number): Slice | undefined {
  let lo = 0
  let hi = history.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (history[mid]!.at <= at) lo = mid + 1
    else hi = mid
  }
  return history[lo - 1]
}

function bestAt(
  model: Model,
  meter: Meter,
  history: Slice[][],
  at: number,
  current: Policy,
  fixed: boolean,
  hasFree: boolean,
) {
  const { states } = model
  const known = new Map<Move, { p: number; spend: number }>()
  states.forEach((s, i) => {
    for (const m of s.moves) {
      if (fixed ? current[i] !== m : at < m.required) continue
      let p = 0
      let spend = 0
      for (const e of m.edges) {
        if (!e.ticks || e.ticks > at) continue
        const child = lookup(history[e.to]!, at - e.ticks)
        p += e.p * (child?.p ?? 0)
        if (!fixed) spend += e.p * (e.cost + (child?.spend ?? 0))
      }
      known.set(m, { p, spend })
    }
  })
  // Apenas as arestas gratuitas permanecem dentro do mesmo saldo.
  // A política anterior ainda é própria e viável quando o saldo aumenta.
  while (true) {
    meter.spend(model.size)
    meter.states += states.length
    const baseP = states.map((s, i) => (s.goal ? 1 : (known.get(current[i]!)?.p ?? 0)))
    const baseC = states.map((_, i) => known.get(current[i]!)?.spend ?? 0)
    const [ps, cs] = hasFree ? linear(current, [baseP, baseC], meter, true) : [baseP, baseC]
    if (fixed) return { ps: ps!, cs: cs! }
    let changed = false
    states.forEach((s, i) => {
      if (s.goal) return
      let best = ps![i]!
      let cost = cs![i]!
      for (const m of s.moves) {
        if (m === current[i] || !known.has(m)) continue
        let { p, spend } = known.get(m)!
        if (hasFree) {
          let exit = 0
          for (const e of m.edges) {
            if (!e.ticks && e.to === i) continue
            exit += e.p
            if (e.ticks) continue
            p += e.p * ps![e.to]!
            spend += e.p * cs![e.to]!
          }
          if (!exit) continue
          p /= exit
          spend /= exit
        }
        if (smaller(best, p) || (p === best && p > 0 && smaller(spend, cost))) {
          current[i] = m
          cost = spend
          best = p
          changed = true
        }
      }
      if (!hasFree) {
        ps![i] = best
        cs![i] = cost
      }
    })
    if (!changed || !hasFree) return { ps: ps!, cs: cs! }
  }
}

export function budgetValues(
  model: Model,
  meter: Meter,
  maxPoints: number,
  fixedPolicy?: Policy,
  expectedCost?: number,
) {
  const { states, start, scale, ticks } = model
  const history: Slice[][] = states.map(() => [])
  const current: Policy = fixedPolicy ?? states.map(() => undefined)
  const fixed = !!fixedPolicy
  const incoming = states.map(() => new Set<number>())
  const queue = new Thresholds(1)
  // A desigualdade de Markov limita o horizonte de 95% para o custo de uma política própria.
  const horizon = fixed
    ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(ticks, Math.ceil((expectedCost ?? 0) * 20 * scale)))
    : ticks
  queue.push(0)
  let hasFree = false
  states.forEach((s, i) => {
    for (const m of s.moves) {
      if (fixed && m !== current[i]) continue
      if (!fixed && m.required <= horizon) queue.push(m.required)
      for (const e of m.edges) {
        if (e.ticks) incoming[e.to]!.add(e.ticks)
        else hasFree = true
      }
    }
  })
  let points = 0
  let effective = ticks
  let at: number | undefined
  let previous = 0
  let changes = 0
  while ((at = queue.pop()) !== undefined) {
    if (at > ticks && (history[start]!.at(-1)?.p ?? 0) >= 0.95) break
    if (
      points++ >= maxPoints ||
      changes > 400_000 ||
      (previous > 0 && meter.work > 0.65 * LIMITS.work)
    ) {
      if (at <= ticks) {
        effective = previous
        meter.warnings.add(
          'Limite de saldos atingido. A curva cobre apenas o orçamento efetivo informado.',
        )
      }
      break
    }
    const { ps, cs } = bestAt(model, meter, history, at, current, fixed, hasFree)
    for (let i = 0; i < states.length; i++) {
      const old = history[i]!.at(-1)
      const p = clampProbability(ps[i]!)
      const spend = cs[i]!
      if (old && old.p === p && old.spend === spend && old.move === current[i]) continue
      history[i]!.push({ at, p, spend, move: current[i] })
      changes++
      for (const price of incoming[i]!) {
        if (price <= horizon - at) queue.push(at + price)
      }
    }
    previous = at
  }
  const value = lookup(history[start]!, effective)!
  const curve = history[start]!.filter((s) => s.at <= effective).map((s) => ({
    budget: s.at / scale,
    probability: s.p,
  }))
  const last = { budget: effective / scale, probability: value.p }
  if (curve.at(-1)?.budget !== last.budget) curve.push(last)
  const percentiles = quantiles(history[start]!.map((s) => ({ budget: s.at / scale, probability: s.p })))
  return { value, history, effective, curve: thin(curve), percentiles, hasFree, previous }
}

function thin(points: CurvePoint[]) {
  if (points.length <= 81) return points
  return Array.from({ length: 81 }, (_, i) => points[Math.round((i * (points.length - 1)) / 80)]!)
}

function quantiles(points: CurvePoint[]): Strategy['percentiles'] {
  const crossing = (q: number) => points.find((x) => x.probability >= q)?.budget ?? null
  return { p50: crossing(0.5), p75: crossing(0.75), p90: crossing(0.9), p95: crossing(0.95) }
}

export class FlowLimit extends LimitError {}

// Percurso adjunto em ordem decrescente de saldo. A massa de cada saldo inicial
// é propagada pela política escolhida, sem multiplicar probabilidades marginais.
export function budgetMetrics(
  model: Model,
  meter: Meter,
  solved: ReturnType<typeof budgetValues>,
  maxPoints: number,
) {
  const { states, start, scale } = model
  const { history, effective, hasFree } = solved
  const balances = new Thresholds(-1)
  const pending = new Map<number, number[]>()
  const visits = states.map(() => new Map<string, number>())
  const budgetPolicy = Object.fromEntries(
    states.map((s, i) => {
      let prev: string | undefined
      const points = history[i]!.flatMap((cell) => {
        if (!cell.move || cell.move.id === prev) return []
        prev = cell.move.id
        return [{ from: cell.at / scale, action: prev }]
      })
      return [s.id, points]
    }),
  )
  function add(at: number, to: number, p: number) {
    if (!pending.has(at)) {
      if ((pending.size + 1) * states.length > 500_000)
        throw new LimitError('Limite de memória da distribuição de gastos atingido.')
      pending.set(
        at,
        states.map(() => 0),
      )
      balances.push(at)
    }
    const mass = pending.get(at)!
    mass[to] = mass[to]! + p
  }
  add(effective, start, 1)
  let at: number | undefined
  let steps = 0
  let total = 0
  let failed = false
  let variance = 0
  const cumulative: CurvePoint[] = []
  while ((at = balances.pop()) !== undefined) {
    if (++steps > maxPoints * 2) throw new FlowLimit('Limite de saldos para o consumo médio atingido.')
    meter.spend(model.size)
    const input = pending.get(at)!
    pending.delete(at)
    const policy = history.map((h) => lookup(h, at!)?.move)
    const flow = hasFree ? linear(policy, [input], meter, true, true)[0]! : input
    const spent = (effective - at) / scale
    for (let i = 0; i < states.length; i++) {
      const mass = flow[i]!
      if (!mass) continue
      const m = policy[i]
      if (!m) {
        total += mass
        if (!states[i]!.goal) failed = true
        variance += mass * (spent - solved.value.spend) ** 2
        continue
      }
      visits[i]!.set(m.id, (visits[i]!.get(m.id) ?? 0) + mass)
      for (const e of m.edges) {
        if (!e.ticks) continue
        const routed = mass * e.p
        if (routed < 2 ** -1022) throw new FlowLimit('Massa abaixo da precisão disponível.')
        add(at - e.ticks, e.to, routed)
      }
    }
    if (total > (cumulative.at(-1)?.probability ?? 0))
      cumulative.push({
        budget: spent,
        probability: clampProbability(total),
      })
  }
  if (Math.abs(total - 1) > 1e-8) throw new LimitError('A massa de término não pôde ser validada.')
  return {
    budgetPolicy,
    stdDev: model.rounded ? null : Math.sqrt(variance),
    failed,
    percentiles: quantiles(cumulative),
    ...usageRecords(states, visits),
  }
}
