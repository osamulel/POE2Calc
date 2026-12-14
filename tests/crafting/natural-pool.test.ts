import { describe, expect, it } from 'vitest'
import rows from '../../data/reference/actions.json' with { type: 'json' }
import { naturalPools, type NaturalPool } from '../../packages/crafting-engine/natural-pool.js'
import { contextFor } from '../../packages/crafting-engine/targets.js'
import type { Context } from '../../packages/crafting-engine/types.js'
import type { Affix, Base, Item } from '../../packages/domain/index.js'
import { getCatalog } from '../../packages/game-data/index.js'

const catalog = getCatalog()
const normal = 'Orb of Transmutation'
const augment = 'Orb of Augmentation'
const regal = 'Regal Orb'
const exalt = 'Exalted Orb'
const sinistral = 'Omen of Sinistral Exaltation'
const dextral = 'Omen of Dextral Exaltation'
function make(base: Base) {
  return contextFor(base, catalog, {
    classId: base.classId,
    baseId: base.id,
    goals: [],
    prices: {},
    owned: {},
    objective: 'cost',
    budget: 0,
  })
}
function byName(name: string) {
  return make(catalog.bases.find((b) => b.name === name)!)
}
const sceptre = byName('Rattling Sceptre')
function state(ctx: Context, changes: Partial<Item> = {}): Item {
  return {
    classId: ctx.base.classId,
    baseId: ctx.base.id,
    ilvl: 82,
    rarity: 'normal',
    affixes: [],
    ...changes,
  }
}
function line(ctx: Context, group: string): Affix {
  const m = [...ctx.modifiers.values()].find((m) => m.source === 'natural' && m.group === group)!
  return { id: m.id }
}
const minion: Affix = {
  ...line(sceptre, 'IncreaseSocketedGemLevel'),
  tierId: 'GlobalMinionSpellSkillGemLevelWeaponPrefix3',
}
const spirit: Affix = {
  ...line(sceptre, 'LocalIncreasedSpiritPercent'),
  tierId: 'LocalIncreasedSpiritPercent5',
}
function roll(ctx: Context, item: Partial<Item>, name: string, omen?: string) {
  const pool = naturalPools(state(ctx, item), ctx).find((p) => p.name === name && p.omen === omen)
  expect(pool, name + ' ' + (omen ?? '')).toBeDefined()
  return pool!
}
function tiers(pool: NaturalPool, group: string) {
  return pool.candidates.filter((c) => c.mod.group === group).map((c) => c.tier)
}

describe('Cetro com +3 ao nível de habilidades de lacaios e pelo menos 40% de Spirit', () => {
  it('confere posição, nível, intervalo de Spirit e contagem independente no ilvl mínimo de +3', () => {
    const pool = roll(sceptre, { ilvl: 55 }, 'Greater ' + normal)
    expect(pool).toMatchObject({ rarity: 'magic', threshold: 44 })
    expect(pool.candidates).toHaveLength(29)
    expect(pool.candidates.filter((c) => c.mod.side === 'prefix')).toHaveLength(14)
    expect(tiers(pool, 'IncreaseSocketedGemLevel')).toMatchObject([
      { id: minion.tierId, level: 55, min: 3, max: 3 },
    ])
    expect(tiers(pool, 'LocalIncreasedSpiritPercent')).toMatchObject([
      { id: spirit.tierId, level: 46, min: 45, max: 50 },
    ])
    const ordinary = roll(sceptre, { ilvl: 55 }, normal)
    expect(ordinary.candidates).toHaveLength(106)
    expect(tiers(ordinary, 'LocalIncreasedSpiritPercent')).toContainEqual(
      expect.objectContaining({ level: 33, min: 39, max: 44 }),
    )
    expect(
      tiers(roll(sceptre, { ilvl: 54 }, normal), 'IncreaseSocketedGemLevel').every((t) => t.max! < 3),
    ).toBe(true)
    for (const affix of [minion, spirit]) {
      expect(pool.candidates.find((c) => c.mod.id === affix.id)?.mod.side).toBe('prefix')
    }
  })
  it('uma promoção pode acrescentar o outro prefixo, uma Augmentation não pode', () => {
    for (const [first, second] of [
      [minion, spirit],
      [spirit, minion],
    ] as const) {
      const magic: Partial<Item> = { rarity: 'magic', affixes: [first], ilvl: 55 }
      const addition = roll(sceptre, magic, 'Greater ' + augment)
      expect(addition.candidates.every((c) => c.mod.side === 'suffix')).toBe(true)
      const upgrade = roll(sceptre, magic, 'Perfect ' + regal)
      expect(upgrade).toMatchObject({ rarity: 'rare', threshold: 50 })
      expect(upgrade.candidates).toHaveLength(21)
      expect(upgrade.candidates.some((c) => c.mod.id === first.id)).toBe(false)
      expect(upgrade.candidates.some((c) => c.tier.id === second.tierId)).toBe(true)
    }
  })
  it('o piso de 70 mantém o +3 até liberar o +4 em 78, sem confundir as duas linhas de Spirit', () => {
    const before = roll(sceptre, { ilvl: 77 }, 'Perfect ' + normal)
    const after = roll(sceptre, { ilvl: 78 }, 'Perfect ' + normal)
    expect(tiers(before, 'IncreaseSocketedGemLevel').map((t) => t.min)).toEqual([3])
    expect(tiers(after, 'IncreaseSocketedGemLevel').map((t) => t.min)).toEqual([4])
    for (const group of ['LocalIncreasedSpiritPercent', 'LocalIncreasedSpiritAndMana'])
      expect(tiers(after, group)).toHaveLength(1)
  })
})

