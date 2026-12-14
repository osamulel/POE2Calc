import { expect, it } from 'vitest'
import { getCatalog } from '../../packages/game-data/index.js'
import { optimize, service } from '../../packages/contracts/index.js'
import { resourceId, type Item, type PlanRequest } from '../../packages/domain/index.js'
import { serviceEvidence } from './services.js'
import evidence from './validated-services.json' with { type: 'json' }
const catalog = getCatalog()
const b = catalog.bases.find((b) => b.name === 'Ornate Greaves')!
const q: PlanRequest = {
  classId: 'Boots',
  baseId: b.id,
  objective: 'cost',
  goals: [{ id: 'sockets', min: 1, mode: 'required' }],
  budget: 1,
  prices: {},
  owned: {},
}
const item: Item = {
  baseId: b.id,
  classId: 'Boots',
  rarity: 'normal',
  affixes: [],
  sockets: 1,
  socketed: ['Lesser Iron Rune'],
}
it('compara todos os casos registrados de serviços, compras e materiais', () => {
  expect(serviceEvidence()).toEqual(evidence)
}, 20000)
it('só permite recuperar componentes já encaixados e comprovadamente livres', () => {
  const req: PlanRequest = {
    ...q,
    prices: { 'orb-of-extraction': 1 },
    goals: [{ id: 'recovered', mode: 'required', value: 'Lesser Iron Rune' }],
  }
  expect(optimize({ ...req, item }).recipes).toEqual([])
  expect(
    optimize({ ...req, item: { ...item, unboundConfirmed: true, socketed: ['Unknown'] } }).recipes,
  ).toEqual([])
  const ok = optimize({ ...req, item: { ...item, unboundConfirmed: true } })
  expect(ok.recipes[0]?.steps[0]?.outcomes[0]?.after?.recovered).toEqual(['Lesser Iron Rune'])
})
it('bloqueia a conversão quando faltam ouro ou tarifa observada, mesmo com cotação arbitrária', () => {
  const base = catalog.bases.find((b) => b.name === 'Ice Nova')!
  const gem: Item = {
    classId: base.classId,
    baseId: base.id,
    affixes: [],
    gemLevel: 1,
    rarity: 'normal',
  }
  const request: PlanRequest = {
    ...q,
    classId: base.classId,
    baseId: base.id,
    item: gem,
    goals: [{ id: 'reshaped', mode: 'required', value: 'true' }],
    prices: { gold: 0 },
    owned: { gold: 69 },
  }
  expect(optimize(request).recipes).toEqual([])
  expect(optimize({ ...request, item: { ...gem, reshapeGold: 70 } }).recipes).toEqual([])
})
it('mantém não identificado como observação pendente sem inferir vagas disponíveis', () => {
  const result = service('parse', {
    text: 'Rarity: Magic\nOrnate Greaves\n--------\nItem Level: 81\nUnidentified',
  }) as { item: Item }
  expect(result.item.identification).toBe('unidentified')
  const plan = optimize({
    ...q,
    item: result.item,
    goals: [{ id: 'freeSuffixes', mode: 'required', min: 1 }],
  })
  expect(plan.recipes.some((r) => r.steps.length === 0)).toBe(false)
})
it('interrompe o uso de Gnawed acima do nível 64 e de Ancient abaixo de 40', () => {
  const base = catalog.bases.find((b) => b.name === 'Rough Greaves')!
  const mod = catalog.modifiers.find(
    (m) =>
      m.group === 'MovementVelocity' &&
      m.classIds.includes('Boots') &&
      m.source === 'natural' &&
      (!m.baseIds || m.baseIds.includes(base.id)),
  )!
  const request: PlanRequest = {
    ...q,
    baseId: base.id,
    prices: { 'gnawed-rib': 1, 'ancient-rib': 2, 'preserved-rib': 3 },
    goals: [{ id: 'desecration', value: 'hidden', mode: 'required' }],
  }
  const best = (ilvl: number) =>
    optimize({
      ...request,
      item: {
        classId: base.classId,
        baseId: base.id,
        rarity: 'rare',
        ilvl,
        affixes: [{ id: mod.id, tierId: mod.tiers.find((t) => t.level <= 39)!.id }],
        desecration: 'none',
      },
    }).recipes
  expect(best(64)[0]?.steps[0]?.name).toBe('Gnawed Rib')
  expect(best(65)[0]?.steps[0]?.name).toBe('Ancient Rib')
  expect(best(39).some((r) => r.steps[0]?.name === 'Ancient Rib')).toBe(false)
})
it('desempata ofertas de mesmo custo com uma preferência garantida', () => {
  const offer = { ...item, socketed: [], quality: 0 }
  const starts = [
    { item: offer, price: 1 },
    { item: { ...offer, quality: 10 }, price: 1 },
  ]
  const result = optimize({
    ...q,
    starts,
    goals: [...q.goals, { id: 'quality', mode: 'optional', min: 10 }],
  })
  expect(result.recipes[0]?.optionalHits).toBe(1)
  expect(result.recipes[0]?.steps[0]?.outcomes[0]?.after?.quality).toBe(10)
})
it('avisa quando só os insumos iniciais com preço já ultrapassam o saldo', () => {
  const r = optimize({ ...q, objective: 'chance', prices: { [resourceId(b.name)]: 2 } })
  expect(r.recipes[0]?.knownMinimum).toBe(2)
  expect(r.warnings.join(' ')).toContain('excedem o orçamento')
})
