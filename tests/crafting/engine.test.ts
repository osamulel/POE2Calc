import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { getCatalog } from '../../packages/game-data/index.js'
import {
  allocations,
  buildGraph,
  capabilities,
  eligibleModifiers,
  resourceId,
  satisfies,
  simulateAction,
  validateItem,
} from '../../packages/crafting-engine/index.js'
import { solve } from '../../packages/optimization-engine/index.js'
import { recipeFrom } from '../../packages/recipe-generator/index.js'
import type { Affix, Goal, Item, PlanRequest } from '../../packages/domain/index.js'
import bench from '../../data/reference/bench.json' with { type: 'json' }

// Preços sintéticos exclusivos destes testes. Bases, ações e intervalos são os do catálogo.
const c = getCatalog()
function base(name: string) {
  return c.bases.find((b) => b.name === name)!
}
const goal = (id: string, value?: string, min?: number): Goal => ({ id, value, min, mode: 'required' })
function request(name: string, goals: Goal[], extras: Partial<PlanRequest> = {}): PlanRequest {
  const b = base(name)
  return {
    classId: b.classId,
    baseId: b.id,
    goals,
    budget: 50,
    objective: 'cost',
    prices: {},
    owned: {},
    ...extras,
  }
}
function input(name: string, extra: Partial<Item> = {}): Item {
  const b = base(name)
  return { baseId: b.id, classId: b.classId, rarity: 'normal', affixes: [], ...extra }
}
function modifier(group: string) {
  return c.modifiers.find(
    (m) =>
      m.group === group &&
      m.classIds.includes('Boots') &&
      (!m.baseIds?.length || m.baseIds.includes(base('Ornate Greaves').id)),
  )!
}
const life = modifier('IncreasedLife').id
const cold = modifier('ColdResistance').id
const fire = modifier('FireResistance').id
const movement = modifier('MovementVelocity').id
function boots(affixes: Affix[], patch: Partial<Item> = {}): Item {
  return input('Ornate Greaves', {
    rarity: 'rare',
    affixes,
    ilvl: 80,
    sockets: 0,
    socketed: [],
    ...patch,
  })
}
function plan(r: PlanRequest, unpriced = false) {
  const result = buildGraph(r, c)
  const solution = solve(unpriced ? result.unpricedGraph : result.graph, r).strategies[0]
  expect(result.errors).toEqual([])
  expect(solution).toBeDefined()
  return recipeFrom(result, solution!, r, 'test', !unpriced)
}

