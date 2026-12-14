import { describe, it, expect } from 'vitest'
import { marketKey, offerKey, atLevel } from '../../packages/crafting-engine/acquisition.js'
import { quoteMismatch } from '../../packages/market/acquisition.js'
import { optimize, service } from '../../packages/contracts/index.js'
import type { PlanRequest } from '../../packages/domain/index.js'
import type { Parsed } from '../../packages/item-parser/index.js'

const text =
  'Item Class: Sceptres\nRarity: Magic\nRattling Sceptre\n--------\nItem Level: 55\n--------\n+3 to Level of all Minion Skills'
const read = (text: string) => service('parse', { text }) as Parsed
const item = read(text).item!
const plan: PlanRequest = {
  classId: 'Sceptre',
  baseId: item.baseId,
  baseLevel: 55,
  goals: [
    { id: 'IncreaseSocketedGemLevel.natural.068310b5da7e', mode: 'required', min: 3 },
    { id: 'LocalIncreasedSpiritPercent.natural.29684b3e9579', mode: 'required', min: 40 },
  ],
  prices: { 'perfect-regal-orb': 1 },
  owned: {},
  budget: 22,
  objective: 'chance',
}

describe('Compra de base mágica', () => {
  it('recalcula a mesma peça e consome o estoque uma única vez', () => {
    const initial = optimize(plan).recipes.find((r) => r.steps[1]?.actionId.includes('perfect-regal'))!
    expect(initial.priced).toBe(false)
    const step = initial.steps[0]!
    const key = step.resources[0]!.id
    expect(key).toBe('magic-rattling-sceptre-globalminionspellskillgemlevelweaponprefix3-ilvl-55')
    expect(quoteMismatch(step.outcomes[0]!.after!, read(text))).toBeNull()
    expect(service('validate', { item })).toMatchObject({ errors: [] })
    const request = { ...plan, prices: { ...plan.prices, [key]: 10 }, owned: { [key]: 1 } }
    const priced = optimize(JSON.parse(JSON.stringify(request))).recipes[0]!
    expect(priced.priced).toBe(true)
    expect(priced.steps[0]!.cost).toBe(0)
    expect(
      priced.steps.some((s) => s.resources.some((r) => r.id === key && r.owned === 0 && r.price === 10)),
    ).toBe(true)
    expect(
      optimize({ ...request, owned: {}, prices: { ...request.prices, [key]: 9 } }).recipes[0]?.steps[0]
        ?.cost,
    ).toBe(9)
    expect(optimize({ ...request, baseLevel: 59 }).recipes.some((r) => r.priced)).toBe(false)
  })
  it('rejeita tooltip incompatível ou incompleto', () => {
    for (const t of [
      text.replace('55', '56'),
      text.replace('+3', '+2'),
      text + '\n40% increased Spirit',
      text + '\n--------\nCorrupted',
      text.replace('Magic', 'Rare'),
      text + '\nUnknown extra line',
    ])
      expect(quoteMismatch(item, read(t)), t).not.toBeNull()
  })
  it('separa ofertas por estado e mercado, mantendo o nível exato', () => {
    const key = offerKey('Rattling Sceptre', item)
    expect(
      offerKey('Rattling Sceptre', {
        affixes: item.affixes,
        ...Object.fromEntries(Object.entries(item).reverse()),
        baseId: item.baseId,
        classId: item.classId,
        rarity: item.rarity,
      }),
    ).toBe(key)
    for (const patch of [
      { quality: 1 },
      { sockets: 1 },
      { ilvl: 56 },
      { affixes: [] },
      { corrupted: true },
      { baseId: 'other' },
      { affixes: [{ ...item.affixes[0]!, value: 2 }] },
    ])
      expect(offerKey('Rattling Sceptre', { ...item, ...patch })).not.toBe(key)
    expect(atLevel('x-ilvl-55', 59)).toBe('x-ilvl-59')
    expect(marketKey(key, { league: 'Other', mode: 'trade-softcore', realm: 'poe2' })).not.toBe(key)
    expect(
      marketKey(key, { league: 'Conquerors of Wraeclast', mode: 'hardcore', realm: 'poe2' }),
    ).not.toBe(key)
  })
})
