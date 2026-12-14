import {
  usageRecords,
  type Meter,
  type Model,
  type Move,
  type Objective,
  type Strategy,
} from './model.js'

// Dijkstra com várias metas no grafo reverso. Cada predecessor recebe a ação
// que o leva a uma distância já fechada, inclusive quando a ação é gratuita.
export function shortest(
  model: Model,
  meter: Meter,
  objective: Objective,
  original: boolean,
): Strategy | undefined {
  const { states, start, ticks, scale } = model
  const incoming = states.map(() => [] as { from: number; move: Move }[])
  const path = states.map(() => undefined as Move | undefined)
  const distance = states.map((s) => (s.goal ? 0 : Infinity))
  const closed = states.map(() => false)
  states.forEach((s, from) => {
    for (const move of s.moves) incoming[move.edges[0]!.to]!.push({ from, move })
  })
  meter.spend(model.size)
  while (true) {
    let closest = -1
    let best = Infinity
    meter.spend(states.length)
    for (let i = 0; i < states.length; i++) {
      if (!closed[i] && distance[i]! < best) {
        best = distance[i]!
        closest = i
      }
    }
    if (closest === -1) break
    closed[closest] = true
    meter.states++
    for (const { from, move } of incoming[closest]!) {
      if (closed[from]) continue
      const next = best + move.required
      if (next < distance[from]!) {
        distance[from] = next
        path[from] = move
      }
    }
  }
  const total = distance[start]!
  if (!Number.isFinite(total) || (objective === 'chance' && total > ticks)) return
  const cost = total / scale
  const budget = ticks / scale
  const probability = Number(total <= ticks)
  const curve = [{ budget: 0, probability: Number(total === 0) }]
  if (total > 0 && total < ticks) curve.push({ budget: cost, probability: 1 })
  if (ticks > 0) curve.push({ budget, probability })
  const visits = states.map(() => new Map<string, number>())
  let node = start
  while (path[node]) {
    const m = path[node]!
    visits[node]!.set(m.id, 1)
    node = m.edges[0]!.to
  }
  return {
    objective,
    optimal: original,
    firstAction: path[start]?.id ?? null,
    expectedCost: cost,
    spentToSuccess: cost,
    probability,
    effectiveBudget: budget,
    budgetScale: scale,
    curve,
    policy:
      objective === 'cost'
        ? Object.fromEntries(path.flatMap((m, i) => (m ? [[states[i]!.id, m.id]] : [])))
        : {},
    budgetPolicy:
      objective === 'chance'
        ? Object.fromEntries(
            path.map((m, i) => [
              states[i]!.id,
              m && distance[i]! <= ticks ? [{ from: distance[i]! / scale, action: m.id }] : [],
            ]),
          )
        : {},
    ...usageRecords(states, visits),
    stdDev: 0,
    percentiles: { p50: cost, p75: cost, p90: cost, p95: cost },
  }
}
