import type { GuidedStep } from '../crafting-engine/guided.js'
import type { Item, PlanRequest } from '../domain/index.js'
import type { GraphResult, ActionDetail, Resource } from '../crafting-engine/types.js'
import { choose, remainingAfter, type Strategy } from '../optimization-engine/index.js'

export type Row = Resource & {
  expected: number
  extra: number
  initial: number
  conditional: boolean
  stepIds: string[]
  additional: number | null
}
export type Branch = {
  matches?: (boolean | null)[]
  id: string
  label: string
  p: number
  additional: number
  to: string
  after: Item | null
  complete: boolean
  destroyed?: boolean
  nextStepId: string | null
  decision: 'success' | 'continue' | 'restart' | 'recover' | 'stop'
}
export type Step = Omit<ActionDetail, 'id' | 'labels'> & {
  id: string
  actionId: string
  stateId: string
  before: Item | null
  cost: number | null
  outcomes: Branch[]
  rollOptions?: { name: string; chance: number; cost: number | null; selected: boolean }[]
}
export type Recipe = {
  /** A execução para na observação. Não representa sucesso do objetivo. */
  guided?: 'well' | 'roll'
  attempt?: ReturnType<typeof attemptCost>
  id: string
  patch: string
  objective: PlanRequest['objective']
  priced: boolean
  steps: Step[]
  shopping: Row[]
  optionalHits: number
  optionalTotal: number
  knownMinimum: number
  initial: Item | null
  start: string
  budget: number
  economicCost: number | null
  conditionalCost: number | null
  /** Sucesso antes da primeira necessidade de substituir a peça. */
  firstAttempt?: number
  expectedAttempts?: number
  restartChance?: number
  destructionChance?: number
  metrics: Pick<
    Strategy,
    | 'expectedCost'
    | 'spentToSuccess'
    | 'probability'
    | 'effectiveBudget'
    | 'curve'
    | 'stdDev'
    | 'percentiles'
    | 'optimal'
  > | null
  policy: Pick<Strategy, 'objective' | 'policy' | 'budgetPolicy' | 'budgetScale' | 'effectiveBudget'>
}

function select(recipe: Recipe, state: string, budget: number) {
  const id = choose(recipe.policy, state, budget)
  return recipe.steps.find((s) => s.stateId === state && s.actionId === id)
}
function attemptMetrics(recipe: Recipe) {
  type Chances = { success: number; restart: number; destroyed: number }
  const memo = new Map<string, Chances>()
  const active = new Set<string>()
  function visit(state: string, balance: number): Chances | undefined {
    const step = select(recipe, state, balance)
    const total = { success: 0, restart: 0, destroyed: 0 }
    if (!step) return total
    const key = step.id + '/' + (recipe.policy.objective === 'chance' ? balance : 0)
    if (memo.has(key)) return memo.get(key)!
    if (active.has(state) || memo.size > 5000) return
    active.add(state)
    for (const o of step.outcomes) {
      if (o.complete) {
        total.success += o.p
        continue
      }
      const next = remainingAfter(recipe.policy, balance, step.cost ?? 0, o.additional)
      if (o.after === null) {
        if (select(recipe, o.to, next)) total.restart += o.p
        if (o.destroyed) total.destroyed += o.p
      } else {
        const child = visit(o.to, next)
        if (!child) return
        total.success += o.p * child.success
        total.restart += o.p * child.restart
        total.destroyed += o.p * child.destroyed
      }
    }
    active.delete(state)
    memo.set(key, total)
    return total
  }
  const chance = visit(recipe.start, recipe.policy.effectiveBudget)
  if (chance) {
    recipe.firstAttempt = Math.min(1, chance.success)
    recipe.restartChance = Math.min(1, chance.restart)
    recipe.destructionChance = Math.min(1, chance.destroyed)
  }
}
export function advance(recipe: Recipe, stepId: string, outcomeId: string, budget = recipe.budget) {
  if (!recipe.priced && recipe.objective === 'chance')
    throw new Error('Preencha os preços antes de executar um plano com orçamento limitado.')
  if (recipe.guided && recipe.objective === 'chance') {
    const step = recipe.steps.find((s) => s.id === stepId)
    if (!step || step.cost == null || step.cost > budget + 1e-10)
      throw new Error('O saldo não cobre esta etapa do roteiro guiado.')
  }
  return project(recipe, stepId, outcomeId, budget)
}
function project(recipe: Recipe, stepId: string, outcomeId: string, budget = recipe.budget) {
  const step = recipe.steps.find((s) => s.id === stepId)
  const outcome = step?.outcomes.find((o) => o.id === outcomeId)
  if (!step || !outcome) throw new Error('Etapa ou resultado inválido.')
  if (!Number.isFinite(budget) || budget < 0 || select(recipe, step.stateId, budget)?.id !== stepId)
    throw new Error('O saldo alterou a decisão. Recalcule o plano a partir deste item.')
  const balance = remainingAfter(recipe.policy, budget, step.cost ?? 0, outcome.additional)
  const next = outcome.complete ? undefined : select(recipe, outcome.to, balance)
  const decision = outcome.complete
    ? 'success'
    : !next
      ? 'stop'
      : outcome.to === recipe.start || (!outcome.after && next.actionId.startsWith('buy-'))
        ? 'restart'
        : !outcome.after || Number(next.id) <= Number(stepId)
          ? 'recover'
          : 'continue'
  return {
    item: outcome.after,
    remaining: balance,
    cost: step.cost === null ? null : step.cost + outcome.additional,
    nextStepId: next?.id ?? null,
    decision,
  } as const
}

