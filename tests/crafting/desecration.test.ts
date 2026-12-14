import { expect, it } from 'vitest'
import { optimize, service } from '../../packages/contracts/index.js'
import { compatible } from '../../packages/crafting-engine/capabilities.js'
import { canDesecrate } from '../../packages/crafting-engine/desecration.js'
import { advance } from '../../packages/recipe-generator/index.js'
import { getCatalog, catalogVersion } from '../../packages/game-data/index.js'
import type { Item, PlanRequest } from '../../packages/domain/index.js'
import actions from '../../data/reference/actions.json' with { type: 'json' }
import evidence from './validated-well.json' with { type: 'json' }
import { parseItem } from '../../packages/item-parser/index.js'

const catalog = getCatalog()
const well = actions.find((a) => a.id === 'well.reveal')!
function scenario(classId: string, fee = 2) {
  const base = catalog.bases.find((b) => b.classId === classId && canDesecrate(b))!
  const mods = catalog.modifiers.filter((m) => m.source === 'natural' && compatible(m, base))
  function lines(side: string) {
    return mods
      .filter((m) => m.side === side)
      .flatMap((m) => {
        const t = m.tiers.find(
          (t) => t.min != null && t.max != null && t.level <= 82 && t.stats?.length === 1,
        )
        return t ? [{ id: m.id, tierId: t.id, tier: t.tier ?? undefined, value: t.min! }] : []
      })
  }
  const item: Item = {
    baseId: base.id,
    classId,
    ilvl: 82,
    rarity: 'rare',
    affixes: lines('prefix').slice(0, 1),
    desecration: 'offered',
    wellOptions: lines('suffix').slice(0, 3),
    wellFee: fee,
  }
  const target = item.wellOptions![1]!
  const request: PlanRequest = {
    classId,
    baseId: item.baseId,
    item,
    objective: 'chance',
    budget: fee,
    prices: {},
    owned: { 'well-confirmation': 1 },
    goals: [{ id: target.id, mode: 'required', min: target.value }],
  }
  return { item, request, target }
}
it('verifica as opções condicionais em cada classe registrada para o Well', () => {
  const verified = []
  for (const id of well.classIds) {
    const { item, request, target } = scenario(id)
    expect(item.wellOptions?.length, id).toBe(3)
    expect(item.affixes.length, id).toBe(1)
    expect(service('validate', { item }), id).toEqual({ errors: [] })
    const result = optimize(request)
    const recipe = result.recipes[0]!
    expect(recipe?.steps[0]?.actionId, id).toBe('well-choice-2')
    expect(recipe.metrics?.expectedCost).toBe(2)
    expect(recipe.shopping[0]).toMatchObject({ quantity: 1, owned: 0, additional: 2 })
    expect(result.priceInputs.some((p) => p.id === 'well-confirmation')).toBe(false)
    expect(recipe.steps[0]?.instructions[0]).toContain('opção 2')
    const confirmed = advance(recipe, '1', '0')
    expect(confirmed).toMatchObject({
      item: { desecration: 'revealed', affixes: [...item.affixes, target] },
      decision: 'success',
      remaining: 0,
    })
    expect(confirmed.item?.wellOptions).toBeUndefined()
    verified.push({
      actionId: well.id,
      classId: id,
      baseId: item.baseId,
      patch: catalogVersion.patch,
      engine: true,
      planner: true,
      tutorial: true,
      verified: true,
      test: 'tests/crafting/desecration.test.ts',
    })
  }
  expect(verified).toEqual(evidence)
})
it('a única escolha conhecida é uma decisão, sem sorteio ou custo implícito', () => {
  const { item, request } = scenario('Boots', 0)
  for (const [i, a] of item.wellOptions!.entries()) {
    const r = optimize({ ...request, goals: [{ id: a.id, mode: 'required' }] }).recipes[0]!
    expect(r.metrics?.probability).toBe(1)
    expect(r.steps[0]?.actionId).toBe('well-choice-' + (i + 1))
    expect(r.shopping).toEqual([])
  }
  for (const patch of [
    { wellFee: undefined },
    { sanctified: true },
    { unknownAffixes: 1 },
    { wellOptions: [...item.affixes, ...item.wellOptions!.slice(1)] },
    { wellOptions: [item.wellOptions![0]!, ...item.wellOptions!.slice(0, 2)] },
    { wellOptions: item.wellOptions!.map((a) => ({ ...a, value: 1e7 })) },
  ]) {
    const bad = { ...item, ...patch }
    expect((service('validate', { item: bad }) as { errors: string[] }).errors.length).toBeGreaterThan(0)
    expect(optimize({ ...request, item: bad }).recipes).toEqual([])
  }
})
it('limita a aplicação de Preserved a uma única posição oculta', () => {
  const { item, request } = scenario('Boots')
  const before: Item = { ...item, wellFee: undefined, wellOptions: undefined, desecration: 'none' }
  const q: PlanRequest = {
    ...request,
    item: before,
    prices: { 'preserved-rib': 1 },
    goals: [{ id: 'desecration', mode: 'required', value: 'hidden' }],
  }
  const recipe = optimize(q).recipes[0]!
  expect(recipe.shopping[0]).toMatchObject({ id: 'preserved-rib', quantity: 1 })
  const hidden = advance(recipe, '1', '0').item!
  expect(hidden).toMatchObject({ desecration: 'hidden', unknownAffixes: 1, affixes: before.affixes })
  expect(optimize({ ...q, item: hidden }).recipes[0]?.steps.length).toBe(0)
  for (const state of [
    { sanctified: true },
    { fractured: true },
    { desecration: undefined },
    { corrupted: true },
    { affixes: [] },
    { affixes: [...item.affixes, ...item.wellOptions!] },
  ]) {
    expect(optimize({ ...q, item: { ...before, ...state } }).recipes).toEqual([])
  }
})
it('preserva os marcadores de proteção ao ler o item', () => {
  const { item } = parseItem(
    'Rarity: Rare\nOrnate Greaves\n--------\nItem Level: 82\n+20 to maximum Life (desecrated)\nSanctified',
    catalog,
  )
  expect(item).toMatchObject({ sanctified: true, desecration: 'revealed' })
})