describe('Estado, limites e alvos', () => {
  it('usa os limites especiais da base e não garante uma variante implícita', () => {
    const stats = (name: string, id: string) => capabilities(base(name), c).find((p) => p.id === id)
    expect(stats('Dusk Ring', 'freePrefixes')?.max).toBe(4)
    expect(stats('Dusk Ring', 'freeSuffixes')?.max).toBe(2)
    expect(stats('Penumbra Amulet', 'freePrefixes')?.max).toBe(5)
    expect(stats('Lament Amulet', 'freePrefixes')?.max).toBe(2)
    expect(stats('Lament Amulet', 'implicit')?.options?.join()).not.toContain('variant:')
    expect(stats('Twilight Longsword', 'sockets')).toBeUndefined()
  })
  it('recusa grupo repetido, raridade incorreta, valor ou tier impossível, ilvl e encaixes excedidos', () => {
    expect(validateItem(boots([{ id: life }, { id: life }]), c).join()).toMatch(/Grupo/)
    expect(validateItem(boots([{ id: life }, { id: movement }], { rarity: 'magic' }), c).join()).toMatch(
      /Prefixos/,
    )
    expect(validateItem(boots([{ id: movement, tier: 1, value: 30 }]), c).join()).toMatch(/Tier/)
    expect(validateItem(boots([{ id: movement, tier: 1 }]), c).join()).toMatch(/Item Level/)
    expect(validateItem(boots([], { sockets: 2 }), c).join()).toMatch(/encaixes/)
    expect(validateItem(boots([], { twiceCorrupted: true }), c).join()).toMatch(/corrupção/)
  })
  it('canaliza candidatos naturais por grupo, nível e proteção', () => {
    const item = boots([{ id: fire, value: 28 }])
    const pool = eligibleModifiers(item, c)
    expect(pool.length).toBeGreaterThan(0)
    expect(pool.some((m) => m.id === fire)).toBe(false)
    expect(pool.some((m) => m.tiers.some((t) => t.level > 80))).toBe(false)
    expect(eligibleModifiers({ ...item, mirrored: true }, c)).toEqual([])
  })
  it('grupos mínimos e condições proibidas indeterminadas não produzem falso sucesso', () => {
    const group = 'res'
    const r = request(
      'Ornate Greaves',
      [
        { ...goal(cold), group },
        { ...goal(fire, undefined, 25), group },
        { id: movement, mode: 'optional' },
        { id: life, mode: 'forbidden' },
      ],
      { groups: { [group]: 1 } },
    )
    expect(satisfies(boots([{ id: fire, value: 28 }]), r, c)).toBe(true)
    expect(satisfies(boots([{ id: fire, value: 28 }], { unknownAffixes: 1 }), r, c)).toBe(false)
    expect(
      satisfies(
        boots([
          { id: fire, value: 28 },
          { id: life, value: 55 },
        ]),
        r,
        c,
      ),
    ).toBe(false)
  })
  it('não troca dados ausentes por zero ou por ausência de uma linha', () => {
    const item = boots([{ id: life, tierId: 'IncreasedLife3' }])
    expect(satisfies(item, request('Ornate Greaves', [goal(life, undefined, 30)]), c)).toBe(true)
    expect(satisfies(item, request('Ornate Greaves', [goal(life, undefined, 34)]), c)).toBe(false)
    expect(satisfies(item, request('Ornate Greaves', [goal('quality', undefined, 0)]), c)).toBe(false)
  })
  it('encerra o objetivo existente sem gastar em qualquer orçamento', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 100 }), (budget) => {
        const r = request('Ornate Greaves', [goal(movement, undefined, 30)], {
          budget,
          item: boots([{ id: movement, value: 30 }], { mirrored: true }),
        })
        const p = plan(r)
        expect(p.metrics?.expectedCost).toBe(0)
        expect(p.shopping).toHaveLength(0)
        expect(p.steps).toHaveLength(0)
      }),
      { numRuns: 20 },
    )
  })
  it('registra exclusão de mecânica desativada e lacunas de pesos', () => {
    const result = buildGraph(request('Ornate Greaves', [goal(life)]), c)
    expect(result.audit.some((a) => a.action === 'Omen of Recombination' && a.status === 'rule')).toBe(
      true,
    )
    expect(
      result.audit.some((a) => a.status === 'missing-data' && a.reason.includes('Pesos naturais')),
    ).toBe(true)
    expect(result.graph.states[result.graph.start]?.actions).toHaveLength(0)
    expect(result.missingPrices.length).toBeGreaterThan(0)
  })
})
describe('Ramos de execução do catálogo', () => {
  it('agrega dano físico local, preservando limites de valor e arredondamento', () => {
    const p = plan(
      request('Gemini Bow', [goal('physicalMinimum', undefined, 125)], {
        prices: { 'magic-gemini-bow-localincreasedphysicaldamagepercent8': 3, 'essence-of-abrasion': 2 },
      }),
    )
    expect(p.metrics?.expectedCost).toBe(5)
    expect(p.steps.at(-1)?.outcomes[0]?.label).toContain('132–151')
  })
  it('não garante componentes ao espelhar nem permite editar item santificado', () => {
    const r = request('Ornate Greaves', [goal('mirrored', 'true')], {
      item: boots([], { sockets: 1, socketed: ['Desert Rune'] }),
      prices: { 'mirror-of-kalandra': 1 },
    })
    for (const item of [r.item!, boots([], { sanctified: true })]) {
      const g = buildGraph({ ...r, item }, c)
      expect(solve(g.graph, r).strategies).toHaveLength(0)
    }
  })
  it('permite meta de fratura agregada apenas com pelo menos quatro linhas naturais confirmadas', () => {
    const item = boots([{ id: life }, { id: movement }, { id: cold }, { id: fire }], {
      desecration: 'none',
    })
    const r = request('Ornate Greaves', [goal('fractured', 'true')], {
      item,
      prices: { 'fracturing-orb': 3 },
    })
    expect(plan(r).steps[0]?.outcomes[0]?.after).toMatchObject({
      fractured: true,
      affixes: item.affixes,
    })
    const incomplete = { ...item, affixes: item.affixes.slice(1) }
    for (const altered of [
      incomplete,
      { ...incomplete, unknownAffixes: 1 },
      { ...item, desecration: undefined },
    ]) {
      expect(solve(buildGraph({ ...r, item: altered }, c).graph, r).strategies).toHaveLength(0)
    }
    expect(
      solve(buildGraph({ ...r, goals: [...r.goals, goal(life)] }, c).graph, r).strategies,
    ).toHaveLength(0)
  })
  it('restringe variantes elevadas pelo conjunto de tiers e pelo Item Level observado', () => {
    const r = request('Ornate Greaves', [goal('affixCount', undefined, 2), goal('rarity', 'magic')], {
      prices: {
        'orb-of-augmentation': 4,
        'greater-orb-of-augmentation': 2,
        'perfect-orb-of-augmentation': 1,
      },
      item: boots([{ id: life }], { rarity: 'magic', ilvl: 82 }),
    })
    const p = plan(r)
    expect(p.steps[0]?.actionId).toBe('perfect-orb-of-augmentation')
    expect(p.steps[0]?.requirements.join()).toContain('70')
    expect(p.steps[0]?.outcomes[0]?.after?.unknownAffixes).toBe(1)
    const lower = request('Rough Greaves', r.goals, {
      prices: r.prices,
      item: input('Rough Greaves', { ilvl: 51, rarity: 'magic', affixes: [{ id: life }] }),
    })
    expect(plan(lower).steps[0]?.actionId).toBe('greater-orb-of-augmentation')
    expect(plan({ ...lower, item: { ...lower.item!, ilvl: 15 } }).steps[0]?.actionId).toBe(
      'orb-of-augmentation',
    )
    const map = request('Waystone (Tier 1)', [goal('rarity', 'magic')], {
      prices: { 'perfect-orb-of-transmutation': 2 },
      item: input('Waystone (Tier 1)', { ilvl: 82 }),
    })
    // Fica o melhor tier disponível de cada tipo mesmo quando todos são nível 1.
    expect(plan(map).steps[0]?.actionId).toBe('perfect-orb-of-transmutation')
    const below = { ...map, item: { ...map.item!, ilvl: 69 } }
    expect(solve(buildGraph(below, c).graph, below).strategies).toHaveLength(0)
  })
  it('conta afixos sem inferir tipo, lado ou valor aleatório', () => {
    const r = request('Ornate Greaves', [goal('affixCount', undefined, 6)], {
      prices: {
        'ornate-greaves': 1,
        'orb-of-alchemy': 1,
        'exalted-orb': 1,
        'omen-of-greater-exaltation': 0.5,
      },
    })
    const p = plan(r)
    expect(p.metrics?.expectedCost).toBe(3.5)
    expect(p.steps.at(-1)?.outcomes[0]?.after).toMatchObject({ unknownAffixes: 6, affixes: [] })
    expect(
      plan({ ...r, prices: { ...r.prices, 'omen-of-greater-exaltation': 3 } }).metrics?.expectedCost,
    ).toBe(4)
    const forbidden: Goal = { id: fire, mode: 'forbidden' }
    expect(
      solve(buildGraph({ ...r, goals: [...r.goals, forbidden] }, c).graph, r).strategies,
    ).toHaveLength(0)
  })
  it('combina uma base Magic, o tier garantido e um encaixe, independente da ordem de cadastro', () => {
    const r = request(
      'Ornate Greaves',
      [goal(movement, undefined, 30), goal(life, undefined, 30), goal('sockets', undefined, 1)],
      {
        prices: {
          'magic-ornate-greaves-movementvelocity5-ilvl-70': 5,
          'lesser-essence-of-the-body': 2,
          'artificers-orb': 1,
        },
      },
    )
    const p = plan(r)
    expect(p.metrics?.expectedCost).toBe(8)
    expect(p.shopping.map((s) => s.name)).toContain('Lesser Essence of the Body')
    const graph = buildGraph(r, {
      ...c,
      bases: c.bases.toReversed(),
      modifiers: c.modifiers.toReversed(),
      essences: c.essences?.toReversed(),
    })
    expect(graph.minimumLevel).toBe(70)
    expect(solve(graph.graph, r).strategies[0]?.expectedCost).toBe(8)
  })
  it('muda simultaneamente plano, compras e instruções após trocar apenas preços', () => {
    for (const objective of ['chance', 'cost'] as const) {
      const r = request('Ornate Greaves', [goal('sockets', undefined, 1)], {
        item: boots([]),
        objective,
        prices: { 'artificers-orb': 3, 'artificers-shard': 1 },
      })
      const direct = plan(r)
      const shards = plan({ ...r, prices: { ...r.prices, 'artificers-orb': 20 } })
      expect(direct.shopping.map((x) => x.name)).toEqual(["Artificer's Orb"])
      expect(shards.shopping.map((x) => x.name)).toEqual(["Artificer's Shard"])
      expect(shards.shopping[0]?.quantity).toBe(10)
      expect(direct.steps[0]!.actionId).not.toEqual(shards.steps[0]!.actionId)
      expect(shards.steps[0]!.instructions[0]).toContain("Artificer's Shard")
    }
  })
  it('mantém a resistência única como candidata e impede Flux ambíguo ou fraturado', () => {
    const r = request('Ornate Greaves', [goal(fire, undefined, 26), goal(movement, undefined, 30)], {
      prices: { 'blazing-flux': 1 },
      item: boots([
        { id: cold, value: 27 },
        { id: movement, value: 30 },
      ]),
    })
    const p = plan(r)
    expect(p.steps[0]?.name).toBe('Blazing Flux')
    expect(p.steps[0]?.outcomes[0]?.after?.affixes).toContainEqual(
      expect.objectContaining({ id: fire, tierId: 'FireResist5' }),
    )
    for (const extra of [
      [{ id: cold, value: 27, fractured: true }],
      [
        { id: cold, value: 27 },
        { id: modifier('LightningResistance').id, value: 40 },
      ],
    ]) {
      const g = buildGraph({ ...r, item: boots(extra) }, c)
      expect(g.details[g.graph.start]?.['blazing-flux']).toBeUndefined()
    }
  })
  it('produz uma remoção garantida com um único alvo de um lado e mantém a linha exigida', () => {
    const r = request('Ornate Greaves', [goal(movement), { id: fire, mode: 'forbidden' }], {
      item: boots([
        { id: fire, value: 28 },
        { id: movement, value: 30 },
      ]),
      prices: { 'orb-of-annulment': 1, 'omen-of-dextral-annulment': 2 },
    })
    const p = plan(r)
    expect(p.metrics?.expectedCost).toBe(3)
    expect(p.shopping.map((x) => x.name)).toContain('Omen of Dextral Annulment')
    expect(p.steps[0]?.outcomes[0]?.after?.affixes).toEqual([{ id: movement, value: 30 }])
  })
  it('aceita pulo direto de dois para cinco encaixes e descarta compras intermediárias', () => {
    const r = request('Fireball', [goal('sockets', undefined, 5), goal('quality', undefined, 20)], {
      item: input('Fireball', { quality: 5, gemLevel: 4, sockets: 2 }),
      prices: { 'perfect-jewellers-orb': 3, 'gemcutters-prism': 2 },
      owned: { 'gemcutters-prism': 1 },
    })
    const p = plan(r)
    expect(p.shopping).toHaveLength(2)
    expect(p.metrics?.expectedCost).toBe(7)
    expect(p.economicCost).toBe(9)
    expect(p.steps.at(-1)?.outcomes[0]?.complete).toBe(true)
  })
  it('oferece a compra de uma base Rare alternativa sem perder a identidade do item atual', () => {
    const r = request('Ornate Greaves', [goal('rarity', 'rare')], {
      starts: [{ item: boots([{ id: life }]), price: 5 }],
      prices: { 'orb-of-alchemy': 6, 'ornate-greaves': 1 },
    })
    expect(plan(r).metrics?.expectedCost).toBe(5)
  })
  it('não fabrica pesos de geração para o alvo de raridade', () => {
    const r = request('Ornate Greaves', [goal('rarity', 'rare')], {
      prices: { 'ornate-greaves': 1, 'orb-of-alchemy': 3 },
    })
    expect(plan(r).steps.at(-1)?.outcomes[0]?.after?.unknownAffixes).toBe(4)
    const blocked = buildGraph({ ...r, goals: [...r.goals, { id: life, mode: 'forbidden' }] }, c)
    expect(solve(blocked.graph, r).strategies).toHaveLength(0)
  })
  it('desconta as emoções disponíveis, preserva a ordem e declara a troca da passiva', () => {
    const r = request('Gold Amulet', [goal('allocation', 'Insulated Treads')], {
      item: input('Gold Amulet', { allocation: 'Deep Chalice' }),
      prices: { 'diluted-liquid-ire': 3 },
      owned: { 'diluted-liquid-ire': 2 },
    })
    const p = plan(r)
    expect(Object.keys(allocations)).toHaveLength(959)
    expect(p.shopping).toMatchObject([{ quantity: 3, owned: 2, additional: 3 }])
    expect(p.steps[0]?.instructions.join(' ')).toContain(
      'Diluted Liquid Ire → Diluted Liquid Ire → Diluted Liquid Ire',
    )
    expect(p.steps[0]?.warnings.join(' ')).toContain('Deep Chalice')
  })
  it('restringe Augments por classe e não inclui Vision Rune', () => {
    const b = base('Rough Greaves')
    const options = capabilities(b, c).find((p) => p.id === 'socketed')!.options!
    expect(options).toContain('Desert Rune')
    expect(options).not.toContain('Vision Rune')
    const r = request(b.name, [goal('socketed', 'Desert Rune')], {
      prices: { 'artificers-orb': 2, 'desert-rune': 1, 'rough-greaves': 5 },
    })
    const p = plan(r)
    expect(p.metrics?.expectedCost).toBe(8)
    expect(p.steps.at(-1)?.outcomes[0]?.after?.socketed).toEqual(['Desert Rune'])
  })
  it.each([
    ['Expedition Logbook', 'encounter', 'Medved', "Medved's Saga"],
    ['Origin Core', 'identity', 'Origin Core', 'Formar Origin Core'],
    ['Simulacrum', 'identity', 'Simulacrum', 'Formar Simulacrum'],
    ['Revelatory Wombgift', 'identity', 'Revelatory Wombgift', 'Formar Revelatory Wombgift'],
  ])('prepara %s com os requisitos de acesso', (name, id, value, action) => {
    const p = plan(request(name, [goal(id, value)]), true)
    expect(p.steps.at(-1)?.name).toBe(action)
    expect(p.steps.at(-1)?.requirements.length).toBeGreaterThan(0)
  })
  it('atinge todos os resultados das receitas de bancada reconciliadas com o patch', () => {
    for (const row of bench) {
      const prices = Object.fromEntries(row.inputs.map((name) => [resourceId(name), 1]))
      const p = plan(request(row.output, [goal('identity', row.output)], { prices }))
      expect(p.steps[0]!.outcomes[0]?.complete).toBe(true)
      expect(p.metrics?.expectedCost).toBe(row.inputs.length)
      expect(p.shopping.reduce((n, r) => n + r.quantity, 0)).toBe(row.inputs.length)
    }
  })
})
describe('Estimativa com sobrevivência, perda e recompra', () => {
  it.each(['cost', 'chance'] as const)(
    'mantém falhas e desconta o item a cada nova compra (%s)',
    (objective) => {
      const r = request('Fireball', [goal('twiceCorrupted', 'true')], {
        budget: 10,
        objective,
        prices: { fireball: 1, 'vaal-orb': 1, 'crystallised-corruption': 2 },
      })
      const result = buildGraph(r, c)
      const p = plan(r)
      expect(result.warnings.join(' ')).toContain('ESTIMATIVA')
      expect(p.metrics?.probability).toBeCloseTo(0.75)
      expect(p.metrics?.expectedCost).toBeCloseTo(objective === 'cost' ? 8 : 6)
      expect(p.shopping.find((row) => row.id === 'fireball')?.expected).toBeCloseTo(
        objective === 'cost' ? 2 : 1.5,
      )
      const step = p.steps.at(-1)!
      expect(step.name).toContain('ESTIMATIVA')
      expect(step.outcomes).toHaveLength(2)
      expect(step.outcomes[1]).toMatchObject({ after: null, decision: 'restart' })
      const sample = () => simulateAction(result, step.stateId, step.actionId, 42)
      expect(sample()).toEqual(sample())
      expect(() => simulateAction(result, step.stateId, 'acao-invalida', 42)).toThrow()
    },
  )
  it('não duplica inventário inicial no reinício', () => {
    const r = request('Gold Amulet', [goal('twiceCorrupted', 'true')], {
      owned: { 'corrupted-gold-amulet': 1 },
      prices: { 'corrupted-gold-amulet': 2, 'architects-orb': 3 },
    })
    expect(plan(r).metrics?.expectedCost).toBeCloseTo(8)
  })
  it('não presume o efeito secundário de uma corrupção', () => {
    const r = request('Fireball', [goal('twiceCorrupted', 'true'), goal('sockets', undefined, 5)])
    expect(solve(buildGraph(r, c).unpricedGraph, r).strategies).toHaveLength(0)
  })
})
