import type { Base, Catalog, Item, Modifier, PlanRequest } from '../domain/index.js'
import type { Graph } from '../optimization-engine/model.js'

export type Capability = { id: string; name: string; min?: number; max?: number; options?: string[] }
export type Resource = {
  id: string
  name: string
  quantity: number
  owned: number
  price: number | null
}
export interface ActionDetail {
  id: string
  name: string
  instructions: string[]
  requirements: string[]
  resources: Resource[]
  warnings: string[]
  labels: string[]
  source: string
}
export type Audit = {
  family: string
  status: 'evaluated' | 'rule' | 'missing-data' | 'missing-price' | 'limit' | 'access'
  reason: string
  action?: string
}
export type GraphResult = {
  graph: Graph
  /** Unidade abstrata de uma etapa por ação. Nunca interpretar como preço. */
  unpricedGraph: Graph
  states: Record<string, Item | null>
  inventory: Record<string, Record<string, number>>
  details: Record<string, Record<string, ActionDetail>>
  warnings: string[]
  errors: string[]
  missingPrices: string[]
  minimumLevel: number | null
  recommendedLevel: number | null
  audit: Audit[]
}
export type Ingredient = { name: string; quantity?: number; id?: string; price?: number }
export interface Outcome {
  item: Item | null
  p: number
  label: string
}
export type Transition = {
  id: string
  family: string
  name: string
  instructions: string[]
  requires?: string[]
  ingredients: Ingredient[]
  warnings?: string[]
  source: string
  outcomes: Outcome[]
}
export interface Context {
  catalog: Catalog
  base: Base
  modifiers: Map<string, Modifier>
  request: PlanRequest
}
export type Report = (family: string, status: Audit['status'], reason: string, action?: string) => void
export { resourceId } from '../domain/index.js'
export function certain(item: Item, label: string): Outcome[] {
  return [{ item, label, p: 1 }]
}
