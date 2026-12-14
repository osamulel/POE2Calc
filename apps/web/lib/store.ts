import { create } from 'zustand'
import { get, set, del, entries, createStore } from 'idb-keyval'
import type { Session, Inputs } from './types'
let store: ReturnType<typeof createStore> | undefined
const storage = () => (store ??= createStore('exile-forge-v1', 'plans'))
const error = 'Não foi possível acessar o histórico neste navegador. Habilite o armazenamento local.'
type Store = {
  list: Session[]
  prefs: Inputs
  notice: string
  refresh: () => Promise<void>
  save: (s: Session) => Promise<boolean>
  update: (p: Inputs) => Promise<void>
  remove: (id: string) => Promise<void>
  notify: (n: string) => void
}
export const usePlans = create<Store>((change, state) => ({
  list: [],
  prefs: { prices: {}, owned: {} },
  notice: '',
  notify: (notice) => change({ notice }),
  refresh: async () => {
    try {
      const all = (await entries<string, Session>(storage()))
        .map(([, v]) => v)
        .sort((a, b) => b.date - a.date)
      change({ list: all, prefs: (await get<Inputs>('exile-prefs-v1')) ?? state().prefs })
    } catch {
      change({ notice: error })
    }
  },
  save: async (s) => {
    try {
      await set(s.id, s, storage())
      change({ list: [s, ...state().list.filter((x) => x.id !== s.id)] })
      return true
    } catch {
      change({ notice: error })
      return false
    }
  },
  update: async (prefs) => {
    change({ prefs })
    try {
      await set('exile-prefs-v1', prefs)
    } catch {
      change({ notice: error })
    }
  },
  remove: async (id) => {
    try {
      await del(id, storage())
      change({ list: state().list.filter((x) => x.id !== id) })
    } catch {
      change({ notice: error })
    }
  },
}))
