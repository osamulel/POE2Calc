import { expect, it } from 'vitest'
import { purchaseCandidates } from '../../packages/crafting-engine/graph.js'
import { getCatalog } from '../../packages/game-data/index.js'
import type { PlanRequest } from '../../packages/domain/index.js'

const catalog = getCatalog()
const baseId = catalog.bases.find((b) => b.name === 'Rattling Sceptre')!.id
const q: PlanRequest = {
  classId: 'Sceptre',
  goals: [
    { id: 'IncreaseSocketedGemLevel.natural.068310b5da7e', mode: 'required', min: 3 },
    { id: 'LocalIncreasedSpiritPercent.natural.29684b3e9579', mode: 'required', min: 40 },
  ],
  prices: {},
  owned: {},
  budget: 100,
  objective: 'cost',
}
const key = 'magic-rattling-sceptre-globalminionspellskillgemlevelweaponprefix3-ilvl-'
it('inclui a compra com +3 e suas variantes de nível, mesmo sem fixar uma base', () => {
  const found = purchaseCandidates(q, catalog)
  expect(found.length).toBeLessThanOrEqual(96)
  expect(new Set(found.map((r) => r.id)).size).toBe(found.length)
  for (const level of [55, 59])
    expect(found.find((r) => r.id === key + level)?.item).toMatchObject({
      baseId,
      rarity: 'magic',
      ilvl: level,
      affixes: [{ value: 3 }],
    })
})
it('preserva preços explícitos e separa ofertas, estoque e nível fixo', () => {
  const fixed = { ...q, baseId, baseLevel: 55 }
  const item = purchaseCandidates(fixed, catalog).find((r) => r.id === key + 55)!.item
  const entries = purchaseCandidates(
    {
      ...fixed,
      starts: [{ item, price: 4 }],
      prices: { [key + 55]: 0 },
      owned: { 'rattling-sceptre-ilvl-55': 1 },
    },
    catalog,
  )
  expect(entries.some((r) => r.id.startsWith('offer-') || r.id === key + 55 || r.item.ilvl !== 55)).toBe(
    false,
  )
  expect(entries.find((r) => r.id === 'rattling-sceptre-ilvl-55')?.item.rarity).toBe('normal')
  expect(purchaseCandidates({ ...fixed, baseLevel: 54 }, catalog)).toEqual([])
})
it('consulta também a compra branca de botas com qualidade pronta', () => {
  const boots = catalog.bases.find((b) => b.name === 'Rough Greaves')!
  const entries = purchaseCandidates(
    {
      ...q,
      classId: boots.classId,
      baseId: boots.id,
      goals: [{ id: 'quality', mode: 'required', min: 10 }],
    },
    catalog,
  )
  expect(entries.some((e) => e.item.quality === 10 && e.item.rarity === 'normal')).toBe(true)
})
