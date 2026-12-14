import { describe, expect, it } from 'vitest'
import { optimize, planSchema, service } from '../../packages/contracts/index.js'
import { satisfies } from '../../packages/crafting-engine/index.js'
import { getCatalog } from '../../packages/game-data/index.js'
import type { Item, PlanRequest } from '../../packages/domain/index.js'

// Preços e itens são entradas controladas. Nenhum peso é preenchido para produzir uma rota.
const cat = getCatalog()
const base = cat.bases.find((b) => b.name === 'Rattling Sceptre')!
const request: PlanRequest = {
  classId: 'Sceptre',
  goals: [
    { id: 'IncreaseSocketedGemLevel.natural.068310b5da7e', mode: 'required', min: 3 },
    { id: 'LocalIncreasedSpiritPercent.natural.29684b3e9579', mode: 'required', min: 40 },
  ],
  objective: 'cost',
  budget: 200,
  prices: {},
  owned: {},
}
const purchase = 'magic-rattling-sceptre-globalminionspellskillgemlevelweaponprefix3-ilvl-55'
const fixed = { ...request, baseId: base.id, baseLevel: 55 }
describe('Caso da captura e limites da estratégia', () => {
  it('apresenta métodos distintos, compara os quinze cetros e mantém as lacunas de preço', () => {
    const { recipes, minimumLevel, recommendedLevel, warnings } = optimize(request)
    expect(minimumLevel).toBe(55)
    expect(recommendedLevel).toBe(59)
    expect(warnings.join(' ')).not.toMatch(/Busca restrita/)
    const methods = recipes.map((r) => r.steps[1]!.actionId.replace(/^combine-/, ''))
    expect(methods.slice(0, 3)).toEqual([
      'roll-perfect-regal-orb',
      'roll-greater-regal-orb',
      'roll-regal-orb',
    ])
    expect(methods.slice(3).sort()).toEqual([
      'observe-greater-regal-orb',
      'observe-perfect-regal-orb',
      'observe-regal-orb',
    ])
    expect(recipes[0]!.firstAttempt).toBeCloseTo(400 / 13800, 12)
    expect(recipes[0]!.expectedAttempts).toBeCloseTo(34.5, 10)
    expect(recipes[0]!.restartChance).toBeCloseTo(1 - 400 / 13800, 12)
    expect(recipes[0]!.destructionChance).toBe(0)
    expect(recipes.every((r) => !r.priced && r.metrics === null && r.economicCost === null)).toBe(true)
    for (const r of recipes) {
      if (r.guided) {
        expect(r.guided).toBe('roll')
        expect(r.firstAttempt).toBeUndefined()
        expect(r.steps.at(-1)?.outcomes).toMatchObject([{ decision: 'stop', complete: false }])
        continue
      }
      const accepted = r.steps.flatMap((s) => s.outcomes).filter((o) => o.complete)
      expect(accepted.length).toBeGreaterThan(0)
      for (const o of accepted) expect(satisfies(o.after!, request, cat)).toBe(true)
    }
  })
  it('reserva a peça, sem afirmar um reinício que o saldo não permite', () => {
    const q: PlanRequest = {
      ...fixed,
      objective: 'chance',
      budget: 4,
      prices: { [purchase]: 3, 'perfect-regal-orb': 1 },
    }
    const r = optimize(q).recipes[0]!
    expect(r.priced).toBe(true)
    expect(r.firstAttempt).toBeCloseTo(400 / 14500, 12)
    expect(r.metrics?.probability).toBeCloseTo(r.firstAttempt!, 12)
    expect(r.restartChance).toBe(0)
    expect(r.destructionChance).toBe(0)
    expect(r.expectedAttempts).toBe(1)
    const second = optimize({ ...q, budget: 8 }).recipes[0]!
    expect(second.expectedAttempts).toBeCloseTo(2 - 400 / 14500, 12)
    expect(second.restartChance).toBeCloseTo(1 - 400 / 14500, 12)
    expect(second.metrics?.probability).toBeCloseTo(1 - (1 - 400 / 14500) ** 2, 12)
  })
  it('não transfere uma cotação para outro iLvl automático e não sobrepõe ofertas', () => {
    const prices = { [purchase]: 2, 'perfect-regal-orb': 1 }
    const plan = optimize({ ...request, baseId: base.id, prices })
    expect(plan.recommendedLevel).toBe(55)
    expect(plan.recipes[0]?.metrics?.expectedCost).toBeCloseTo(108.75)
    const other = optimize({
      ...request,
      baseId: base.id,
      prices: { ...prices, [purchase.replace('-55', '-59')]: 2 },
    })
    expect(other.recommendedLevel).toBe(59)
    expect(other.recipes[0]?.metrics?.expectedCost).toBeCloseTo(103.5)
    const stock = { ...fixed, prices, owned: { [purchase]: 1 }, objective: 'chance' as const, budget: 7 }
    const same = optimize(stock).recipes[0]!
    expect(same.steps[0]!.cost).toBe(0)
    expect(same.steps[1]!.outcomes.find((o) => !o.complete)?.decision).toBe('restart')
    for (const baseLevel of [59, 85]) {
      const wrong = optimize({ ...stock, baseLevel })
      expect(wrong.recipes.some((r) => r.priced)).toBe(false)
      expect(wrong.recipes[0]?.steps[0]?.resources[0]?.owned).toBe(0)
    }
  })
  it('respeita o limite de nível e a escolha de desativar as hipóteses', () => {
    expect(optimize({ ...fixed, baseLevel: 54 }).recipes).toEqual([])
    const strict = optimize({ ...fixed, naturalRolls: false })
    expect(strict.recipes).toEqual([])
    expect(strict.warnings.join(' ')).toMatch(/desativados/)
    expect(planSchema.safeParse({ ...request, weightOverrides: { unk: 400 } }).success).toBe(false)
    expect(optimize({ ...fixed, weightOverrides: { unk: 400 } }).errors.join(' ')).toContain(
      'Peso manual inválido',
    )
  })
  it('valida incrementos inteiros, afixos de únicos e valores contraditórios', () => {
    const item: Item = {
      classId: base.classId,
      baseId: base.id,
      rarity: 'magic',
      ilvl: 55,
      affixes: [{ id: request.goals[1]!.id, value: 39.5 }],
    }
    const validate = (item: Item) => (service('validate', { item }) as { errors: string[] }).errors
    expect(validate(item).length).toBeGreaterThan(0)
    const valid = { ...item, affixes: [{ id: request.goals[1]!.id, value: 40 }] }
    expect(validate(valid)).toEqual([])
    expect(validate({ ...valid, rarity: 'unique' }).length).toBeGreaterThan(0)
    expect(
      validate({ ...valid, affixes: [{ ...valid.affixes[0], tierId: 'LocalIncreasedSpiritPercent1' }] })
        .length,
    ).toBeGreaterThan(0)
  })
  it('mantém um caminho para seis afixos distintos no modo de busca reduzido', () => {
    const b = cat.bases.find((v) => v.name === 'Ornate Greaves')!
    const mods = cat.modifiers.filter(
      (m) =>
        m.source === 'natural' &&
        m.classIds.includes('Boots') &&
        (!m.baseIds || m.baseIds.includes(b.id)),
    )
    const goals = ['prefix', 'suffix'].flatMap((side) =>
      mods
        .filter((m, i) => m.side === side && i === mods.findIndex((j) => j.group === m.group))
        .slice(0, 3)
        .map((m) => ({ id: m.id, mode: 'required' as const })),
    )
    const plan = { ...request, classId: b.classId, baseId: b.id, baseLevel: 83, goals }
    const r = optimize(plan)
    expect(goals).toHaveLength(6)
    expect(r.warnings.join(' ')).toContain('agrupando')
    expect(r.recipes[0]?.firstAttempt).toBeGreaterThan(0)
    const ends = r.recipes[0]!.steps.flatMap((s) => s.outcomes).filter((o) => o.complete)
    expect(ends.length).toBeGreaterThan(0)
    for (const o of ends) {
      expect(o.after?.affixes.length).toBe(6)
      expect(satisfies(o.after!, plan, cat)).toBe(true)
    }
  }, 20000)
  it('leva o nome e a passiva observados até os filtros manuais', () => {
    const result = service('baseSearch', {
      base: 'Stellar Amulet',
      rarity: 'unique',
      uniqueName: 'Astramentis',
      allocation: 'Insulated Treads',
    }) as { filters: string[] }
    expect(result.filters).toContain('Nome do único · Astramentis')
    expect(result.filters).toContain('Passiva alocada · Insulated Treads')
  })
})
