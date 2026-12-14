import { describe, expect, it } from 'vitest'
import { optimize, service } from '../../packages/contracts/index.js'
import { itemSchema } from '../../packages/contracts/schema.js'
import { satisfies, validateItem } from '../../packages/crafting-engine/targets.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { matcher } from '../../packages/item-parser/modifiers.js'
import { eligible, parseItem, type Parsed } from '../../packages/item-parser/index.js'

const catalog = getCatalog()
const parse = (text: string) => parseItem(text, catalog)
const sceptre = (body: string, level = 82) =>
  parse(
    `Item Class: Sceptres\nRarity: Rare\nStorm Song\nRattling Sceptre\n--------\nItem Level: ${level}\n--------\n${body}`,
  )
const clean = ({ item, warnings, unresolved }: Parsed) => {
  expect({ warnings, unresolved }).toEqual({ warnings: [], unresolved: [] })
  expect(item).not.toBeNull()
  expect(itemSchema.safeParse(item).success).toBe(true)
  expect(validateItem(item!, catalog)).toEqual([])
  return item!
}
const groups = (parsed: Parsed) =>
  parsed.item?.affixes.map((a) => catalog.modifiers.find((m) => m.id === a.id)?.group)

describe('Importação pelo nome da classe e pela base', () => {
  it.each([
    ['Map Fragments', 'Simulacrum', 'AtlasCurrency'],
    ['Map Fragments', 'Head of the King', 'MapFragment'],
    ['Cetros', 'Cetro Chocalhante', 'Sceptre'],
    ['Anéis', 'Anel de Ferro', 'Ring'],
    ['Botas', 'Grevas Ornamentadas', 'Boots'],
    ['Waystones', 'Waystone (Tier 15)', 'Map'],
  ])('resolve %s e %s pelo catálogo', (kind, name, classId) => {
    const parsed = parse(
      `Classe do Item: ${kind}\nRaridade: Normal\n${name}\n--------\nNível do Item: 80`,
    )
    expect(parsed.item?.classId).toBe(classId)
    expect(parsed.unresolved).toEqual([])
  })
  it('respeita a classe em português e não confunde o nome raro com a base', () => {
    expect(parse('Classe do Item: Botas\nRaridade: Raro\nRattling Sceptre\n--------').item).toBeNull()
    expect(parse('Rarity: Rare\nRattling Sceptre\nUnknown Name\n--------').item).toBeNull()
    const parsed = parse(
      'Item Class: Sceptres\nRarity: Rare\nRattling Sceptre\nStoic Sceptre\n--------\nItem Level: 77',
    )
    expect(clean(parsed).baseId).toBe(catalog.bases.find((b) => b.name === 'Stoic Sceptre')!.id)
  })
  it('reconhece o nome mágico sem deduzir afixos do nome', () => {
    const parsed = parse(
      'Item Class: Sceptres\r\nRarity: Magic\r\nOverseer’s Rattling Sceptre of the Sage\r\n--------\r\nItem Level: 55\r\nUnidentified',
    )
    expect(parsed.warnings.join(' ')).toMatch(/identificado/)
    expect(parsed.unresolved).toEqual([])
    expect(parsed.item).toMatchObject({
      classId: 'Sceptre',
      affixes: [],
      identification: 'unidentified',
    })
  })
  it('distingue as variantes pelo implícito e sinaliza ambiguidade sem ele', () => {
    const header =
      'Item Class: Sceptres\nRarity: Normal\nShrine Sceptre\n--------\nItem Level: 78\n--------\n'
    const parsed = parse(header + 'Grants Skill: Level 14 Purity of Ice')
    expect(clean(parsed)).toMatchObject({
      baseId: expect.stringMatching(/Sceptre6b$/),
      grantedSkillLevel: 14,
      affixes: [],
    })
    const absent = parse(header)
    expect(absent.item).toBeNull()
    expect(absent.choices).toHaveLength(3)
    expect(absent.warnings.join(' ')).toMatch(/variante/i)
    const ring = parse(
      'Item Class: Rings\nRarity: Normal\nTwo-Stone Ring\n--------\nItem Level: 80\n--------\n+14% to Cold and Lightning Resistances (implicit)',
    )
    expect(clean(ring)).toMatchObject({ baseId: expect.stringMatching(/Ring13c$/), affixes: [] })
  })
  it('não mistura itens colados juntos', () => {
    const piece = 'Item Class: Boots\nRarity: Normal\nOrnate Greaves\n--------\nItem Level: 80'
    const parsed = parse(piece + '\n' + piece)
    expect(parsed.item).toBeNull()
    expect(parsed.warnings.length).toBeGreaterThan(0)
  })
})

