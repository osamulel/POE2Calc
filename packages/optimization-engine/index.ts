import { budgetMetrics, budgetValues, FlowLimit } from './budget.js'
import { shortest } from './deterministic.js'
import { expected } from './expected.js'
import {
  balanceTicks,
  priceTicks,
  compile,
  reachable,
  LIMITS,
  LimitError,
  Meter,
  type Graph,
  type Model,
  type SolveOptions,
  type SolveResult,
  type Strategy,
} from './model.js'

export type {
  Action,
  Breakpoint,
  CurvePoint,
  Graph,
  Objective,
  Outcome,
  SolveOptions,
  SolveResult,
  Strategy,
} from './model.js'
export { LIMITS } from './model.js'
export type ExecutionPolicy = Pick<
  Strategy,
  'objective' | 'budgetScale' | 'effectiveBudget' | 'policy' | 'budgetPolicy'
>

/** Mesmo débito conservador aplicado pela programação dinâmica. */
export function remainingAfter(strategy: ExecutionPolicy, budget: number, cost: number, additional = 0) {
  if (![budget, cost, additional].every((x) => Number.isFinite(x) && x >= 0))
    throw new RangeError('Saldo ou custo inválido.')
  if (strategy.objective === 'cost') return Math.max(0, budget - cost - additional)
  const scale = strategy.budgetScale
  const ticks = balanceTicks(Math.min(budget, strategy.effectiveBudget) * scale)
  const price = priceTicks((cost + additional) * scale)
  if (price > ticks) throw new RangeError('O saldo não cobre este desfecho.')
  return (ticks - price) / scale
}

/** A política de custo continua até o alvo. A política de chance respeita o saldo. */
export function choose(strategy: ExecutionPolicy, stateId: string, budget: number): string | null {
  if (!Number.isFinite(budget) || budget < 0) return null
  if (strategy.objective === 'cost')
    return Object.hasOwn(strategy.policy, stateId) ? strategy.policy[stateId]! : null
  if (!Object.hasOwn(strategy.budgetPolicy, stateId)) return null
  const points = strategy.budgetPolicy[stateId]!
  const limit = balanceTicks(Math.min(budget, strategy.effectiveBudget) * strategy.budgetScale)
  let lo = 0
  let hi = points.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (Math.round(points[mid]!.from * strategy.budgetScale) <= limit) lo = mid + 1
    else hi = mid
  }
  return points[lo - 1]?.action ?? null
}

function evaluate(
  full: Model,
  meter: Meter,
  objective: SolveOptions['objective'],
  maxPoints: number,
  original: boolean,
): Strategy | undefined {
  const model = reachable(full)
  const { states, start, scale, ticks } = model
  const optimal = original && !model.rounded && !model.capped
  if (
    !model.rounded &&
    states.every((s) =>
      s.moves.every(
        (m) => m.edges.length === 1 && m.required * states.length <= Number.MAX_SAFE_INTEGER,
      ),
    )
  )
    return shortest(model, meter, objective, optimal)
  if (objective === 'cost') {
    const plan = expected(model, meter)
    if (!plan) return
    const { policy, costs, ...metrics } = plan
    const cost = costs[start]!
    const selected = reachable(model, policy)
    const result = budgetValues(
      selected,
      meter,
      maxPoints,
      selected.states.map((s) => s.moves[0]),
      cost,
    )
    if (result.percentiles.p95 == null && maxPoints > 1)
      meter.warnings.add('Alguns percentis de gasto não foram alcançados dentro do limite da curva.')
    return {
      objective,
      optimal,
      firstAction: policy[start]?.id ?? null,
      expectedCost: cost,
      spentToSuccess: cost,
      probability: result.value.p,
      effectiveBudget: result.effective / scale,
      budgetScale: scale,
      curve: result.curve,
      percentiles: result.percentiles,
      budgetPolicy: {},
      policy: Object.fromEntries(policy.flatMap((m, i) => (m ? [[states[i]!.id, m.id]] : []))),
      ...metrics,
    }
  }
  const result = budgetValues(model, meter, maxPoints)
  const { value } = result
  if (!value.p) return
  let flow
  try {
    flow = budgetMetrics(model, meter, result, maxPoints)
  } catch (error) {
    // Se a curva saturou antes do saldo, evite propagar uma cauda de probabilidade
    // que a representação de ponto flutuante não consegue mais distinguir.
    if (!(error instanceof FlowLimit) || result.previous >= result.effective) throw error
    result.effective = result.previous
    result.curve = result.curve.filter((p) => p.budget <= result.effective / scale)
    if (result.curve.at(-1)?.budget !== result.effective / scale)
      result.curve.push({ budget: result.effective / scale, probability: value.p })
    meter.warnings.add('O saldo efetivo foi limitado ao último ponto calculável da curva de chance.')
    flow = budgetMetrics(model, meter, result, maxPoints)
  }
  const { effective, curve } = result
  const { failed, ...metrics } = flow
  return {
    objective,
    optimal: optimal && effective === ticks,
    firstAction: value.move?.id ?? null,
    expectedCost: value.spend,
    spentToSuccess: failed ? null : value.spend,
    probability: value.p,
    effectiveBudget: effective / scale,
    budgetScale: scale,
    curve,
    policy: {},
    ...metrics,
  }
}

