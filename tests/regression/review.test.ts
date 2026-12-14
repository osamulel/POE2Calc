import { expect, it } from 'vitest'
import { optimize, planSchema, service } from '../../packages/contracts/index.js'
import type { Item, PlanRequest } from '../../packages/domain/index.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { advance } from '../../packages/recipe-generator/index.js'

// Os preços são entradas controladas para testar a escolha de rota, sem consulta ao mercado.
const fireball = getCatalog().bases.find(
  (b) => b.name === 'Fireball' && b.classId === 'Active Skill Gem',
)!
const corruption: PlanRequest = {
  classId: fireball.classId,
  baseId: fireball.id,
  objective: 'cost',
  budget: 10,
  owned: {},
  prices: { fireball: 5, 'vaal-orb': 8, 'corrupted-fireball': 1, 'crystallised-corruption': 2 },
  goals: [{ id: 'twiceCorrupted', mode: 'required', value: 'true' }],
}
const gem: Item = {
  classId: fireball.classId,
  baseId: fireball.id,
  gemLevel: Number(fireball.properties?.crafting_level),
  sockets: 2,
  quality: 0,
  rarity: 'normal',
  affixes: [],
}

it('preserva as duas marcas de corrupção ao importar uma gema sem ilvl', () => {
  const text = 'Rarity: Gem\nFireball\n--------\nLevel: 3\nSockets: 2\n--------\nTwice Corrupted'
  expect(service('parse', { text })).toMatchObject({
    item: { baseId: fireball.id, corrupted: true, twiceCorrupted: true },
  })
})

it('compara recomprar a gema com continuar o craft de uma gema importada', () => {
  const { recipes } = optimize({ ...corruption, item: gem })
  // Cada tentativa com uma gema já corrompida custa 1 + 2 e tem chance 1/2.
  expect(recipes[0]?.steps[0]?.actionId).toBe('buy-corrupted-fireball')
  expect(recipes[0]?.metrics?.expectedCost).toBeCloseTo(6)
})

it('considera a recompra mesmo quando a ação no item importado excede o orçamento', () => {
  const { recipes } = optimize({ ...corruption, item: gem, objective: 'chance', budget: 3 })
  const recipe = recipes[0]!
  expect(recipe.metrics?.probability).toBeCloseTo(0.5)
  const purchase = recipe.steps[0]!
  const observed = advance(recipe, purchase.id, purchase.outcomes[0]!.id)
  expect(observed).toMatchObject({ item: { corrupted: true }, cost: 1, remaining: 2 })
  const attempt = recipe.steps.find((s) => s.id === observed.nextStepId)!
  const lost = attempt.outcomes.find((o) => !o.complete)!
  expect(advance(recipe, attempt.id, lost.id, observed.remaining)).toMatchObject({
    decision: 'stop',
    remaining: 0,
    cost: 2,
  })
})

it('permite consultar a prévia sem cotação e bloqueia o avanço com orçamento estrito', () => {
  const { recipes } = optimize({
    ...corruption,
    objective: 'chance',
    budget: 1,
    prices: { 'vaal-orb': 8, 'crystallised-corruption': 2 },
  })
  const preview = recipes[0]!
  expect(preview).toMatchObject({ priced: false, metrics: null })
  const step = preview.steps[0]!
  expect(() => advance(preview, step.id, step.outcomes[0]!.id)).toThrow(/preços/i)
})

it('exibe o ilvl da base vencedora mesmo que o mínimo da classe seja menor', () => {
  const result = optimize({
    classId: 'Boots',
    objective: 'cost',
    budget: 10,
    owned: {},
    prices: { 'artificers-orb': 1, 'rough-greaves': 10, 'ornate-greaves': 1 },
    goals: [{ id: 'sockets', mode: 'required', min: 1 }],
  })
  const winner = result.recipes[0]!.steps[0]!.outcomes[0]!.after!
  expect(result.bases.find((b) => b.id === winner.baseId)?.name).toBe('Ornate Greaves')
  expect(result.minimumLevel).toBeLessThan(winner.ilvl!)
  expect(result.recommendedLevel).toBe(winner.ilvl)
})

it.each(['cost', 'chance'] as const)(
  'aceita um de dois limiares de encaixes no modo %s',
  (objective) => {
    const base = getCatalog().bases.find((b) => b.name === 'Rusted Cuirass')!
    const request = planSchema.parse({
      classId: base.classId,
      baseId: base.id,
      objective,
      budget: 2,
      prices: { 'rusted-cuirass': 1, 'artificers-orb': 1, 'artificers-shard': 1 },
      goals: [1, 2].map((min) => ({ id: 'sockets', mode: 'required', min, group: 'A' })),
      groups: { A: 1 },
    })
    const { recipes } = optimize(request)
    expect(recipes[0]?.metrics).toMatchObject({ expectedCost: 2, probability: 1 })
    expect(recipes[0]?.shopping.find((r) => r.id === 'artificers-orb')?.expected).toBe(1)
  },
)

it.each([
  { id: 'sockets', value: '5' },
  { id: 'gemLevel', tier: 20, exactTier: true },
  { id: 'rarity', min: 3 },
])('rejeita condições incompatíveis com $id antes de declarar sucesso', (goal) => {
  const request = { ...corruption, item: gem, goals: [{ ...goal, mode: 'required' }] }
  expect(planSchema.safeParse(request).success).toBe(false)
})

it.each(['cost', 'chance'] as const)(
  'compara todas as compras com qualidade pronta em qualquer ordem no modo %s',
  (objective) => {
    const base = getCatalog().bases.find((b) => b.name === 'Rusted Cuirass')!
    for (const levels of [
      [10, 20],
      [20, 10],
    ]) {
      const result = optimize(
        planSchema.parse({
          classId: base.classId,
          baseId: base.id,
          objective,
          budget: 1,
          prices: { 'q10-rusted-cuirass': 1, 'q20-rusted-cuirass': 7, 'rusted-cuirass': 2 },
          goals: levels.map((min) => ({ id: 'quality', mode: 'required', min, group: 'A' })),
          groups: { A: 1 },
        }),
      )
      const winner = result.recipes[0]!
      expect(winner.metrics).toMatchObject({ expectedCost: 1, probability: 1 })
      expect(winner.steps[0]?.outcomes[0]?.after?.quality).toBe(10)
      expect(winner.shopping[0]?.id).toBe('q10-rusted-cuirass')
    }
  },
)
