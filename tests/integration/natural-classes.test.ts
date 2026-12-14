import { describe, expect, it } from 'vitest'
import { optimize, planSchema, service } from '../../packages/contracts/index.js'
import { advance } from '../../packages/recipe-generator/index.js'
import {
  audit,
  augmentation,
  bases,
  checkExcluded,
  checkSnapshot,
  exclusion,
  fresh,
  gaps,
  request,
  synthetic,
  target,
  verify,
} from '../../scripts/validation/natural-classes.js'

const classes = [...new Set(bases.filter((b) => !exclusion(b)).map((b) => b.classId))].sort()
const base = (name: string) => bases.find((b) => b.name === name)!
const boots = base('Rough Greaves')

describe('Sorteio natural por classe e por base', () => {
  it('ativa os pesos da mesma revisão e confere os limites desta matriz', () => {
    checkSnapshot()
    expect(bases).toHaveLength(1316)
    expect(new Set(bases.map((b) => b.classId)).size).toBe(36)
    expect(classes).toHaveLength(34)
    expect(bases.filter((b) => !exclusion(b))).toHaveLength(1303)
  })
  it.each(classes)('%s · uma tentativa, com teste sintético separado se necessário', (classId) => {
    const candidate = bases.find((b) => b.classId === classId && !exclusion(b))!
    const row = audit(candidate, true)
    expect(row.blocked).toBeNull()
    expect(row.synthetic).toBe(row.missing > 0)
    expect(!!row.transmutation).toBe(!row.synthetic)
  })
  it('continua impedindo classes incompatíveis, o pool especial e a Waystone T16 mesmo com pesos sintéticos', () => {
    const blocked = bases.filter((b) => exclusion(b))
    expect(blocked.map((b) => b.classId).sort()).toEqual([
      'AssassinCoin',
      'AssassinCoin',
      ...Array<string>(6).fill('Body Armour'),
      'Map',
      ...Array<string>(4).fill('UltimatumKey'),
    ])
    for (const b of blocked) checkExcluded(fresh(b), true)
  })
  it('preserva a lacuna em uma linha concorrente mesmo sabendo todos os pesos do alvo', () => {
    const t = fresh(base('Jade Amulet'))
    const id = target(t)
    expect(gaps(t).length).toBeGreaterThan(0)
    expect(gaps(t).every((l) => l.mod.id !== id)).toBe(true)
    expect(verify(t)).toBeNull()
    const m = augmentation(t)!
    expect(m.occupied?.mod.side).toBe('suffix')
    expect(m.ilvl).toBe(t.ilvl)
    expect(verify(m)!.p).toBeGreaterThan(0)
  })
  it('distingue o nível do item já existente da compra e fecha apenas o lado ocupado', () => {
    const t = fresh(base('Withered Wand'))
    expect(verify(t)).toBeNull()
    const m = augmentation(t)!
    expect(m.occupied?.mod.side).toBe('prefix')
    expect(m.ilvl).toBeLessThan(t.ilvl)
    expect(m.pool.every((l) => l.mod.side === 'suffix' && l.tier.level <= m.ilvl)).toBe(true)
    expect(verify(m, { ...request(m), baseLevel: 83 })).toMatchObject({ ilvl: m.ilvl })
  })
  it('conta os valores inteiros de vida admitidos em dois tiers e mantém os demais no denominador', () => {
    const t = fresh(boots)
    const life = t.pool.find((l) => l.mod.group === 'IncreasedLife')!.mod
    const q = request(t, life.id)
    q.goals[0].min = 133
    q.goals[0].max = 148
    const recipe = optimize(planSchema.parse(q)).recipes[0]
    const step = recipe.steps[0]
    const total = t.pool.reduce((s, l) => s + l.weight!, 0)
    let hit = 0
    for (const { mod, tier, weight } of t.pool) {
      if (mod.id !== life.id) continue
      const count = tier.max! - tier.min! + 1
      for (let value = tier.min!; value <= tier.max!; value++)
        if (value >= 133 && value <= 148) hit += weight! / count
    }
    expect(step.roll?.eligible).toBe(t.pool.length)
    expect(step.roll?.totalWeight).toBe(total)
    expect(step.roll?.acceptedWeight).toBeCloseTo(hit, 10)
    expect(step.roll?.accepted).toHaveLength(2)
    expect(step.roll?.accepted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ tier: 2, min: 133, max: 139, fraction: 7 / 20 }),
        expect.objectContaining({ tier: 1, min: 140, max: 148, fraction: 9 / 20 }),
      ]),
    )
    expect(recipe.metrics?.probability).toBeCloseTo(hit / total, 12)
    const success = step.outcomes.find((o) => o.complete)!
    const after = advance(recipe, step.id, success.id)
    expect(after.item?.affixes[0].rolls).toHaveLength(2)
  })
  it('desligar os sorteios exclui a transmutação probabilística, inclusive nas prévias', () => {
    const t = fresh(boots)
    expect(verify(t)).toBeTruthy()
    const disabled = optimize(planSchema.parse({ ...request(t), naturalRolls: false }))
    expect(disabled.errors).toEqual([])
    expect(disabled.recipes.some((r) => r.priced || r.steps.some((s) => s.roll))).toBe(false)
    expect(disabled.warnings.join(' ')).toMatch(/desativad/i)
  })
})

