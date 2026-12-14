import { readFileSync, writeFileSync } from 'node:fs'
import rows from '../../data/reference/actions.json' with { type: 'json' }
import { describe, expect, it } from 'vitest'
import { buildGraph, resourceId, satisfies } from '../../packages/crafting-engine/index.js'
import { indexModifiers } from '../../packages/crafting-engine/capabilities.js'
import { affixCount, overlaps } from '../../packages/crafting-engine/targets.js'
import { catalogVersion, getCatalog } from '../../packages/game-data/index.js'
import { solve } from '../../packages/optimization-engine/index.js'
import { advance, recipeFrom } from '../../packages/recipe-generator/index.js'
import type { Affix, Base, Goal, Item, PlanRequest } from '../../packages/domain/index.js'

// Valores de preço e estoque são cenários controlados. O catálogo ativo define as linhas.
const catalog = getCatalog()
const base = (name: string) => catalog.bases.find((b) => b.name === name)!
const sin = 'Omen of Sinistral Crystallisation'
const dex = 'Omen of Dextral Crystallisation'
const goal = (id: string, extra: Partial<Goal> = {}): Goal => ({ id, mode: 'required', ...extra })
function affix(b: Base, group: string, tierId?: string): Affix {
  const mod = [...indexModifiers(b, catalog).values()].find(
    (m) => m.group === group && m.source === 'natural',
  )!
  return { id: mod.id, ...(tierId ? { tierId } : {}) }
}
function rare(b: Base, affixes: Affix[]): Item {
  return { classId: b.classId, baseId: b.id, rarity: 'rare', ilvl: 82, affixes }
}
function query(
  item: Item,
  goals: Goal[],
  prices: Record<string, number>,
  patch: Partial<PlanRequest> = {},
): PlanRequest {
  return {
    classId: item.classId,
    baseId: item.baseId,
    item,
    goals,
    prices,
    naturalRolls: false,
    objective: 'cost',
    owned: {},
    budget: 50,
    ...patch,
  }
}
function plan(request: PlanRequest) {
  const result = buildGraph(request, catalog)
  expect(result.errors).toEqual([])
  const strategy = solve(result.graph, request).strategies[0]
  return strategy ? recipeFrom(result, strategy, request, catalogVersion.patch, true) : undefined
}