describe('Atributos escalares e afixos avançados', () => {
  it('importa o cetro de teste por meio do contrato, sem converter o total de Spirit em afixo', () => {
    const text = `Item Class: Sceptres
Rarity: Rare
Storm Song
Rattling Sceptre
--------
Spirit: 140 (augmented)
Quality: +20% (augmented)
--------
Requirements:
Level: 31
Int: 42
--------
Item Level: 55
--------
Grants Skill: Level 11 Skeletal Warrior Minion
--------
{ Prefix Modifier "Overseer's" (Tier: 2) — Gem, Minion }
+3 to Level of all Minion Skills
{ Fractured Prefix Modifier "Marquess'" (Tier: 5) }
40(39-44)% increased Spirit (fractured)
{ Prefix Modifier "Persuasive" (Tier: 4) }
Allies in your Presence deal 70(65-74)% increased Damage`
    const parsed = service('parse', { text }) as Parsed
    const item = clean(parsed)
    expect(item).toMatchObject({ ilvl: 55, quality: 20, grantedSkillLevel: 11, fractured: true })
    expect(item.affixes).toMatchObject([
      { tierId: 'GlobalMinionSpellSkillGemLevelWeaponPrefix3', tier: 2, value: 3 },
      { tierId: 'LocalIncreasedSpiritPercent4', tier: 5, value: 40, fractured: true },
      { tier: 4, value: 70 },
    ])
    expect(groups(parsed)).toEqual([
      'IncreaseSocketedGemLevel',
      'LocalIncreasedSpiritPercent',
      'AllDamage',
    ])
  })
  it('reconhece níveis, vírgulas, acentos e lacaios em português', () => {
    const parsed = parse(`Classe de Item: Cetros
Raridade: Rara
Canção da Tempestade
Cetro Chocalhante
--------
Espírito: 140 (aumentado)
Qualidade: +20%
Nível do Item: 82
--------
Concede Habilidade: Nível 18 Guerreiro Esqueleto
--------
{ Modificador de Prefixo (Nível: 2) }
+3 ao Nível de todas as Habilidades de Lacaios
{ Prefixo Fraturado (Grau: 5) }
40(39–44)% de aumento do Espírito
{ Prefixo (Tier: 4) }
Aliados na sua Presença causam 70% de Dano aumentado
{ Sufixo (Tier: 1) }
Aliados na sua Presença Regeneram 30,5(29,1-33) de Vida por segundo`)
    expect(clean(parsed)).toMatchObject({ ilvl: 82, quality: 20, grantedSkillLevel: 18, rarity: 'rare' })
    expect(groups(parsed)).toEqual([
      'IncreaseSocketedGemLevel',
      'LocalIncreasedSpiritPercent',
      'AllDamage',
      'LifeRegeneration',
    ])
    expect(parsed.item!.affixes.map((a) => a.value)).toEqual([3, 40, 70, 30.5])
  })
  it('lê equipamento com encaixes, implícito e componentes separados da vida explícita', () => {
    const parsed = parse(`Classe do Item: Botas
Raridade: Raro
Passos
Grevas Ornamentadas
--------
Encaixes: S S
Nível do Item: 82
--------
+16 à Vida máxima (implícito)
+15 à Vida máxima (runa)
--------
+125 à Vida máxima
+38% de Resistência a Fogo
30% de Velocidade de Movimento aumentada
--------
Corrompido`)
    expect(clean(parsed)).toMatchObject({
      sockets: 2,
      corrupted: true,
      implicits: ['+16 à Vida máxima (implícito)'],
      socketed: ['+15 à Vida máxima (runa)'],
    })
    expect(groups(parsed)).toEqual(['IncreasedLife', 'FireResistance', 'MovementVelocity'])
  })
  it.each([
    ['{ Suffix Modifier (Tier: 2) }', '+3 to Level of all Minion Skills'],
    ['{ Prefix Modifier (Tier: 1) }', '+3 to Level of all Minion Skills'],
    ['{ Prefix Modifier (Tier: 5) }', '40(45-50)% increased Spirit'],
    ['{ Prefix Modifier (Tier: 5) }', '40.5% increased Spirit'],
    ['{ Suffix Modifier (Tier: 1) }', 'Allies in your Presence Regenerate 30.501 Life per second'],
    ['{ Prefix Modifier (Tier: 5) }', '(39-44)% increased Spirit'],
    ['{ Prefix Modifier (Tier: 2) }', 'Unknown: +3 to Level of all Minion Skills'],
  ])('recusa informação incompatível em %s %s', (header, line) => {
    const parsed = sceptre(header + '\n' + line)
    expect(parsed.item).toMatchObject({ unknownAffixes: 1, affixes: [] })
    expect(parsed.unresolved).toContain(line)
  })
  it('não promove valor ilegal pelo nível do item', () => {
    const parsed = sceptre('+3 to Level of all Minion Skills', 54)
    expect(parsed.item?.affixes).toEqual([])
    expect(parsed.unresolved).toContain('+3 to Level of all Minion Skills')
  })
})

