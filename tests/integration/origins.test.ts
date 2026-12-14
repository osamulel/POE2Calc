import { expect, it } from 'vitest'
import { planSchema, itemSchema } from '../../packages/contracts/schema.js'
import { affixCount, contextFor, matches, validateItem } from '../../packages/crafting-engine/targets.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { parseItem } from '../../packages/item-parser/index.js'
import type { Item, Goal } from '../../packages/domain/index.js'

const catalog = getCatalog()
const parse = (body: string, base = 'Shortsword') =>
  parseItem('Rarity: Rare\n' + base + '\n--------\nItem Level: 82\n' + body, catalog).item!
const line = '+237 to Accuracy Rating'
function match(item: Item, goal: Goal) {
  const request = planSchema.parse(
    JSON.parse(
      JSON.stringify({ classId: item.classId, item, goals: [goal], budget: 10, objective: 'cost' }),
    ),
  )
  return matches(
    request.item!,
    request.goals[0],
    contextFor(
      catalog.bases.find((b) => b.id === item.baseId)!,
      catalog,
      request,
    ),
  )
}
it('separa bônus iguais por evidência de origem e estado, inclusive em planos antigos', () => {
  const natural = parse(line + ' (natural) (fraturado)')
  const essence = parse(line + ' (essência)')
  expect(parse(line).unresolved).toEqual([line])
  expect(validateItem(parse(line), catalog)).not.toEqual([])
  expect(natural.affixes).toMatchObject([{ origin: 'natural', fractured: true, value: 237 }])
  expect(essence.affixes).toMatchObject([{ origin: 'essence', value: 237 }])
  for (const item of [natural, essence]) expect(validateItem(item, catalog)).toEqual([])
  const goal: Goal = { id: natural.affixes[0].id, mode: 'required', origin: 'natural', fractured: true }
  expect(match(natural, goal)).toBe(true)
  expect(match(natural, { ...goal, fractured: false })).toBe(false)
  expect(match(essence, goal)).toBe(false)
  const legacy = { ...natural, affixes: [{ id: goal.id, fractured: true }] }
  expect(match(legacy, goal)).toBeNull()
  expect(match(legacy, { ...goal, origin: undefined })).toBe(true)
  expect(match(legacy, { ...goal, origin: 'unknown' })).toBe(true)
})
it('preserva propriedade, encantamento, implícito, runa e híbrido separado por ID', () => {
  const item = parse(
    'Spirit: 180\nSockets: S\n40% increased Spirit (implicit)\n40% increased Spirit (runa)\n40% increased Spirit (encantamento)\n{ Prefixo ID: LocalIncreasedSpiritAndMana7 }\n36(35-38)% increased Spirit\n+43(42-45) to maximum Mana',
    'Rattling Sceptre',
  )
  expect(itemSchema.parse(item)).toMatchObject({
    displayedProperties: ['Spirit: 180'],
    socketed: ['40% increased Spirit (runa)'],
    implicits: ['40% increased Spirit (implicit)'],
    affixes: [{ origin: 'unknown', values: [36, 43] }],
  })
  expect(validateItem(item, catalog)).toEqual([])
  expect(
    match(item, { id: 'enchantment', value: '40% increased Spirit (encantamento)', mode: 'required' }),
  ).toBe(true)
  expect(affixCount(item)).toBe(1)
  expect(item.rawText).toContain(item.affixes[0].rawText!)
  item.affixes[0].values = [36, 180]
  expect(validateItem(item, catalog)).not.toEqual([])
})
it('reserva uma única vaga oculta e distingue o mesmo modificador revelado do natural', () => {
  const hidden = parse('Prefixo Profanado (Oculto)')
  expect(hidden.desecration).toBe('hidden')
  expect(affixCount(hidden)).toBe(1)
  expect(match(hidden, { id: 'freePrefixes', min: 2, max: 2, mode: 'required' })).toBe(true)
  const revealed = parse(line + ' (desecrated)')
  expect(revealed.desecration).toBe('revealed')
  expect(parse('{ Desecrated Prefix }\n' + line).affixes).toMatchObject([{ origin: 'desecration' }])
  expect(affixCount(revealed)).toBe(1)
  const goal: Goal = { id: revealed.affixes[0].id, mode: 'required', origin: 'desecration' }
  expect(match(revealed, goal)).toBe(true)
  expect(match(parse(line + ' (natural)'), goal)).toBe(false)
})