/** A política decide a continuação com o saldo observado. As referências visíveis usam a primeira visita. */
export function recipeFrom(
  result: GraphResult,
  plan: Strategy,
  request: PlanRequest,
  patch: string,
  priced: boolean,
): Recipe {
  const graph = priced ? result.graph : result.unpricedGraph
  const {
    objective,
    policy,
    budgetPolicy,
    budgetScale,
    effectiveBudget,
    expectedCost,
    spentToSuccess,
    probability,
    curve,
    stdDev,
    percentiles,
    optimal,
  } = plan
  const recipe: Recipe = {
    id: crypto.randomUUID(),
    patch,
    objective: request.objective,
    priced,
    steps: [],
    shopping: [],
    optionalHits: 0,
    optionalTotal: 0,
    knownMinimum: 0,
    initial: result.states[graph.start] ?? null,
    start: graph.start,
    budget: request.budget,
    economicCost: priced ? expectedCost : null,
    conditionalCost: priced ? 0 : null,
    policy: { objective, policy, budgetPolicy, budgetScale, effectiveBudget },
    metrics: priced
      ? {
          expectedCost,
          spentToSuccess,
          probability,
          effectiveBudget,
          curve,
          stdDev,
          percentiles,
          optimal,
        }
      : null,
  }
  const entries = new Map<string, Row>()
  const pending = [
    { state: graph.start, budget: objective === 'chance' ? effectiveBudget : request.budget },
  ]
  const seen = new Set<string>()
  const balances = new Map<string, number>()
  let purchases = 0
  let certain = true
  let i = 0
  for (let pass = 0; pass < 2; pass++) {
    for (; i < pending.length; i++) {
      const { state, budget } = pending[i]!
      const actionId = choose(plan, state, budget)
      if (actionId == null) continue
      const visit = JSON.stringify([state, actionId])
      if (seen.has(visit)) continue
      seen.add(visit)
      const action = graph.states[state]!.actions.find((a) => a.id === actionId)
      const detail = result.details[state]?.[actionId]
      if (!detail || !action) throw new Error('A política perdeu a referência à ação original.')
      const id = String(recipe.steps.length + 1)
      balances.set(id, budget)
      const { id: _, labels, ...content } = detail
      const known = detail.resources.every((r) => r.price != null || r.owned >= r.quantity)
      const cost = priced
        ? action.cost
        : known
          ? detail.resources.reduce((s, r) => s + Math.max(0, r.quantity - r.owned) * (r.price ?? 0), 0)
          : null
      const step: Step = {
        ...content,
        id,
        actionId,
        stateId: state,
        before: result.states[state] ?? null,
        cost,
        outcomes: [],
      }
      if (step.roll) {
        step.rollOptions = Object.values(result.details[state]!).flatMap((other) => {
          if (!other.roll || (!other.id.startsWith('roll-') && other.id !== actionId)) return []
          const move = result.graph.states[state]!.actions.find((a) => a.id === other.id)
          return [
            {
              name: other.name,
              chance: other.roll.acceptedWeight / other.roll.totalWeight,
              cost: move?.cost ?? null,
              selected: other.id === actionId,
            },
          ]
        })
      }
      recipe.steps.push(step)
      const visits = plan.usageByAction[state]?.[actionId] ?? 0
      if (actionId.startsWith('buy-')) purchases += visits
      collectResources(recipe, entries, step, visits, certain)
      if (action.outcomes.length > 1) certain = false
      action.outcomes.forEach((edge, j) => {
        if (!edge.p) return
        if (recipe.conditionalCost !== null) recipe.conditionalCost += visits * edge.p * (edge.cost ?? 0)
        const complete = !!graph.states[edge.to]?.goal
        step.outcomes.push({
          id: String(j),
          label: labels[j]!,
          p: edge.p,
          additional: priced ? (edge.cost ?? 0) : 0,
          to: edge.to,
          after: result.states[edge.to] ?? null,
          complete,
          ...(detail.destroyed?.includes(j) ? { destroyed: true } : {}),
          nextStepId: null,
          decision: 'stop',
        })
        if (!complete)
          pending.push({
            state: edge.to,
            budget: remainingAfter(plan, budget, cost ?? 0, priced ? edge.cost : 0),
          })
      })
    }
    // Uma revisita com menos saldo pode exigir outra ação mesmo no mesmo estado.
    if (!pass && objective === 'chance') {
      for (const [s, byAction] of Object.entries(plan.usageByAction))
        for (const [act, n] of Object.entries(byAction)) {
          if (!n || seen.has(JSON.stringify([s, act]))) continue
          const point = budgetPolicy[s]?.find((p) => p.action === act)
          if (point) pending.push({ state: s, budget: point.from })
        }
    }
  }
  for (const step of recipe.steps)
    for (const o of step.outcomes) {
      const { decision, nextStepId } = project(recipe, step.id, o.id, balances.get(step.id))
      o.decision = decision
      o.nextStepId = nextStepId
    }
  recipe.shopping = [...entries.values()].map((row) => ({
    ...row,
    owned: Math.min(row.owned, request.owned[row.id] ?? row.owned),
    extra: Math.max(0, row.extra - row.initial),
  }))
  // Limite inferior dos insumos necessários até a primeira bifurcação, sem estimar os desconhecidos.
  recipe.knownMinimum = recipe.shopping.reduce(
    (n, r) => (r.price === null ? n : n + r.price * r.initial),
    0,
  )
  if (recipe.steps.some((s) => s.roll || s.outcomes.some((o) => o.destroyed))) {
    attemptMetrics(recipe)
    if (recipe.steps.every((s) => s.before || s.actionId.startsWith('buy-')))
      recipe.expectedAttempts =
        purchases + (recipe.initial && !recipe.steps[0]?.actionId.startsWith('buy-') ? 1 : 0)
  }
  recipe.attempt = attemptCost(recipe.steps)
  return recipe
}

