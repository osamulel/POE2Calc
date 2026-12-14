import { readFileSync, writeFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import rows from '../../data/reference/actions.json' with { type: 'json' }
import { service, type PlanResult } from '../../packages/contracts/index.js'
import { catalystActions, catalystCapabilities } from '../../packages/crafting-engine/catalysts.js'
import { buildGraph, capabilities, resourceId, satisfies } from '../../packages/crafting-engine/index.js'
import { contextFor } from '../../packages/crafting-engine/targets.js'
import type { Goal, Item, PlanRequest } from '../../packages/domain/index.js'
import { catalogVersion, getCatalog } from '../../packages/game-data/index.js'
import { solve } from '../../packages/optimization-engine/index.js'
import { advance, recipeFrom } from '../../packages/recipe-generator/index.js'

const catalog = getCatalog()
const base = (name: string) => catalog.bases.find((b) => b.name === name)!
const goal = (value: string): Goal => ({ id: 'qualityType', mode: 'required', value })
const amount = (min: number, max?: number): Goal => ({ id: 'quality', mode: 'required', min, max })
// Ganhos observados e cotações são entradas sintéticas exclusivas dos testes.
function request(name: string, goals: Goal[], extras: Partial<PlanRequest> = {}): PlanRequest {
  const { id: baseId, classId } = base(name)
  const item: Item = { classId, baseId, rarity: 'normal', affixes: [], ilvl: 82, quality: 0 }
  return {
    classId,
    baseId,
    goals,
    item,
    budget: 60,
    objective: 'cost',
    prices: {},
    owned: {},
    ...extras,
  }
}
function plan(input: PlanRequest) {
  const result = buildGraph(input, catalog)
  expect(result.errors).toEqual([])
  const strategy = solve(result.graph, input).strategies[0]
  expect(strategy).toBeDefined()
  return recipeFrom(result, strategy!, input, catalogVersion.patch, true)
}
function actions(input: PlanRequest, changes: Partial<Item> = {}) {
  const item = { ...input.item!, ...changes }
  const ctx = contextFor(
    catalog.bases.find((b) => b.id === item.baseId)!,
    catalog,
    { ...input, item },
  )
  const report = vi.fn()
  return { list: catalystActions(item, ctx, report), report }
}

describe('Catalysts — transição até a receita', () => {
  it('transporta o resultado tipado e o percentual desconhecido entre consulta, simulação e execução', () => {
    const input = request('Ruby', [goal('Minion')], {
      objective: 'chance',
      budget: 2,
      prices: { 'refined-necrotic-catalyst': 2 },
    })
    const response = service('optimize', input) as PlanResult
    expect(response.errors).toEqual([])
    const recipe = JSON.parse(JSON.stringify(response.recipes[0]))
    const [step] = recipe.steps
    expect(recipe.metrics.probability).toBe(1)
    expect(step.name).toBe('Refined Necrotic Catalyst')
    expect(step.outcomes[0].after).not.toHaveProperty('quality')
    const data = { request: input, actionId: step.actionId }
    expect(service('validateAction', data)).toMatchObject({ valid: true })
    expect(service('simulate', data)).toMatchObject({ item: { qualityType: 'Minion' }, p: 1 })
    expect(
      service('advance', {
        recipe,
        stepId: step.id,
        outcomeId: step.outcomes[0].id,
        budget: input.budget,
      }),
    ).toMatchObject({ decision: 'success', remaining: 0, item: { qualityType: 'Minion' } })
  })
  it('confere o tipo pelo marcador do material e executa um plano para cada classe elegível', () => {
    const samples: Record<string, string> = { Jewel: 'Ruby', Ring: 'Iron Ring', Amulet: 'Amber Amulet' }
    const records = []
    const resources = rows.filter(
      (row) =>
        row.availability === 'available' && row.family === 'quality' && row.name.endsWith(' Catalyst'),
    )
    expect(resources).toHaveLength(26)
    for (const row of resources) {
      const currency = base(row.name)
      const marker = currency.tags.find((tag) => tag.endsWith('_catalyst') && tag !== 'jewel_catalyst')!
      const type = marker[0]!.toUpperCase() + marker.slice(1, -'_catalyst'.length)
      expect(row.resourceIds).toEqual([currency.id])
      expect(row.classIds.slice().sort()).toEqual(
        currency.tags.includes('jewel_catalyst') ? ['Jewel'] : ['Amulet', 'Ring'],
      )
      for (const classId of row.classIds) {
        const name = samples[classId]!
        expect(capabilities(base(name), catalog).find((c) => c.id === 'qualityType')?.options).toContain(
          type,
        )
        const input = request(name, [goal(type)], { prices: { [resourceId(row.name)]: 2 } })
        const recipe = plan(input)
        expect(recipe.metrics).toMatchObject({ probability: 1, expectedCost: 2 })
        expect(recipe.shopping).toMatchObject([
          { name: row.name, quantity: 1, initial: 1, expected: 1, price: 2 },
        ])
        expect(recipe.steps).toHaveLength(1)
        const [step] = recipe.steps
        expect(step!.instructions.join(' ')).toContain(row.name)
        expect(step!.source).toMatch(/^https:\/\/poe2db.tw\/us\//)
        expect(step!.warnings.join(' ')).toContain('desconhecido')
        expect(step!.outcomes).toMatchObject([{ p: 1, complete: true }])
        const end = advance(recipe, step!.id, step!.outcomes[0]!.id)
        expect(end).toMatchObject({ decision: 'success', cost: 2, item: { qualityType: type } })
        expect(end.item!.quality).toBeUndefined()
        expect(satisfies(end.item!, input, catalog)).toBe(true)
        records.push({
          actionId: row.id,
          classId,
          baseId: input.baseId,
          patch: catalogVersion.patch,
          engine: true,
          planner: true,
          tutorial: true,
          verified: true,
          test: 'tests/crafting/catalysts.test.ts',
        })
      }
    }
    expect(records).toHaveLength(39)
    const file = new URL('./validated-catalysts.json', import.meta.url)
    if (process.env.RECORD_CATALYSTS === '1')
      writeFileSync(file, '[\n' + records.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n')
    expect(records).toEqual(JSON.parse(readFileSync(file, 'utf8')))
  }, 30000)
  it('compra uma base limpa e escolhe o tipo mais barato permitido quando só interessa a quantidade', () => {
    const input = request('Iron Ring', [amount(5), { ...goal('Fire'), mode: 'forbidden' }], {
      item: undefined,
      qualityPerUse: 2,
      prices: { 'iron-ring': 4, 'flesh-catalyst': 3, 'neural-catalyst': 2, 'xophs-catalyst': 1 },
    })
    const recipe = plan(input)
    expect(recipe.metrics?.expectedCost).toBe(10)
    const [purchase, step] = recipe.steps
    expect(purchase!.requirements).toContain('0% de qualidade')
    const bought = advance(recipe, purchase!.id, purchase!.outcomes[0]!.id)
    expect(bought).toMatchObject({ item: { quality: 0 }, nextStepId: step!.id })
    expect(step!.resources).toMatchObject([{ name: 'Neural Catalyst', quantity: 3 }])
    const end = advance(recipe, step!.id, step!.outcomes[0]!.id, bought.remaining)
    expect(end).toMatchObject({ item: { quality: 6, qualityType: 'Mana' }, decision: 'success' })
  })
  it('contabiliza estoque, preço e o limite implícito de um Refined Breach Ring sem usar um Refined Catalyst', () => {
    const input = request('Refined Breach Ring', [goal('Life'), amount(45)], {
      qualityPerUse: 2,
      prices: { 'flesh-catalyst': 3 },
      owned: { 'flesh-catalyst': 2 },
    })
    input.item = { ...input.item!, rarity: 'rare', quality: 38, qualityType: 'Life' }
    const recipe = plan(input)
    expect(recipe.shopping).toMatchObject([
      { name: 'Flesh Catalyst', quantity: 4, owned: 2, initial: 2, additional: 6 },
    ])
    expect(recipe.metrics?.expectedCost).toBe(6)
    expect(recipe.economicCost).toBe(12)
    const step = recipe.steps[0]!
    expect(step.warnings.join(' ')).toContain('ganho informado')
    expect(advance(recipe, step.id, step.outcomes[0]!.id)).toMatchObject({
      item: { qualityType: 'Life', quality: 45 },
      cost: 6,
      decision: 'success',
    })
  })
  it('troca a categoria, comunica a perda possível e retoma após nova observação sem reutilizar a qualidade antiga', () => {
    const input = request('Amber Amulet', [goal('Life')], {
      qualityPerUse: 1,
      prices: { 'flesh-catalyst': 2 },
    })
    input.item = { ...input.item!, rarity: 'magic', qualityType: 'Mana', quality: 11 }
    const recipe = plan(input)
    const step = recipe.steps[0]!
    const result = advance(recipe, step.id, step.outcomes[0]!.id)
    expect(step.warnings.join(' ')).toContain('Mana')
    expect(result.item?.qualityType).toBe('Life')
    expect(result.item?.quality).toBeUndefined()
    const numeric = { ...input, goals: [goal('Life'), amount(5)] }
    expect(actions(numeric).list).toEqual([])
    expect(actions(numeric, { ...result.item }).list).toEqual([])
    expect(plan({ ...numeric, item: { ...result.item!, quality: 1 } }).shopping).toMatchObject([
      { quantity: 4 },
    ])
  })
  it('deixa custos desconhecidos fora do plano com preço e respeita o estoque disponível', () => {
    const input = request('Ruby', [goal('Life')])
    const result = buildGraph(input, catalog)
    expect(result.missingPrices).toContain('refined-flesh-catalyst')
    expect(result.graph.states.s0!.actions).toEqual([])
    expect(plan({ ...input, owned: { 'refined-flesh-catalyst': 1 } }).metrics?.expectedCost).toBe(0)
  })
})

describe('Limites e lacunas dos Catalysts', () => {
  it.each([
    ['Iron Ring', 20],
    ['Amber Amulet', 20],
    ['Ruby', 20],
    ['Breach Ring', 40],
    ['Refined Breach Ring', 45],
  ] as const)('confere o limite para %s', (name, max) => {
    const fields = catalystCapabilities(base(name))
    expect(fields.find((f) => f.id === 'quality')).toMatchObject({ min: 0, max })
    expect(fields.find((f) => f.id === 'qualityType')?.options).toHaveLength(13)
    expect(actions(request(name, [amount(max + 1)], { qualityPerUse: 1 })).list).toEqual([])
  })
  it('recusa classes incompatíveis, proteções, estados sem observação suficiente e metas mistas', () => {
    expect(catalystCapabilities(base('Ornate Greaves'))).toEqual([])
    const input = request('Iron Ring', [goal('Life')])
    const blocked: Partial<Item>[] = [
      { quality: undefined },
      { quality: 1 },
      { quality: 0, qualityType: 'Fire' },
      { quality: 20, qualityType: 'Cold' },
      { quality: 1, qualityType: 'Other' },
      { mirrored: true },
      { corrupted: true },
      { sanctified: true },
      { desecration: 'offered' },
      { desecration: 'hidden' },
      { rarity: 'unique' },
    ]
    for (const changes of blocked) expect(actions(input, changes).list).toEqual([])
    expect(
      actions(request('Iron Ring', [goal('Life'), { id: 'rarity', mode: 'required', value: 'normal' }]))
        .list,
    ).toEqual([])
  })
  it('não presume o limite numérico quando há bônus de qualidade máxima ou um afixo desconhecido', () => {
    const input = request('Iron Ring', [goal('Fire'), amount(5)], { qualityPerUse: 1 })
    const bonus = catalog.modifiers.find(
      (m) => m.group === 'LocalMaximumQuality' && m.classIds.includes('Ring'),
    )!
    const changes: Partial<Item>[] = [
      { rarity: 'rare', unknownAffixes: 1 },
      { rarity: 'rare', affixes: [{ id: bonus.id, fractured: true }] },
    ]
    for (const item of changes) {
      const result = actions(input, item)
      expect(result.list).toEqual([])
      expect(result.report).toHaveBeenCalledWith(
        'Catalysts',
        'missing-data',
        expect.stringContaining('afixos'),
      )
    }
  })
  it('não confunde tipo ausente com proibição atendida quando o percentual é desconhecido', () => {
    const input = request('Iron Ring', [{ ...goal('Life'), mode: 'forbidden' }])
    expect(satisfies(input.item!, input, catalog)).toBe(true)
    expect(satisfies({ ...input.item!, quality: undefined }, input, catalog)).toBe(false)
    expect(satisfies({ ...input.item!, quality: 3 }, input, catalog)).toBe(false)
  })
  it('compara alternativas agrupadas e ultrapassa um intervalo proibido', () => {
    const alternatives = ['Life', 'Mana'].map((type) => ({ ...goal(type), group: 'choice' }))
    const input = request(
      'Amber Amulet',
      [...alternatives, amount(3), { ...amount(4, 6), mode: 'forbidden' }],
      { qualityPerUse: 2, groups: { choice: 1 } },
    )
    const result = actions(input)
    expect(result.list).toHaveLength(2)
    for (const action of result.list) {
      expect(action.ingredients[0]!.quantity).toBe(4)
      expect(action.outcomes[0]!.item?.quality).toBe(8)
    }
  })
  it('exige ganho válido e verifica o intervalo inteiro antes de recomendar uma quantidade', () => {
    const input = request('Iron Ring', [goal('Fire'), amount(5, 5)])
    for (const qualityPerUse of [undefined, 0, -1, 0.5, 21]) {
      const result = actions({ ...input, qualityPerUse })
      expect(result.list).toEqual([])
      expect(result.report).toHaveBeenCalledWith(
        'Catalysts',
        'missing-data',
        expect.stringContaining('observado'),
      )
    }
    expect(actions({ ...input, qualityPerUse: 2 }).list).toEqual([])
    expect(actions({ ...input, qualityPerUse: 1 }).list[0]!.ingredients).toEqual([
      { name: "Xoph's Catalyst", quantity: 5 },
    ])
  })
})
