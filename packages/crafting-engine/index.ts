import { sample, seededRandom } from '../probability-engine/index.js'
import type { GraphResult } from './types.js'

export { buildGraph, applyTransition } from './graph.js'
export { validateItem, eligibleModifiers, satisfies } from './targets.js'
export { capabilities, allocations } from './capabilities.js'
export { resourceId } from './types.js'
export type { ActionDetail, GraphResult, Audit, Resource, Capability, Transition } from './types.js'

export function simulateAction(result: GraphResult, stateId: string, actionId: string, seed: number) {
  const action = result.unpricedGraph.states[stateId]?.actions?.find((a) => a.id === actionId)
  const detail = result.details[stateId]?.[actionId]
  if (!action || !detail) throw new Error('Ação não disponível para o estado selecionado.')
  const outcome = sample(action.outcomes, seededRandom(seed))
  return {
    stateId: outcome.to,
    item: result.states[outcome.to]!,
    p: outcome.p,
    label: detail.labels[action.outcomes.indexOf(outcome)]!,
  }
}