describe('Cenários sintéticos de pesos manuais', () => {
  it('uma única ausência fora do alvo bloqueia a ação e sua reposição permite calculá-la', () => {
    const t = fresh(base('Ruby'))
    const q = request(t)
    const gap = gaps(t).find((l) => l.mod.id !== q.goals[0].id)!
    const simulated = synthetic(t)
    delete simulated[gap.tier.id]
    expect(verify(t, { ...q, weightOverrides: simulated })).toBeNull()
    const trial = verify(t, { ...q, weightOverrides: synthetic(t) })!
    expect(trial.p).toBeGreaterThan(0)
    expect(verify(t)).toBeNull()
  })
  it('substituir um peso concorrente altera só o denominador e não vaza ao próximo plano', () => {
    const t = fresh(boots)
    const initial = verify(t)!
    const other = t.pool.find((l) => l.mod.id !== initial.id)!
    const weightOverrides = { [other.tier.id]: other.weight! + 73 }
    const alternate = verify(t, { ...request(t), weightOverrides })!
    expect(alternate.hit).toBe(initial.hit)
    expect(alternate.total).toBe(initial.total + 73)
    expect(alternate.p).toBeLessThan(initial.p)
    expect(verify(t)).toEqual(initial)
  })
  it('exige base fixa, peso positivo e compatibilidade com o tier da base', () => {
    const t = fresh(boots)
    const q = request(t)
    const key = t.pool[0].tier.id
    const zero = { ...q, weightOverrides: { [key]: 0 } }
    const noBase = { ...q, baseId: undefined, weightOverrides: { [key]: 1 } }
    for (const invalid of [zero, noBase]) {
      expect(planSchema.safeParse(invalid).success).toBe(false)
      expect(optimize(invalid).errors.join(' ')).toMatch(/peso manual/i)
    }
    const other = fresh(base('Jade Amulet')).pool.find(
      (l) => !t.pool.some((row) => row.tier.id === l.tier.id),
    )!
    const bad = optimize(planSchema.parse({ ...q, weightOverrides: { [other.tier.id]: 2 } }))
    expect(bad.errors.join(' ')).toMatch(/tier incompatível/i)
    expect(bad.recipes).toEqual([])
  })
})

describe('Compra de Rough Greaves e reinício com preços de teste', () => {
  it.each([1, 29, 83])('ilvl %i · chance em três tentativas e custo até o primeiro acerto', (ilvl) => {
    const t = fresh(boots, ilvl)
    const lines = t.pool.filter((l) => l.mod.group === 'MovementVelocity')
    const id = lines[0].mod.id
    const total = t.pool.reduce((s, l) => s + l.weight!, 0)
    const hit = lines.reduce((s, l) => s + l.weight!, 0)
    const p = hit / total
    const q = {
      ...request(t, id),
      item: undefined,
      budget: 9,
      prices: { ['rough-greaves-ilvl-' + ilvl]: 2, 'orb-of-transmutation': 1 },
    }
    for (const objective of ['chance', 'cost'] as const) {
      const r = optimize(planSchema.parse({ ...q, objective }))
      expect(r.errors).toEqual([])
      expect(r.recommendedLevel).toBe(ilvl)
      const recipe = r.recipes[0]
      expect(recipe.priced).toBe(true)
      const [buy, draw] = recipe.steps
      expect(draw.roll).toMatchObject({
        totalWeight: total,
        acceptedWeight: hit,
        eligible: t.pool.length,
        status: 'ESTIMATED',
      })
      expect(draw.before?.ilvl).toBe(ilvl)
      expect(draw.outcomes.find((o) => o.complete)?.p).toBeCloseTo(p, 12)
      expect(recipe.metrics?.probability).toBeCloseTo(1 - (1 - p) ** 3, 12)
      expect(recipe.metrics?.expectedCost).toBeCloseTo(
        objective === 'cost' ? 3 / p : 3 * (1 + (1 - p) + (1 - p) ** 2),
        10,
      )
      if (objective === 'cost') continue
      let budget = 9
      for (let attempt = 1; attempt <= 3; attempt++) {
        const acquired = advance(recipe, buy.id, buy.outcomes[0].id, budget)
        expect(acquired.nextStepId).toBe(draw.id)
        expect(acquired.cost).toBe(2)
        const failed = advance(
          recipe,
          draw.id,
          draw.outcomes.find((o) => !o.complete)!.id,
          acquired.remaining,
        )
        budget = failed.remaining
        expect(failed.decision).toBe(attempt < 3 ? 'restart' : 'stop')
        expect(failed.nextStepId).toBe(attempt < 3 ? buy.id : null)
        expect(budget).toBe(9 - attempt * 3)
      }
    }
  })
})

it('Jade Amulet com pesos incompletos pausa na aplicação sem estimar o acerto', () => {
  const q = request(fresh(base('Jade Amulet')))
  const r = optimize(planSchema.parse(q)).recipes.find((r) => r.guided === 'roll' && r.priced)!
  expect(r.metrics).toBeNull()
  expect(r.firstAttempt).toBeUndefined()
  expect(r.attempt?.additional).toBe(1)
  const step = r.steps[0]
  const observed = { rarity: 'magic', affixes: [], unknownAffixes: 1 }
  expect(advance(r, step.id, step.outcomes[0].id, 1)).toMatchObject({
    decision: 'stop',
    cost: 1,
    remaining: 0,
    item: observed,
  })
  expect(() => advance(r, step.id, step.outcomes[0].id, 0)).toThrow(/saldo/)
  const input = { request: q, actionId: step.actionId }
  expect(service('validateAction', input)).toMatchObject({ valid: true, observation: true })
  expect(service('simulate', input)).toMatchObject({ item: observed, observation: true })
})