describe('Moedas, restrições e omens', () => {
  const early = line(sceptre, 'IncreasedMana')
  it.each([
    [normal, 'normal', 44, 70],
    [augment, 'magic', 44, 70],
    [regal, 'magic', 35, 50],
    [exalt, 'rare', 35, 50],
  ] as const)('valida o ilvl exato nos dois cortes de %s', (name, rarity, greater, perfect) => {
    const available = (ilvl: number) =>
      naturalPools(
        state(sceptre, { rarity, ilvl, affixes: rarity === 'normal' ? [] : [early] }),
        sceptre,
      )
        .filter((p) => !p.omen && p.name.endsWith(name))
        .map((p) => p.threshold)
        .sort((a, b) => a - b)
    expect(available(greater - 1)).toEqual([0])
    expect(available(greater)).toEqual([0, greater])
    expect(available(perfect - 1)).toEqual([0, greater])
    expect(available(perfect)).toEqual([0, greater, perfect])
  })
  it('particiona cada versão pelo lado escolhido e só admite Exaltation nas três versões de Exalted', () => {
    const item = state(sceptre, { rarity: 'rare', affixes: [minion, spirit] })
    const snapshot = structuredClone(item)
    const all = naturalPools(item, sceptre)
    expect(all).toHaveLength(9)
    for (const name of [exalt, 'Greater ' + exalt, 'Perfect ' + exalt]) {
      const whole = roll(sceptre, item, name)
      const p = roll(sceptre, item, name, sinistral)
      const s = roll(sceptre, item, name, dextral)
      expect(p.side).toBe('prefix')
      expect(s.side).toBe('suffix')
      for (const pool of [p, s]) {
        expect(pool.candidates).toEqual(whole.candidates.filter((c) => c.mod.side === pool.side))
      }
      expect(p.candidates.length + s.candidates.length).toBe(whole.candidates.length)
    }
    expect(item).toEqual(snapshot)
    const magic = naturalPools(
      { ...item, rarity: 'magic', affixes: [minion, line(sceptre, 'Intelligence')] },
      sceptre,
    )
    expect(magic.map((p) => p.name)).toEqual([regal, 'Greater ' + regal, 'Perfect ' + regal])
    expect(magic.every((p) => !p.omen)).toBe(true)
  })
  it('aplica a exceção por tipo e o bloqueio por grupo, inclusive numa linha fraturada', () => {
    const ctx = byName('Ashen Staff')
    const group = 'IncreaseSocketedGemLevel'
    const candidates = roll(ctx, { ilvl: 70 }, 'Perfect ' + normal).candidates.filter(
      (c) => c.mod.group === group,
    )
    expect(candidates).toHaveLength(2)
    expect(new Set(candidates.map((c) => c.mod.id)).size).toBe(2)
    expect(candidates.every((c) => c.tier.level === 55)).toBe(true)
    const item = state(ctx, {
      rarity: 'rare',
      fractured: true,
      affixes: [{ id: candidates[0]!.mod.id, fractured: true }],
    })
    const pools = naturalPools(item, ctx)
    expect(pools.length).toBeGreaterThan(0)
    expect(pools.every((p) => !tiers(p, group).length)).toBe(true)
  })
  it('respeita a capacidade especial da base e omite resultados vazios', () => {
    const ring = byName('Penumbra Ring')
    const affixes = ['AllAttributes', 'ColdDamage', 'FireDamage', 'LightningDamage'].map((g) =>
      line(ring, g),
    )
    const partial = state(ring, { rarity: 'rare', affixes })
    const open = naturalPools(partial, ring)
    expect(open).toHaveLength(6)
    expect(
      open.every((p) => p.omen !== dextral && p.candidates.every((c) => c.mod.side === 'prefix')),
    ).toBe(true)
    const full = [...affixes, line(ring, 'PhysicalDamage'), line(ring, 'IncreasedChaosDamage')]
    expect(naturalPools({ ...partial, affixes: full }, ring)).toEqual([])
    expect(
      naturalPools({ ...partial, affixes: [...affixes, line(ring, 'AllResistances')] }, ring),
    ).toEqual([])
  })
  it('preserva cada tipo de tier único sem atribuir benefício ao piso em Jewel, Waystone e Tablet', () => {
    for (const name of ['Ruby', 'Time-Lost Emerald', 'Waystone (Tier 1)', 'Breach Tablet']) {
      const ctx = byName(name)
      const ordinary = roll(ctx, {}, normal).candidates
      expect(ordinary.every((c) => c.tier.level === 1)).toBe(true)
      expect(roll(ctx, {}, 'Perfect ' + normal).candidates).toEqual(ordinary)
    }
    const ruby = byName('Ruby')
    const affixes = ['AreaOfEffect', 'AttackDamage', 'ArmourBreakDuration'].map((g) => line(ruby, g))
    const rare = state(ruby, { rarity: 'rare', affixes })
    expect(naturalPools(rare, ruby).some((p) => p.omen === sinistral)).toBe(false)
    expect(roll(ruby, rare, exalt).candidates.every((c) => c.mod.side === 'suffix')).toBe(true)
    expect(naturalPools({ ...rare, affixes: [...affixes, line(ruby, 'BannerDuration')] }, ruby)).toEqual(
      [],
    )
  })
  it('exclui estados sem informação suficiente, protegidos ou incoerentes', () => {
    const cases: Partial<Item>[] = [
      { ilvl: undefined },
      { ilvl: 0 },
      { ilvl: 101 },
      { rarity: 'unique' },
      { rarity: 'magic' },
      { corrupted: true },
      { twiceCorrupted: true },
      { mirrored: true },
      { sanctified: true },
      { reshaped: 'x' },
      { identification: 'unidentified' },
      { identification: 'inspect' },
      { recovered: ['Desert Rune'] },
      { desecration: 'offered' },
      { desecration: 'hidden' },
      { desecration: 'revealed' },
      { rarity: 'rare', unknownAffixes: 1 },
      { rarity: 'rare', fractured: true },
      { rarity: 'rare', affixes: [minion, minion] },
      { rarity: 'magic', affixes: [minion, spirit] },
      { rarity: 'rare', affixes: [minion], ilvl: 54 },
      { rarity: 'rare', affixes: [{ id: 'invalid' }] },
      { affixes: [minion] },
      { classId: 'Wand' },
      { baseId: 'none' },
    ]
    for (const patch of cases)
      expect(naturalPools(state(sceptre, patch), sceptre), JSON.stringify(patch)).toEqual([])
    for (const name of [
      'Grasping Mail',
      'Waystone (Tier 16)',
      'Runeforged Grasping Mail',
      'Fireball',
      'Inscribed Ultimatum',
      "Prospero's Coin",
    ]) {
      const ctx = byName(name)
      expect(naturalPools(state(ctx), ctx), name).toEqual([])
    }
  })
  it('não duplica um ID de tier se o catálogo trouxer a mesma linha duas vezes', () => {
    const mod = sceptre.modifiers.get(minion.id)!
    const ctx = { ...sceptre, modifiers: new Map([...sceptre.modifiers].reverse()) }
    ctx.modifiers.set(mod.id, { ...mod, tiers: [...mod.tiers, ...mod.tiers].reverse() })
    const pool = roll(ctx, {}, normal)
    expect(pool.candidates).toHaveLength(150)
    expect(pool.candidates.map((c) => c.tier.id)).toEqual(
      roll(sceptre, {}, normal).candidates.map((c) => c.tier.id),
    )
    expect(tiers(pool, mod.group)).toHaveLength(4)
  })
})