describe('Agrupamento e preservação de evidência incompleta', () => {
  it('conserva o híbrido como um prefixo, sem atribuir o primeiro número ao afixo inteiro', () => {
    const parsed = sceptre(
      '{ Prefix Modifier "Chancellor\'s" (Tier: 1) }\n36(35-38)% increased Spirit\n+43(42-45) to maximum Mana',
    )
    const item = clean(parsed)
    expect(groups(parsed)).toEqual(['LocalIncreasedSpiritAndMana'])
    expect(item.affixes[0]).toMatchObject({ tier: 1, tierId: 'LocalIncreasedSpiritAndMana7' })
    expect(item.affixes[0]!.value).toBeUndefined()
  })
  it('aceita duas linhas puras separadas por cabeçalhos distintos', () => {
    const parsed = sceptre(
      '{ Prefix Modifier (Tier: 6) }\n36% increased Spirit\n{ Prefix Modifier }\n+43 to maximum Mana',
    )
    expect(groups(parsed)).toEqual(['LocalIncreasedSpiritPercent', 'IncreasedMana'])
  })
  it('reserva as duas linhas ambíguas sem cabeçalho, preservando o terceiro afixo', () => {
    const parsed = sceptre('36% increased Spirit\n+43 to maximum Mana\n+3 to Level of all Minion Skills')
    expect(groups(parsed)).toEqual(['IncreaseSocketedGemLevel'])
    expect(parsed.unresolved).toEqual(['36% increased Spirit', '+43 to maximum Mana'])
  })
  it('exige os dois limites de dano do mesmo tier', () => {
    const good = sceptre('Allies in your Presence deal 22 to 35 added Attack Cold Damage')
    expect(clean(good).affixes[0]).toMatchObject({ tierId: 'NearbyAlliesAddedColdDamage9' })
    expect(good.item!.affixes[0]!.value).toBeUndefined()
    const bad = sceptre('Allies in your Presence deal 22 to 999 added Attack Cold Damage')
    expect(bad.item?.affixes).toEqual([])
    expect(bad.unresolved).toHaveLength(1)
  })
  it('não transforma modificador de runa, encantamento ou implícito em afixo explícito', () => {
    const parsed = sceptre(
      '{ Implicit Modifier }\n40% increased Spirit\n+43 to maximum Mana\n{ Rune Modifier }\n+3 to Level of all Minion Skills\n{ Enchant Modifier }\n45% increased Spirit',
    )
    expect(parsed.item?.affixes).toEqual([])
    expect(parsed.item?.implicits).toHaveLength(2)
    expect(parsed.item?.socketed).toHaveLength(1)
    expect(parsed.item?.enchantments).toEqual(['45% increased Spirit'])
    expect(parsed.unresolved).toEqual([])
  })
  it('preserva linhas desconhecidas antes e depois do ilvl e mesmo em sua ausência', () => {
    const parsed = parse(
      'Rarity: Magic\nRattling Sceptre\n--------\nUnknown before level\nItem Level: 55\n--------\nUnknown: 99\n+3 to Level of all Minion Skills',
    )
    expect(parsed.unresolved).toEqual(['Unknown before level', 'Unknown: 99'])
    expect(parsed.warnings.length).toBeGreaterThan(0)
    expect(parse('Rarity: Rare\nOrnate Greaves\n--------\nLinha desconhecida').unresolved).toEqual([
      'Linha desconhecida',
    ])
  })
})