describe('Substituição com Perfect e Corrupted Essences', () => {
  it('atravessa as 98 associações de classe nos dois sentidos de Crystallisation, da peça ao tutorial', () => {
    const evidence = new Map<
      string,
      {
        actionId: string
        classId: string
        baseId: string
        patch: string
        engine: boolean
        planner: boolean
        tutorial: boolean
        verified: boolean
        test: string
      }
    >()
    const cases = new Set<string>()
    const pairs = new Set<string>()
    const materials = new Set<string>()
    for (const essence of catalog.essences ?? []) {
      if (!/\/Currency(?:Perfect|Corrupted)Essence/.test(essence.id)) continue
      for (const [classId, tierId] of Object.entries(essence.mods)) {
        const b = catalog.bases.find((b) => b.classId === classId)!
        const mods = [...indexModifiers(b, catalog).values()]
        const target = mods.find((m) => m.tiers.some((t) => t.id === tierId))!
        const disputed =
          essence.name === 'Essence of Hysteria' && ['Quiver', 'Focus', 'Body Armour'].includes(classId)
        const free = mods.filter(
          (m) => m.source === 'natural' && !overlaps(m, target) && m.tiers.some((t) => t.level <= 82),
        )
        const prefix = free.find((m) => m.side === 'prefix')!
        const suffix = free.find((m) => m.side === 'suffix' && !overlaps(m, prefix))!
        const [p, s] = [prefix, suffix].map((m) => ({
          id: m.id,
          tierId: m.tiers.find((t) => t.level <= 82)!.id,
        })) as [Affix, Affix]
        const item = rare(b, [p, s])
        for (const [omen, kept] of [
          [sin, s],
          [dex, p],
        ] as const) {
          const label = [essence.name, classId, omen].join(' · ')
          const request = query(item, [goal(target.id), goal(kept.id)], {
            [resourceId(omen)]: 2,
            [resourceId(essence.name)]: 3,
          })
          const recipe = plan(request)
          expect(recipe, label).toBeDefined()
          expect(recipe!.steps, label).toHaveLength(1)
          const step = recipe!.steps[0]!
          expect(
            step.resources.map((r) => r.name),
            label,
          ).toEqual([omen, essence.name])
          expect(step.instructions.join(' '), label).toContain(omen)
          expect(step.source, label).toContain('pathofexile2.com')
          expect(
            recipe!.shopping.map((r) => r.expected),
            label,
          ).toEqual([1, 1])
          const end = advance(recipe!, step.id, step.outcomes[0]!.id)
          expect(end, label).toMatchObject({ decision: 'success', cost: 5 })
          expect(end.item!.affixes, label).toEqual([
            kept,
            disputed
              ? { id: target.id, origin: 'essence' }
              : expect.objectContaining({ id: target.id, tierId, origin: 'essence' }),
          ])
          expect(satisfies(end.item!, request, catalog), label).toBe(true)
          if (disputed) {
            expect(step.warnings.join(' '), label).toContain('fontes divergem')
            expect(step.source, label).toContain('oldid=131808')
            const tier = target.tiers.find((t) => t.id === tierId)!
            const criteria: Partial<Goal>[] = [{ tier: tier.tier! }]
            if (tier.min !== null) criteria.push({ min: tier.min })
            for (const bounds of criteria)
              expect(
                plan({ ...request, goals: [goal(target.id, bounds), goal(kept.id)] }),
                label,
              ).toBeUndefined()
          }
          // Se outra essência sem divergência comprovar o par do Omen na mesma
          // classe, a evidência independente permanece válida.
          for (const resource of step.resources) {
            const row = rows.find(
              (r) =>
                r.availability === 'available' &&
                ['omens', 'essences'].includes(r.family) &&
                r.name === resource.name &&
                r.classIds.includes(classId),
            )
            expect(row, label).toBeDefined()
            const actionId = row!.id
            const key = actionId + '|' + classId
            if (!evidence.get(key)?.verified)
              evidence.set(key, {
                actionId,
                classId,
                baseId: b.id,
                patch: catalogVersion.patch,
                engine: true,
                planner: true,
                tutorial: true,
                verified: !disputed,
                test: 'tests/crafting/affix-extension.test.ts',
              })
          }
          cases.add(label)
          pairs.add(omen + ' ' + classId)
          materials.add(essence.name)
        }
      }
    }
    expect(cases.size).toBe(196)
    expect(pairs.size).toBe(54)
    expect(materials.size).toBe(22)
    const records = [...evidence.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([, record]) => record)
    expect(records).toHaveLength(152)
    expect(records.filter((row) => row.verified)).toHaveLength(147)
    const snapshot = new URL('./validated-affix-extension.json', import.meta.url)
    if (process.env.POE2CALC_WRITE_AFFIX_EXTENSION === '1')
      writeFileSync(snapshot, '[\n' + records.map((row) => JSON.stringify(row)).join(',\n') + '\n]\n')
    expect(records).toEqual(JSON.parse(readFileSync(snapshot, 'utf8')))
  }, 30000)

  const sceptre = base('Rattling Sceptre')
  const minion = affix(
    sceptre,
    'IncreaseSocketedGemLevel',
    'GlobalMinionSpellSkillGemLevelWeaponPrefix3',
  )
  const spirit = affix(sceptre, 'LocalIncreasedSpiritPercent', 'LocalIncreasedSpiritPercent5')
  const intel = affix(sceptre, 'Intelligence')
  const aura = [...indexModifiers(sceptre, catalog).values()].find((m) =>
    m.tiers.some((t) => t.id === 'EssenceAuraEffect1'),
  )!
  const command = 'perfect-essence-of-command'
  const piece = rare(sceptre, [minion, spirit, intel])
  const all = [goal(minion.id, { min: 3 }), goal(spirit.id, { min: 40 }), goal(aura.id, { min: 15 })]
  const commandPrices = { [command]: 4, [resourceId(sin)]: 1, [resourceId(dex)]: 2 }

  it('preserva dois prefixos no cetro, com troca de um sufixo e desconto do Omen em estoque', () => {
    const req = query(piece, all, commandPrices, {
      objective: 'chance',
      budget: 4,
      owned: { [resourceId(dex)]: 1 },
    })
    const result = plan(req)!
    expect(result.steps[0]!.name).toBe(dex + ' + Perfect Essence of Command')
    expect(result.steps[0]!.outcomes[0]!.after!.affixes.slice(0, 2)).toEqual([minion, spirit])
    expect(result.metrics).toMatchObject({ probability: 1, expectedCost: 4 })
    expect(result.shopping.find((r) => r.id === resourceId(dex))).toMatchObject({
      quantity: 1,
      owned: 1,
      additional: 0,
    })
  })
  it('permite perda de qualquer linha se o único requisito é a adição garantida', () => {
    const req = query(piece, [goal(aura.id)], commandPrices)
    const result = plan(req)!
    const after = result.steps[0]!.outcomes[0]!.after!
    expect(result.metrics?.expectedCost).toBe(4)
    expect(after.unknownAffixes).toBe(2)
    expect(after.affixes).toHaveLength(1)
    expect(affixCount(after)).toBe(3)
    expect(satisfies(after, { ...req, goals: all }, catalog)).toBe(false)
    expect(satisfies(after, { ...req, goals: [goal(intel.id, { mode: 'forbidden' })] }, catalog)).toBe(
      false,
    )
    expect(plan(query(piece, all, { [command]: 4 }))).toBeUndefined()
  })
  it('com três sufixos exige que a perda libere uma vaga de sufixo e só preserva as linhas certas', () => {
    const item = rare(sceptre, [
      minion,
      spirit,
      intel,
      affix(sceptre, 'ManaRegeneration'),
      affix(sceptre, 'Strength'),
    ])
    const req = query(item, all, commandPrices)
    const result = plan(req)!
    expect(result.steps[0]!.name).toContain(dex)
    expect(result.steps[0]!.outcomes[0]!.after).toMatchObject({
      unknownAffixes: 2,
      affixes: [minion, spirit, { id: aura.id }],
    })
    expect(plan({ ...req, prices: { [command]: 1, [resourceId(sin)]: 1 } })).toBeUndefined()
    expect(plan({ ...req, goals: [...all, goal(intel.id)] })).toBeUndefined()
  })
  it('não assume um valor parcial, uma vaga extra, remoção de proteção ou ativação abaixo do nível', () => {
    expect(plan(query(piece, [goal(aura.id, { min: 16 })], commandPrices))).toBeUndefined()
    for (const patch of [
      { ilvl: 71 },
      { corrupted: true },
      { mirrored: true },
      { sanctified: true },
      { unknownAffixes: 1 },
      { affixes: [minion, spirit, { ...intel, fractured: true }] },
      { desecration: 'revealed' as const },
    ]) {
      expect(plan(query({ ...piece, ...patch }, all, commandPrices))).toBeUndefined()
    }
    const boots = base('Rough Greaves')
    const speed = affix(boots, 'MovementVelocity', 'MovementVelocity3')
    expect(
      plan(query(rare(boots, [speed]), [goal(speed.id, { min: 30 })], { 'essence-of-hysteria': 1 })),
    ).toBeUndefined()
  })
  it('registra a linha fraturada de Breach sem aumentar a qualidade medida na peça', () => {
    const b = base('Iron Ring')
    const item = { ...rare(b, [affix(b, 'IncreasedLife'), affix(b, 'AllAttributes')]), quality: 0 }
    const req = query(item, [goal('fractured', { value: 'true' })], { 'essence-of-the-breach': 1 })
    const step = plan(req)!.steps[0]!
    expect(step.outcomes[0]!.after).toMatchObject({
      quality: 0,
      affixes: [{ tierId: 'EssenceBreach', fractured: true, value: 20 }],
    })
  })
})

