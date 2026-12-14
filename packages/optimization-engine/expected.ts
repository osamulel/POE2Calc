import { linear } from './linear.js'
import { usageRecords, type Meter, type Model, type Move, type Policy } from './model.js'

// Ponto fixo aninhado. Cada ação testemunha fica na região segura e tem um sucessor
// com grau estritamente menor, o que exclui classes fechadas longe das metas.
function proper(model: Model, meter: Meter) {
  const { states } = model
  let safe = states.map(() => true)
  while (true) {
    const reached = states.map((s) => s.goal)
    const policy: Policy = states.map(() => undefined)
    let changed = true
    while (changed) {
      changed = false
      meter.spend(model.size)
      states.forEach((s, i) => {
        if (!safe[i] || reached[i]) return
        const choice = s.moves.find(
          (m) => m.edges.every((e) => safe[e.to]) && m.edges.some((e) => reached[e.to]),
        )
        if (choice) {
          reached[i] = true
          policy[i] = choice
          changed = true
        }
      })
    }
    if (reached.every((v, i) => v === safe[i])) return { safe, policy }
    safe = reached
  }
}

function advantage(move: Move, costs: number[], i: number) {
  let total = 0
  let magnitude = 0
  for (const e of move.edges) {
    const delta = e.p * (e.cost + (costs[e.to]! - costs[i]!))
    total += delta
    magnitude += Math.abs(delta)
  }
  return Math.abs(total) <= 64 * Number.EPSILON * magnitude ? 0 : total
}

export function expected(model: Model, meter: Meter) {
  const { states, start } = model
  const { safe, policy } = proper(model, meter)
  if (!safe[start]) return undefined
  let costs: number[]
  while (true) {
    meter.spend(model.size)
    meter.states += states.length
    const rhs = policy.map((m) => m?.edges.reduce((v, e) => v + e.p * e.cost, 0) ?? 0)
    costs = linear(policy, [rhs], meter)[0]!
    let changed = false
    states.forEach((s, i) => {
      if (!policy[i]) return
      let best = 0
      for (const m of s.moves) {
        if (m === policy[i] || m.edges.some((e) => !safe[e.to])) continue
        const v = advantage(m, costs, i)
        // Empates mantêm a testemunha própria. Uma troca neutra poderia induzir um ciclo gratuito.
        if (v < best) {
          best = v
          policy[i] = m
          changed = true
        }
      }
    })
    if (!changed) break
  }
  const unit = states.map((_, i) => (i === start ? 1 : 0))
  const flow = linear(policy, [unit], meter, false, true)[0]!
  const visits = states.map(() => new Map<string, number>())
  let variance = 0
  policy.forEach((m, i) => {
    if (!m || !flow[i]) return
    visits[i]!.set(m.id, flow[i]!)
    // Variância condicional acumulada, sem subtração de dois segundos momentos grandes.
    for (const e of m.edges) variance += flow[i]! * e.p * (e.cost + costs[e.to]! - costs[i]!) ** 2
  })
  return { policy, costs, stdDev: Math.sqrt(variance), ...usageRecords(states, visits) }
}