function collectResources(
  recipe: Recipe,
  entries: Map<string, Row>,
  step: Step,
  visits: number,
  certain: boolean,
) {
  for (const r of step.resources) {
    const row = entries.get(r.id) ?? {
      ...r,
      quantity: 0,
      owned: 0,
      expected: 0,
      extra: 0,
      initial: 0,
      conditional: !certain,
      additional: 0,
      stepIds: [],
    }
    row.quantity += r.quantity
    row.owned += r.owned
    row.expected += visits * r.quantity
    if (certain) row.initial += Math.max(0, r.quantity - r.owned)
    row.stepIds.push(step.id)
    const missing = Math.max(0, r.quantity - r.owned)
    row.extra += visits * missing
    if (visits > 0 && r.price === null) recipe.economicCost = null
    else if (recipe.economicCost !== null) recipe.economicCost += visits * r.owned * (r.price ?? 0)
    if (row.additional !== null && visits * missing > 0)
      row.additional = r.price === null ? null : row.additional + visits * missing * r.price
    entries.set(r.id, row)
  }
}

/** Desembolso até a primeira bifurcação, sem recompras ou médias de políticas. */
export function attemptCost(steps: Step[]) {
  let acquisition: number | null = 0
  let materials: number | null = 0
  let gross: number | null = 0
  let known = 0
  for (const step of steps) {
    for (const r of step.resources) {
      const quantity = r.quantity - r.owned
      if (r.price == null) gross = null
      else if (gross != null) gross += r.price * r.quantity
      if (!quantity) continue
      const price = r.price == null ? null : quantity * r.price
      known += price ?? 0
      if (step.actionId.startsWith('buy-')) {
        acquisition = acquisition == null || price == null ? null : acquisition + price
      } else materials = materials == null || price == null ? null : materials + price
    }
    if (step.outcomes.length > 1) break
  }
  return {
    acquisition,
    materials,
    gross,
    known,
    additional: acquisition == null || materials == null ? null : known,
  }
}

/** Transições determinísticas verificadas, até a observação sem distribuição conhecida. */
export function guidedRecipe(path: GuidedStep[], request: PlanRequest, patch: string): Recipe {
  const steps: Step[] = path.map(({ detail, before, after, stateId, cost }, i) => {
    const { id: actionId, labels, ...fields } = detail
    const next = path[i + 1]
    return {
      ...fields,
      id: String(i + 1),
      actionId,
      stateId,
      before,
      cost,
      outcomes: [
        {
          id: '0',
          label: labels[0]!,
          p: 1,
          additional: 0,
          to: next?.stateId ?? 'observation',
          after,
          complete: false,
          nextStepId: next ? String(i + 2) : null,
          decision: next ? 'continue' : 'stop',
        },
      ],
    }
  })
  const attempt = attemptCost(steps)
  const recipe: Recipe = {
    guided: path.at(-1)!.detail.pause ?? 'well',
    id: crypto.randomUUID(),
    patch,
    objective: request.objective,
    priced: attempt.additional !== null,
    steps,
    shopping: [],
    optionalHits: 0,
    optionalTotal: 0,
    knownMinimum: attempt.known,
    attempt,
    initial: path[0]!.before,
    start: path[0]!.stateId,
    budget: request.budget,
    economicCost: null,
    conditionalCost: null,
    metrics: null,
    policy: {
      objective: 'cost',
      policy: Object.fromEntries(steps.map((s) => [s.stateId, s.actionId])),
      budgetPolicy: {},
      budgetScale: 1,
      effectiveBudget: request.budget,
    },
  }
  const entries = new Map<string, Row>()
  for (const step of steps) collectResources(recipe, entries, step, 1, true)
  recipe.shopping = [...entries.values()].map((r) => ({ ...r, extra: 0 }))
  return recipe
}