describe('Outros formatos encontrados no catálogo do patch', () => {
  it('distingue uma redução com faixa decrescente de um atributo negativo', () => {
    const belt = clean(
      parse(
        'Item Class: Belts\nRarity: Rare\nRawhide Belt\n--------\nItem Level: 82\n{ Suffix Modifier "of Scarcity" (Tier: 1) }\n24(25-23)% reduced Charm Charges used',
      ),
    )
    expect(belt.affixes).toMatchObject([{ tierId: 'BeltReducedCharmChargesUsed6', value: 24 }])
    const map = parse(
      'Item Class: Waystones\nRarity: Rare\nWaystone (Tier 1)\n--------\nItem Level: 80\n{ Suffix Modifier }\n-4% maximum Player Resistances\n25% more Waystones found in Area\n10% more Pack size',
    )
    expect(map.item?.affixes).toMatchObject([{ tierId: 'MapPlayerMaximumResists1' }])
  })
  it('não confunde o nome do afixo com a origem de um encantamento', () => {
    const parsed = parse(
      'Item Class: Wands\nRarity: Magic\nWithered Wand\n--------\nItem Level: 82\n{ Prefix Modifier "Enchanter\'s" (Tier: 2) }\n+2 to Level of all Spell Skills',
    )
    expect(clean(parsed).affixes).toMatchObject([
      { tierId: 'GlobalSpellGemsLevelWeaponPrefix2', value: 2 },
    ])
  })
  it('exige evidência para separar uma essência da linha natural idêntica', () => {
    const input = 'Item Class: One Hand Swords\nRarity: Rare\nShortsword\n--------\nItem Level: 82\n'
    const line = '+237 to Accuracy Rating'
    expect(parse(input + line).unresolved).toEqual([line])
    const byTier = parse(input + '{ Prefix Modifier "Hunter\'s" (Tier: 3) }\n' + line)
    expect(clean(byTier).affixes).toMatchObject([{ tierId: 'LocalIncreasedAccuracy7', value: 237 }])
  })
  it('usa o apelido localizado dentro do nome mágico e preserva o nível do item', () => {
    const parsed = parse(
      'Classe de Item: Cetros\nRaridade: Mágico\nCetro Chocalhante do Sábio\n--------\nNível de Item: 55\n+3 ao Nível de todas as Habilidades dos Lacaios',
    )
    expect(clean(parsed)).toMatchObject({
      classId: 'Sceptre',
      rarity: 'magic',
      ilvl: 55,
      affixes: [{ tier: 2, value: 3 }],
    })
  })
  it('lê um implícito localizado sem deduzir o seu valor pelo nome da base', () => {
    const parsed = parse(
      'Classe de Item: Cetros\nRaridade: Normal\nCetro do Santuário\n--------\nNível de Item: 77\nConcede Habilidade: Nível 15 Pureza do Gelo',
    )
    expect(clean(parsed)).toMatchObject({
      baseId: expect.stringMatching(/Sceptre6b$/),
      grantedSkillLevel: 15,
      affixes: [],
    })
  })
  it('não transforma o nível exigido pela gema em nível próprio', () => {
    const part = 'Classe de Item: Gemas de Habilidade\nRaridade: Gema\nNova de Gelo\n--------\n'
    const req = 'Requisitos:\nNível: 36\nInt: 32'
    const parsed = parse(part + 'Nível: 9\nEncaixes: 3\n--------\n' + req)
    expect(clean(parsed)).toMatchObject({ gemLevel: 9, sockets: 3, affixes: [] })
    expect(parse(part + req).item?.gemLevel).toBeUndefined()
  })
})