describe('Classes do patch', () => {
  it('reconcilia o sorteio básico de cada base com as linhas naturais elegíveis do catálogo', () => {
    const classes = new Set(
      rows.find((row) => row.name === normal && row.availability === 'available')!.classIds,
    )
    const discrepancies: string[] = []
    for (const base of catalog.bases) {
      if (!classes.has(base.classId)) continue
      const ctx = make(base)
      const pools = naturalPools(state(ctx, { ilvl: 83 }), ctx)
      if (base.implicits.includes('Can roll Ring Modifiers') || base.name === 'Waystone (Tier 16)') {
        if (pools.length) discrepancies.push(base.id)
        continue
      }
      const expected = catalog.modifiers
        .filter(
          (m) =>
            m.classIds.includes(base.classId) &&
            (!m.baseIds?.length || m.baseIds.includes(base.id)) &&
            m.source === 'natural' &&
            m.side !== 'other',
        )
        .flatMap((m) => m.tiers.filter((t) => t.level <= 83).map((t) => t.id))
      const actual = pools.find((p) => p.name === normal)?.candidates.map((c) => c.tier.id) ?? []
      if (
        !actual.length ||
        actual.length !== expected.length ||
        new Set(actual).size !== actual.length ||
        expected.some((id) => !actual.includes(id))
      )
        discrepancies.push(base.id)
    }
    expect(discrepancies).toEqual([])
  })

  it('abrange todo o escopo autorizado para cada moeda e cada Omen, sem promover classes mágicas a raras', () => {
    const authorization = (name: string) =>
      new Set(rows.find((row) => row.name === name && row.availability === 'available')!.classIds)
    const classes = authorization(normal)
    expect(classes.size).toBe(34)
    for (const classId of classes) {
      const ctx = make(catalog.bases.find((b) => b.classId === classId)!)
      const fresh = roll(ctx, {}, normal)
      const first = fresh.candidates.find((c) => c.mod.side === 'prefix')!
      const magic = state(ctx, {
        rarity: 'magic',
        affixes: [{ id: first.mod.id, tierId: first.tier.id }],
      })
      const all = [
        ...naturalPools(state(ctx), ctx),
        ...naturalPools(magic, ctx),
        ...naturalPools({ ...magic, rarity: 'rare' }, ctx),
      ]
      for (const basic of [normal, augment, regal, exalt]) {
        for (const prefix of ['', 'Greater ', 'Perfect ']) {
          const name = prefix + basic
          expect(
            all.some((p) => p.name === name && !p.omen),
            name + ' ' + classId,
          ).toBe(authorization(name).has(classId))
        }
      }
      for (const omen of [sinistral, dextral]) {
        expect(
          all.some((p) => p.omen === omen),
          omen + ' ' + classId,
        ).toBe(authorization(omen).has(classId))
      }
      for (const p of all) {
        expect(p.candidates.length).toBeGreaterThan(0)
        expect(p.candidates.every((c) => c.mod.source === 'natural' && c.tier.level <= 82)).toBe(true)
        expect(new Set(p.candidates.map((c) => c.tier.id)).size).toBe(p.candidates.length)
      }
    }
  })
})
