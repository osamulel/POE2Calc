import type { Estimates } from './estimates'
import type { Base, Item, Modifier, PlanRequest, Goal, ItemClass } from '@core/domain'
import type { PlanResult } from '@core/contracts'
import type { Recipe } from '@core/recipe-generator'
import type { MarketSnapshot } from '@core/market'
import type { Capability } from '@core/crafting-engine/types'
import type { Parsed } from '@core/item-parser'
import type { getCoverage } from '@core/game-data'
export type {
  Base,
  Item,
  Modifier,
  PlanRequest,
  Goal,
  ItemClass,
  PlanResult,
  Recipe,
  MarketSnapshot,
  Capability,
  Parsed,
}
export type Coverage = ReturnType<typeof getCoverage>
export type Form = Omit<PlanRequest, 'prices' | 'owned'>
export type Job = {
  id: string
  status: 'queued' | 'running' | 'completed' | 'cancelled' | 'failed'
  progress: number
  error?: string
  cached: boolean
}
export type Log = {
  item?: Item | null
  name: string
  observed: string
  cost: number | null
  time: number
}
export type Session = {
  id: string
  date: number
  title: string
  form: Form
  plan?: PlanResult
  index: number
  checked: string[]
  step?: string | null
  logs: Log[]
  remaining: number
  current?: Item | null
  matches?: (boolean | null)[]
  completed?: boolean
  origin?: string
  estimates?: Estimates
  manual: Record<string, number>
  owned: Record<string, number>
  marketTime?: string | null
}
export type Page<T> = { items: T[]; total: number; offset: number; limit: number }
export type Sheet =
  | 'goals'
  | 'class'
  | 'base'
  | 'import'
  | 'market'
  | 'groups'
  | 'inventory'
  | 'starts'
  | 'version'
  | 'trade'
  | 'save'
  | 'log'
  | 'replan'
export type Target = { id: string; name: string; mod?: Modifier; cap?: Capability }
export type View = 'planner' | 'catalog' | 'history' | 'result' | 'assistant' | 'shopping'
export type PriceItem = { id: string; name: string }
export type RunInputs = Inputs & { estimates?: Estimates }
export type Inputs = { prices: Record<string, number>; owned: Record<string, number> }