describe('Conferência sintética a partir do catálogo instalado', () => {
  it('resolve nomes únicos e nunca escolhe uma variante homônima sem evidência', () => {
    const classes = new Map(catalog.classes.map((c) => [c.id, c.name]))
    const counts = new Map<string, number>()
    const key = (b: { classId: string; name: string }) => b.classId + '/' + b.name
    for (const b of catalog.bases) counts.set(key(b), (counts.get(key(b)) ?? 0) + 1)
    const errors: string[] = []
    for (const b of catalog.bases) {
      const text = `Item Class: ${classes.get(b.classId)}\nRarity: Normal\n${b.name}\n--------\nItem Level: 80`
      const parsed = parse(text)
      const correct =
        counts.get(key(b)) === 1
          ? parsed.item?.baseId === b.id
          : !parsed.item && parsed.choices.some((option) => option.id === b.id)
      if (!correct) errors.push(b.id)
    }
    expect(errors).toEqual([])
  }, 15_000)

  it('confere os extremos de cada texto de tier legível em uma base elegível', () => {
    const matchers = new Map<string, ReturnType<typeof matcher>>()
    const errors: string[] = []
    for (const mod of catalog.modifiers) {
      const base = catalog.bases.find((b) => eligible(mod, b))!
      if (!matchers.has(base.id)) {
        matchers.set(
          base.id,
          matcher(
            catalog.modifiers.filter((m) => eligible(m, base)),
            100,
          ),
        )
      }
      const read = matchers.get(base.id)!
      for (const t of mod.tiers) {
        if (!t.text || t.text.includes('[]')) continue
        const name = 'affix' in t && t.affix ? '"' + t.affix + '"' : ''
        const rank = t.tier ? '(Tier: ' + t.tier + ')' : ''
        const header = '{ ' + mod.side + ' Modifier ' + name + ' ' + rank + ' }'
        for (const end of ['$1', '$2']) {
          const line = t.text.replace(/\((-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\)/g, end)
          const result = read({ header, lines: line.split('\n') })
          // Há tiers sem ordem em AssassinCoin e uma essência com o mesmo texto
          // e nome da linha natural de Accuracy. Sem prova, exigir revisão.
          if (
            !result.affixes.length &&
            result.unresolved.includes(header) &&
            (base.classId === 'AssassinCoin' ||
              (mod.source === 'essence' && t.id === 'IncreasedAccuracy7'))
          )
            continue
          const [a] = result.affixes
          if (
            result.affixes.length !== 1 ||
            a.id !== mod.id ||
            a.tierId !== t.id ||
            (t.min == null && a.value != null)
          )
            errors.push(t.id + ' ' + line)
        }
      }
    }
    expect(errors).toEqual([])
  })
})

it('continua o cetro mágico importado com apenas +3, sem depender do peso de lacaios', () => {
  const item = clean(
    parse(
      'Classe do Item: Cetros\nRaridade: Mágico\nCetro Chocalhante\n--------\nNível do Item: 55\n+3 ao Nível de todas as Habilidades de Lacaios',
    ),
  )
  const spirit = catalog.modifiers.find(
    (m) => m.classIds.includes(item.classId) && m.group === 'LocalIncreasedSpiritPercent',
  )!
  const result = optimize({
    item,
    baseId: item.baseId,
    classId: item.classId,
    goals: [
      { id: item.affixes[0].id, mode: 'required', min: 3 },
      { id: spirit.id, mode: 'required', min: 40 },
    ],
    prices: { 'perfect-regal-orb': 1 },
    owned: {},
    objective: 'chance',
    budget: 1,
  })
  expect(result.errors).toEqual([])
  const recipe = result.recipes[0]
  expect(recipe.steps[0]).toMatchObject({
    actionId: 'roll-perfect-regal-orb',
    roll: { eligible: 21, totalWeight: 14500, acceptedWeight: 400 },
  })
  expect(recipe.metrics?.probability).toBeCloseTo(4 / 145, 12)
})

it('não associa variantes ausentes por coincidência parcial e não trunca qualidade inválida', () => {
  const legacy = parse(
    'Item Class: Sceptres\nRarity: Magic\nExpert Rattling Sceptre\n--------\nItem Level: 77',
  )
  expect(legacy.item).toBeNull()
  const incomplete = sceptre('Quality: +12.5%\nSockets: unknown')
  expect(incomplete.item?.quality).toBeUndefined()
  expect(incomplete.item?.sockets).toBeUndefined()
  expect(incomplete.unresolved).toEqual(expect.arrayContaining(['Quality: +12.5%', 'Sockets: unknown']))
})

describe('Metas de implícito após a importação', () => {
  const shrine =
    'Item Class: Sceptres\nRarity: Normal\nShrine Sceptre\n--------\nItem Level: 78\n--------\n'
  const request = { classId: 'Sceptre', budget: 0, prices: {}, owned: {}, objective: 'cost' } as const
  it.each(['Grants Skill: Level 14 Purity of Ice', 'Concede Habilidade: Nível 14 Pureza do Gelo'])(
    'confere separadamente a linha canônica e o nível de %s',
    (line) => {
      const item = clean(parse(shrine + line))
      const canonical = {
        id: 'implicit',
        value: 'Grants Skill: Level (1-20) Purity of Ice',
        mode: 'required',
      } as const
      const skill = { id: 'grantedSkillLevel', mode: 'required', min: 14, max: 14 } as const
      expect(satisfies(item, { ...request, goals: [canonical, skill] }, catalog)).toBe(true)
      expect(
        satisfies(item, { ...request, goals: [canonical, { ...skill, min: 15, max: 20 }] }, catalog),
      ).toBe(false)
      expect(
        satisfies(item, { ...request, goals: [{ ...canonical, mode: 'forbidden' }] }, catalog),
      ).toBe(false)
      for (const observed of [
        'Grants Skill: Level 14 Purity of Fire',
        'Grants Skill: Level 21 Purity of Ice',
        'Grants Skill: Level 14 Purity of Ice (fractured)',
      ]) {
        expect(
          satisfies({ ...item, implicits: [observed] }, { ...request, goals: [canonical] }, catalog),
        ).toBe(false)
      }
    },
  )
  it('aceita o valor rolado da variante correta e rejeita texto arbitrário, outra base e outra faixa', () => {
    const ring = clean(
      parse(
        'Item Class: Rings\nRarity: Normal\nTwo-Stone Ring\n--------\nItem Level: 80\n+14% to Cold and Lightning Resistances (implicit)',
      ),
    )
    const q = { ...request, classId: 'Ring' }
    const goal = {
      id: 'implicit',
      value: '+(12-16)% to Cold and Lightning Resistances',
      mode: 'required',
    } as const
    expect(satisfies(ring, { ...q, goals: [goal] }, catalog)).toBe(true)
    for (const value of [
      '+17% to Cold and Lightning Resistances (implicit)',
      '+14(10-14)% to Cold and Lightning Resistances (implicit)',
      'Qualquer linha',
      '+(12-16)% to Fire and Cold Resistances',
    ]) {
      const item = { ...ring, implicits: [value] }
      expect(satisfies(item, { ...q, goals: [goal] }, catalog)).toBe(false)
      expect(satisfies(item, { ...q, goals: [{ ...goal, value }] }, catalog)).toBe(false)
    }
  })
})