describe('Quantidade, vagas e proteção em anulações e adições', () => {
  const b = base('Ornate Greaves')
  const life = affix(b, 'IncreasedLife')
  const speed = affix(b, 'MovementVelocity')
  const fire = affix(b, 'FireResistance')
  const cold = affix(b, 'ColdResistance')
  const piece = rare(b, [life, speed, fire, cold])
  const annul = 'orb-of-annulment'
  const prefix = 'omen-of-sinistral-annulment'
  const suffix = 'omen-of-dextral-annulment'
  it('retira dois afixos sem inventar as linhas restantes', () => {
    const request = query(piece, [goal('affixCount', { min: 2, max: 2 })], { [annul]: 1 })
    const result = plan(request)!
    expect(result.metrics?.expectedCost).toBe(2)
    expect(result.steps.at(-1)!.outcomes[0]!.after).toMatchObject({ unknownAffixes: 2, affixes: [] })
    expect(plan({ ...request, goals: [...request.goals, goal(fire.id)] })).toBeUndefined()
    expect(
      plan({ ...request, goals: [...request.goals, goal(fire.id, { mode: 'forbidden' })] }),
    ).toBeUndefined()
  })
  it('consome um Omen por anulação quando a política exige um lado específico', () => {
    const req = query(
      piece,
      [goal('freePrefixes', { min: 3 }), goal(fire.id), goal(cold.id)],
      { [annul]: 1, [prefix]: 2, [suffix]: 1 },
      { owned: { [prefix]: 1 } },
    )
    const result = plan(req)!
    expect(result.metrics).toMatchObject({ probability: 1, expectedCost: 4 })
    expect(result.shopping.find((r) => r.id === prefix)).toMatchObject({
      quantity: 2,
      owned: 1,
      additional: 2,
    })
    expect(result.steps[0]!.instructions.join(' ')).toContain('Reative')
    expect(result.steps[0]!.outcomes[0]!.after!.affixes).toEqual([fire, cold])
  })
  it('libera uma vaga de sufixo sem antecipar qual resistência restou', () => {
    const request = query(piece, [goal('freeSuffixes', { min: 2 }), goal(life.id)], {
      [annul]: 2,
      [suffix]: 1,
    })
    const after = plan(request)!.steps[0]!.outcomes[0]!.after!
    expect(after.affixes).toEqual([life, speed])
    expect(after.unknownAffixes).toBe(1)
    expect(satisfies(after, request, catalog)).toBe(true)
    expect(satisfies(after, { ...request, goals: [goal(cold.id)] }, catalog)).toBe(false)
  })
  it('preserva uma linha fraturada e impõe a contagem atingível', () => {
    const kept = { ...life, fractured: true }
    const request = query(rare(b, [kept, fire, cold]), [goal('affixCount', { max: 1 }), goal(life.id)], {
      [annul]: 1,
    })
    expect(plan(request)!.steps[0]!.outcomes[0]!.after!.affixes).toEqual([kept])
    expect(plan({ ...request, goals: [goal('affixCount', { max: 0 })] })).toBeUndefined()
  })
  it.each([
    ['Greater', 35],
    ['Perfect', 50],
  ] as const)(
    'aplica Greater Exaltation com %s Exalted Orb e só garante o total de linhas',
    (kind, threshold) => {
      const currency = kind + ' Exalted Orb'
      const prices = { [resourceId(currency)]: 3, 'omen-of-greater-exaltation': 1 }
      const req = query(
        piece,
        [goal('freePrefixes', { max: 0 }), goal('freeSuffixes', { max: 0 })],
        prices,
      )
      const recipe = plan(req)!
      expect(recipe.metrics?.expectedCost).toBe(4)
      expect(recipe.steps[0]!.name).toBe('Omen of Greater Exaltation + ' + currency)
      expect(recipe.steps[0]!.instructions.join(' ')).toContain(currency)
      expect(recipe.steps[0]!.outcomes[0]!.after!.unknownAffixes).toBe(2)
      const low = base('Rough Greaves')
      const before = { ...rare(low, piece.affixes), ilvl: threshold - 1 }
      expect(plan({ ...req, baseId: low.id, item: before })).toBeUndefined()
      const five = rare(b, [...piece.affixes, affix(b, 'IncreasedMana')])
      const onlyOne = plan({ ...req, item: five })!
      expect(onlyOne.shopping.map((r) => r.name)).toEqual([currency])
    },
  )
})