// Procura a primeira escolha efetiva. O mesmo passo obrigatório pode abrir várias receitas.
function* splits(model: Model, plan: Strategy) {
  const seen = new Set<number>()
  const frontier = [model.start]
  for (let k = 0; k < frontier.length; k++) {
    const index = frontier[k]!
    if (seen.has(index)) continue
    seen.add(index)
    const s = model.states[index]!
    if (!Object.hasOwn(plan.usageByState, s.id)) continue
    const preferred = choose(plan, s.id, plan.effectiveBudget)
    const used = Object.keys(plan.usageByAction[s.id]!)
    const action = preferred && used.includes(preferred) ? preferred : used[0]
    if (!action) continue
    if (s.moves.length > 1) yield { index, action }
    for (const move of s.moves) {
      if (used.includes(move.id)) for (const e of move.edges) frontier.push(e.to)
    }
  }
}

// Se retirar uma compra impedir a meta, restauramos a compra e tentamos
// diversificar nas decisões seguintes. O limite de trabalho é compartilhado.
function alternative(
  model: Model,
  meter: Meter,
  objective: SolveOptions['objective'],
  maxPoints: number,
  previous: Strategy,
) {
  for (const { index, action } of splits(model, previous)) {
    const state = model.states[index]!
    const original = state.moves
    state.moves = original.filter((m) => m.id !== action)
    const candidate = evaluate(model, meter, objective, maxPoints, false)
    if (candidate) return candidate
    state.moves = original
  }
}

/** Avalia o grafo recebido. A cobertura das famílias e os preços pertencem ao chamador. */
export function solve(graph: Graph, options: SolveOptions): SolveResult {
  const { objective, budget, maxStrategies = 3, maxPoints = 10_000 } = options
  if (objective !== 'cost' && objective !== 'chance') throw new RangeError('Objetivo inválido.')
  if (
    !Number.isSafeInteger(maxStrategies) ||
    maxStrategies < 1 ||
    maxStrategies > LIMITS.strategies ||
    !Number.isSafeInteger(maxPoints) ||
    maxPoints < 1 ||
    maxPoints > LIMITS.points
  )
    throw new RangeError('Limites de busca inválidos.')
  const model = compile(graph, budget)
  const meter = new Meter()
  const strategies: Strategy[] = []
  if (model.capped)
    meter.warnings.add(
      'Para preservar a precisão das cotações, o saldo efetivo foi limitado a ' +
        model.ticks / model.scale +
        ' ex.',
    )
  if (model.rounded)
    meter.warnings.add(
      'Os custos de transição foram arredondados para cima em unidades de ' +
        1 / model.scale +
        ' ex na análise do saldo. A chance é conservadora.',
    )
  while (strategies.length < maxStrategies) {
    let plan: Strategy | undefined
    try {
      const previous = strategies.at(-1)
      plan = previous
        ? alternative(model, meter, objective, maxPoints, previous)
        : evaluate(model, meter, objective, maxPoints, true)
    } catch (error) {
      if (!(error instanceof LimitError)) throw error
      meter.warnings.add(error.message + ' A busca ficou incompleta.')
      break
    }
    if (!plan) {
      if (!strategies.length)
        meter.warnings.add(
          objective === 'cost'
            ? 'Nenhuma política com sucesso quase certo e custo médio finito no grafo analisado.'
            : 'Nenhuma rota com chance positiva no saldo e nos limites analisados.',
        )
      break
    }
    strategies.push(plan)
    if (!plan.firstAction) break
  }
  return { strategies, warnings: [...meter.warnings], statesEvaluated: meter.states }
}
