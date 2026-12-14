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

// A margem precisa considerar as parcelas *antes* de subtrair os dois valores.
// Com reinício frequente, uma diferença da ordem de um ulp no custo de compra
// bastaria para alternar indefinidamente entre duas bases equivalentes.
function advantage(move: Move, i: number, values: number[], scales = values) {
  let total = 0
  let magnitude = 0
  for (const e of move.edges) {
    total += e.p * (e.cost + (values[e.to]! - values[i]!))
    // Num laço próprio a diferença é zero exato, mesmo se a saída for raríssima.
    magnitude += e.p * (e.cost + (e.to === i ? 0 : scales[e.to]! + scales[i]!))
  }
  if (Math.abs(total) > 64 * Number.EPSILON * magnitude) return total
}

// Se o gasto de UMA tentativa for pequeno perto da média até acertar, trocar a
// origem dos valores evita perder uma melhoria real de preço. Interrompa o
// processo ao voltar ao estado r. Então V(i)-V(r) = E[gasto até parar | i]
//                                  - P(meta antes de r | i) V(r).
function relativeValues(model: Model, policy: Policy, rhs: number[], costs: number[], meter: Meter) {
  const incoming = model.states.map(() => 0)
  policy.forEach((m, i) => {
    for (const e of m?.edges ?? [])
      if (e.to !== i && policy[e.to]) incoming[e.to] = incoming[e.to]! + e.p
  })
  const r = incoming.reduce((best, n, i) => (n > incoming[best]! ? i : best), model.start)
  const stopped = policy.slice()
  stopped[r] = undefined
  const spending = rhs.slice()
  spending[r] = 0
  const success = model.states.map((s) => Number(s.goal))
  const [paid, won] = linear(stopped, [spending, success], meter)
  const values = paid!.map((v, i) => v - won![i]! * costs[r]!)
  const scales = paid!.map((v, i) => v + won![i]! * costs[r]!)
  return { values, scales }
}

export function expected(model: Model, meter: Meter) {
  const { states, start } = model
  const initial = proper(model, meter)
  if (!initial.safe[start]) return undefined
  let policy = initial.policy
  let costs: number[]
  while (true) {
    meter.spend(model.size)
    meter.states += states.length
    const rhs = policy.map((m) => m?.edges.reduce((v, e) => v + e.p * e.cost, 0) ?? 0)
    costs = linear(policy, [rhs], meter)[0]!
    const next = policy.slice()
    let shifted: ReturnType<typeof relativeValues> | undefined
    let changed = false
    states.forEach((s, i) => {
      if (!policy[i]) return
      let best = 0
      for (const m of s.moves) {
        if (m === policy[i] || m.edges.some((e) => !initial.safe[e.to])) continue
        let v = advantage(m, i, costs)
        if (v === undefined) {
          shifted ??= relativeValues(model, policy, rhs, costs, meter)
          v = advantage(m, i, shifted.values, shifted.scales) ?? 0
        }
        // Empates mantêm a testemunha própria. Uma troca neutra poderia induzir um ciclo gratuito.
        if (v < best) {
          best = v
          next[i] = m
          changed = true
        }
      }
    })
    if (!changed) break
    policy = next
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
