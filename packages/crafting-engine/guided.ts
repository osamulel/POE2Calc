import type { Item } from '../domain/index.js'
import type { ActionDetail, GraphResult } from './types.js'

export type GuidedStep = {
  stateId: string
  before: Item | null
  after: Item
  detail: ActionDetail
  cost: number | null
}

type Path = { steps: GuidedStep[]; missing: number; known: number }
const order = (a: Path, b: Path) =>
  a.missing - b.missing || a.known - b.known || a.steps.length - b.steps.length

function append(path: Path, step: GuidedStep): Path {
  return {
    steps: [...path.steps, step],
    missing: path.missing + Number(step.cost == null),
    known: path.known + (step.cost ?? 0),
  }
}

/**
 * Reconstitui, antes da poda, preparações com resultado certo até a pausa.
 * Uma aresta de uma rolagem nunca pode virar uma instrução garantida.
 * O preço serve apenas para escolher entre preparações do mesmo estado.
 */
export function guidedPaths(result: GraphResult, observations: GuidedStep[]) {
  if (!observations.length) return []
  const graph = result.unpricedGraph
  const paths = new Map<string, Path>([[graph.start, { steps: [], missing: 0, known: 0 }]])
  const pending = new Set([graph.start])
  while (pending.size) {
    const from = [...pending].reduce((a, b) => (order(paths.get(a)!, paths.get(b)!) <= 0 ? a : b))
    pending.delete(from)
    const prior = paths.get(from)!
    for (const action of graph.states[from]!.actions) {
      const edge = action.outcomes[0]
      if (action.outcomes.length !== 1 || edge?.p !== 1) continue
      const after = result.states[edge.to]
      if (!after) continue
      const detail = result.details[from]![action.id]!
      const cost = result.graph.states[from]!.actions.find((a) => a.id === action.id)?.cost ?? null
      const next = append(prior, { stateId: from, before: result.states[from]!, after, detail, cost })
      const existing = paths.get(edge.to)
      if (!existing || order(next, existing) < 0) {
        paths.set(edge.to, next)
        pending.add(edge.to)
      }
    }
  }
  // Mostre uma preparação por variante e lado. Se houver peça em mãos,
  // use-a em vez de substituí-la silenciosamente por outra base.
  const best = new Map<string, Path>()
  for (const step of observations) {
    const prior = paths.get(step.stateId)
    if (!prior || (result.states[graph.start] && prior.steps[0]?.detail.id.startsWith('buy-'))) continue
    const path = append(prior, step)
    const key = step.detail.id
    const existing = best.get(key)
    if (!existing || order(path, existing) < 0) best.set(key, path)
  }
  return [...best.values()].sort(order).map((path) => path.steps)
}
