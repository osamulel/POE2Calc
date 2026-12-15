import { get, update, del } from 'idb-keyval'
import type { WellObservation } from '@core/crafting-engine/well-estimate'
import type { Item, Session } from './types'

export function reveal(s: Session) {
  const recipe = s.plan?.recipes[s.index]
  const step = recipe?.steps.at(-1)
  const hidden = step?.outcomes[0]?.after
  if (recipe?.guided !== 'well' || !step || hidden?.desecration !== 'hidden') return
  const { actionId } = step
  const { patch } = recipe
  const key = ['exile-well-v1', patch, actionId, hidden.baseId, hidden.ilvl].join('|')
  return { hidden, patch, actionId, key }
}

export function cleanItem(item: Item) {
  const { rawText: _, displayedProperties: __, ...rest } = item
  return {
    ...rest,
    affixes: rest.affixes.map(({ rawText: _, ...a }) => a),
    wellOptions: rest.wellOptions?.map(({ rawText: _, ...a }) => a),
  }
}
export const readSamples = async (key: string) => (await get<WellObservation[]>(key)) ?? []
export const eraseSamples = (key: string) => del(key)

// Keep the same id across a retry or a reload, even if another tab is open.
export async function recordSample(s: Session, item: Item) {
  const scope = reveal(s)
  if (!scope || item.desecration !== 'offered' || item.wellOptions?.length !== 3) return
  const { key, patch, actionId } = scope
  const id = s.id + '-' + s.logs.length
  const observation: WellObservation = { id, patch, actionId, firstReveal: true, item: cleanItem(item) }
  await update<WellObservation[]>(key, (old = []) =>
    old.some((o) => o.id === id) ? old : [observation, ...old].slice(0, 120),
  )
}
