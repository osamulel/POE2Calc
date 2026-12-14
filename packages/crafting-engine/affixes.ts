import type { Item, Modifier } from '../domain/index.js'
import { capacity, hasAffixPool, rareCapacity } from './capabilities.js'
import { aggregateAnnulments, replaceWithEssence } from './affix-removal.js'
import { orbVariants } from './evidence.js'
import { physicalGoal, physicalMod } from './physical.js'
import { apply, REFER } from './properties.js'
import { tierAffix } from './starts.js'
import {
  affixCount,
  checkItem,
  groups,
  matches,
  overlaps,
  sideCount,
  properties,
  tierMeets,
} from './targets.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'

const official = 'https://pathofexile2.com/community/post/683/comment/1453'
function direct(
  name: string,
  ctx: Context,
  item: Item,
  label: string,
  required: string,
  warnings: string[] = [],
): Transition {
  return {
    id: resourceId(name),
    family: 'Raridade',
    name,
    ingredients: [{ name }],
    requires: [required],
    instructions: [
      apply(name, ctx.base.name),
      'Confira o resultado — ' + label + '. Se os afixos importarem, copie o novo item e recalcule.',
    ],
    source: REFER + name.replaceAll(' ', '_'),
    warnings,
    outcomes: certain(item, label),
  }
}

function rarity(item: Item, ctx: Context): Transition[] {
  const { base } = ctx
  const result: Transition[] = []
  if (
    !ctx.request.goals.some((g) =>
      ['rarity', 'freePrefixes', 'freeSuffixes', 'affixCount'].includes(g.id),
    )
  )
    return result
  if (item.rarity === 'normal') {
    result.push(
      direct(
        'Orb of Transmutation',
        ctx,
        { ...item, rarity: 'magic', unknownAffixes: 1 },
        'Magic com um afixo aleatório',
        'Raridade Normal.',
      ),
    )
  }
  if (rareCapacity(base) && item.rarity === 'magic' && affixCount(item) > 0) {
    result.push(
      direct(
        'Regal Orb',
        ctx,
        { ...item, rarity: 'rare', unknownAffixes: (item.unknownAffixes ?? 0) + 1 },
        'Rare com os afixos anteriores e um afixo aleatório',
        'Raridade Magic.',
      ),
    )
  }
  if (
    rareCapacity(base) &&
    ['normal', 'magic'].includes(item.rarity) &&
    !item.affixes.some((a) => a.fractured)
  ) {
    result.push(
      direct(
        'Orb of Alchemy',
        ctx,
        { ...item, rarity: 'rare', affixes: [], unknownAffixes: 4 },
        'Rare com quatro afixos aleatórios',
        'Raridade Normal ou Magic.',
        item.rarity === 'magic' ? ['Todos os afixos atuais serão perdidos.'] : [],
      ),
    )
  }
  return result
}

/** Quantas adições cabem mesmo sem observar o lado das linhas ocultas?
 * Cada grupo distinto e exclusivo de um lado pode ocupar uma vaga nesse lado.
 * Ao preencher qualquer vaga, esta garantia diminui em no máximo uma unidade.
 */
function guaranteedAdditions(item: Item, ctx: Context, threshold = 0) {
  if (
    item.ilvl === undefined ||
    item.ilvl < threshold ||
    (item.rarity !== 'rare' && item.rarity !== 'magic')
  )
    return 0
  const candidates = { prefix: new Set<string>(), suffix: new Set<string>() }
  for (const m of ctx.modifiers.values()) {
    if (m.source !== 'natural' || m.side === 'other' || !m.tiers.some((t) => t.level <= item.ilvl!))
      continue
    if (groups(m).length !== 1) return 0
    if (!item.affixes.some((a) => overlaps(m, ctx.modifiers.get(a.id)!))) candidates[m.side].add(m.group)
  }
  let free = 0
  for (const side of ['prefix', 'suffix'] as const) {
    const other = side === 'prefix' ? 'suffix' : 'prefix'
    const distinct = [...candidates[side]].filter((group) => !candidates[other].has(group)).length
    free += Math.min(capacity(ctx.base, item, side) - sideCount(item, ctx, side), distinct)
  }
  return Math.max(0, free - (item.unknownAffixes ?? 0))
}

// A variante exige ilvl suficiente. Mesmo que todos os tiers elegíveis de um
// tipo fiquem abaixo do corte, o melhor deles permanece. Portanto o corte não
// reduz a quantidade de grupos distintos para o cálculo de vagas garantidas.
function variants(action: Transition, item: Item, ctx: Context, report: Report) {
  const result = [action]
  const output = action.outcomes[0]?.item
  const double = action.id === 'omen-of-greater-exaltation'
  const basic = double ? 'Exalted Orb' : action.name
  if (
    !output ||
    !['Orb of Transmutation', 'Orb of Augmentation', 'Regal Orb', 'Exalted Orb'].includes(basic)
  )
    return result
  const beforeRoll = { ...item, rarity: output.rarity }
  for (const { name, threshold } of orbVariants(basic, ctx.base.classId)) {
    if (guaranteedAdditions(beforeRoll, ctx, threshold) < (double ? 2 : 1)) {
      report(
        'Afixos',
        'rule',
        'A variante exige Item Level de pelo menos ' + threshold + ' e vaga para cada adição.',
        name,
      )
      continue
    }
    const operation = action.name.replace(basic, name)
    result.push({
      ...action,
      name: operation,
      id: resourceId(operation),
      ingredients: action.ingredients.map((row) => (row.name === basic ? { ...row, name } : row)),
      source: [
        ...(double ? [action.source] : []),
        REFER + name.replaceAll(' ', '_'),
        REFER + 'Minimum_Modifier_Level',
      ].join(' • '),
      requires: [
        ...(action.requires ?? []),
        'Confirme o item de nível ' +
          item.ilvl +
          ' e o nível mínimo de modificador ' +
          threshold +
          ' na variante.',
      ],
      instructions: action.instructions.map((line) => line.replace(basic, name)),
      warnings: [
        ...(action.warnings ?? []),
        'Quando o corte excluiria um tipo inteiro, permanece o melhor tier disponível. A previsão cobre só a raridade e a quantidade de afixos.',
      ],
    })
  }
  return result
}

function addAffixes(item: Item, ctx: Context, report: Report): Transition[] {
  const count = affixCount(item)
  if (
    !ctx.request.goals.some(
      (g) =>
        g.mode === 'required' &&
        ((g.id === 'affixCount' && (g.min ?? 0) > count) ||
          ((g.id === 'freePrefixes' || g.id === 'freeSuffixes') &&
            g.max !== undefined &&
            matches(item, g, ctx) !== true)),
    )
  )
    return []
  if (item.rarity !== 'rare' && (item.rarity !== 'magic' || !count)) return []
  const free = guaranteedAdditions(item, ctx)
  if (!free) {
    report('Afixos', 'rule', 'Sem vaga confirmada por lado, grupo e Item Level para um novo afixo.')
    return []
  }
  const name = item.rarity === 'magic' ? 'Orb of Augmentation' : 'Exalted Orb'
  const next = (n: number) => ({ ...item, unknownAffixes: (item.unknownAffixes ?? 0) + n })
  const label = (n: number) =>
    count + n + ' afixos no total. Não há garantia sobre os novos modificadores'
  const single = direct(
    name,
    ctx,
    next(1),
    label(1),
    item.rarity === 'magic' ? 'Magic com uma vaga.' : 'Rare com ao menos uma vaga.',
    ['Desative outros Omens antes da aplicação.'],
  )
  const result: Transition[] = [{ ...single, family: 'Afixos' }]
  if (item.rarity === 'rare' && free >= 2) {
    const omen = 'Omen of Greater Exaltation'
    result.push({
      id: resourceId(omen),
      family: 'Omens',
      name: omen + ' + ' + name,
      ingredients: [{ name: omen }, { name }],
      requires: ['Rare com duas vagas compatíveis. Desative outros Omens antes de começar.'],
      instructions: [
        'No inventário, clique com o botão direito em ' + omen + ' para ativá-lo.',
        apply(name, ctx.base.name),
        'Confira os dois novos afixos. Importe o resultado antes de escolher uma meta de modificador.',
      ],
      warnings: ['O tipo, o lado e os valores dos novos afixos são desconhecidos.'],
      source: REFER + 'Omen_of_Greater_Exaltation',
      outcomes: certain(next(2), label(2)),
    })
  }
  return result
}

function fracture(item: Item, ctx: Context, report: Report): Transition[] {
  const [goal] = ctx.request.goals
  if (
    ctx.request.goals.length !== 1 ||
    goal?.id !== 'fractured' ||
    goal.mode !== 'required' ||
    goal.value !== 'true'
  )
    return []
  if (item.rarity !== 'rare' || item.fractured || item.affixes.some((a) => a.fractured)) return []
  const name = 'Fracturing Orb'
  if (
    item.desecration !== 'none' ||
    item.unknownAffixes ||
    item.affixes.length < 4 ||
    item.affixes.some((a) => {
      const mod = ctx.modifiers.get(a.id)!
      return mod.side === 'other' || mod.source !== 'natural'
    })
  ) {
    report(
      'Fratura',
      'rule',
      'Confirme a ausência de Desecration e ao menos quatro linhas naturais, identificadas e fraturáveis.',
      name,
    )
    return []
  }
  return [
    {
      id: resourceId(name),
      name,
      family: 'Fratura',
      ingredients: [{ name }],
      requires: [
        'Item Rare com quatro ou mais linhas fraturáveis, sem fratura, linha Desecrated ou proteção especial.',
      ],
      instructions: [
        'Desative outros Omens e confira a elegibilidade de cada linha.',
        apply(name, ctx.base.name),
        'Confira a linha marcada como Fractured. Importe o item com essa linha identificada antes de outro craft.',
      ],
      warnings: [
        'O modificador escolhido ao acaso fica travado. A meta é obter qualquer fratura e não prevê qual linha será selecionada.',
      ],
      source: official + ' • ' + REFER + 'Fracturing_Orb',
      outcomes: certain({ ...item, fractured: true }, 'Um afixo fraturado, a identificar'),
    },
  ]
}
function essences(item: Item, ctx: Context, report: Report): Transition[] {
  const result: Transition[] = []
  if (!['magic', 'rare'].includes(item.rarity) || item.unknownAffixes) return result
  const { catalog, request, modifiers, base } = ctx
  for (const essence of catalog.essences ?? []) {
    const tierId = essence.mods[base.classId]
    if (!tierId) continue
    const mod = [...modifiers.values()].find((m) => m.tiers.some((t) => t.id === tierId))
    if (!mod) continue
    const tier = mod.tiers.find((t) => t.id === tierId)!
    const goals = request.goals.filter(
      (g) => g.id === mod.id && g.mode === 'required' && matches(item, g, ctx) !== true,
    )
    const physical =
      physicalMod(mod) && request.goals.some((g) => physicalGoal(g) && matches(item, g, ctx) !== true)
    const fractureGoal =
      tierId === 'EssenceBreach' &&
      request.goals.some((g) => g.id === 'fractured' && g.mode === 'required' && g.value === 'true')
    if (!goals.length && !physical && !fractureGoal) continue
    const { name } = essence
    const description = catalog.bases.find((b) => b.id === essence.id)?.properties?.description
    if (typeof description !== 'string') {
      report('Essências', 'missing-data', 'Sem descrição de uso para esta versão.', name)
      continue
    }
    const upgrade = description.startsWith('Upgrades a ') && description.includes('Magic')
    const replace = description.startsWith('Removes a random modifier')
    if (!((upgrade && item.rarity === 'magic') || (replace && item.rarity === 'rare'))) continue
    const applicable = goals.map((g) => tierMeets(tier, g))
    if (!physical && !fractureGoal && !applicable.includes(true)) {
      if (applicable.includes(null))
        report(
          'Essências',
          'missing-data',
          'O intervalo atende apenas parte do alvo e falta a distribuição do valor.',
          name,
        )
      else report('Essências', 'rule', 'O tier concedido não alcança o alvo.', name)
      continue
    }
    if (item.ilvl === undefined || tier.level > item.ilvl) {
      report(
        'Essências',
        'missing-data',
        'Sem validação para uma aplicação abaixo do nível do modificador ou com ilvl desconhecido.',
        name,
      )
      continue
    }
    if (replace) {
      if (/\/Currency(?:Perfect|Corrupted)Essence/.test(essence.id))
        result.push(...replaceWithEssence(item, ctx, report, name, mod, tier))
      else report('Essências', 'missing-data', 'Variante de substituição sem confirmação.', name)
      continue
    }
    if (item.affixes.some((a) => overlaps(mod, modifiers.get(a.id)!))) {
      report('Essências', 'rule', 'Grupo de modificador ocupado.', name)
      continue
    }
    const updated: Item = {
      ...item,
      affixes: [...item.affixes, { ...tierAffix(mod, tier), origin: 'essence' }],
      rarity: 'rare',
    }
    if (checkItem(updated, ctx).length) continue
    const line = tier.text ?? mod.name
    result.push({
      id: resourceId(name),
      family: 'Essências',
      name,
      ingredients: [{ name }],
      requires: [base.name + ' Magic identificada, sem bloqueio no grupo ' + mod.group + '.'],
      instructions: [
        'Leia a prévia de ' + name + ' e confira se a linha para esta classe é ' + line + '.',
        apply(name, base.name),
        'Confira a raridade Rare e o novo afixo. Se o valor fugir do intervalo indicado, pare e importe o item.',
      ],
      warnings: [
        ...(tier.min !== tier.max
          ? ['O valor é variável. Todo o intervalo indicado atende à condição correspondente.']
          : []),
      ],
      source: REFER + name.replaceAll(' ', '_'),
      outcomes: certain(updated, 'Rare · ' + line),
    })
  }
  return result
}

const fluxes: Record<string, string> = {
  FireResistance: 'Blazing Flux',
  ColdResistance: 'Chilling Flux',
  LightningResistance: 'Crackling Flux',
  ChaosResistance: 'Void Flux',
}
const chaosByElemental = new Map([
  [6, 4],
  [11, 8],
  [16, 12],
  [21, 16],
  [26, 16],
  [31, 20],
  [36, 20],
  [41, 24],
])
function conversion(item: Item, ctx: Context, report: Report): Transition[] {
  const result: Transition[] = []
  const { base, modifiers, request } = ctx
  if (item.unknownAffixes || !['magic', 'rare'].includes(item.rarity)) return []
  const targets = [
    ...new Set(request.goals.filter((g) => g.mode === 'required').map((g) => modifiers.get(g.id))),
  ]
  for (const mod of targets) {
    if (!mod || !Object.hasOwn(fluxes, mod.group)) continue
    const name = fluxes[mod.group]!
    if (item.affixes.some((a) => overlaps(mod, modifiers.get(a.id)!))) continue
    const donors = item.affixes.filter((a) => {
      const donor = modifiers.get(a.id)!
      return donor.group !== 'ChaosResistance' && Object.hasOwn(fluxes, donor.group)
    })
    const special = item.affixes.some((a) => {
      const donor = modifiers.get(a.id)!
      return /resist/i.test(donor.group) && !Object.hasOwn(fluxes, donor.group)
    })
    if (donors.length > 1 || special) {
      report(
        'Fluxes',
        'missing-data',
        'Vários candidatos, resistência híbrida ou especial sem distribuição validada.',
        name,
      )
      continue
    }
    const donor = donors[0]
    if (!donor || donor.fractured) continue
    const source = modifiers.get(donor.id)!
    const available = source.tiers.filter(
      (t) =>
        (!donor.tierId || t.id === donor.tierId) &&
        (donor.tier === undefined || t.tier === donor.tier) &&
        (donor.value === undefined ||
          (t.min !== null && t.max !== null && donor.value >= t.min && donor.value <= t.max)),
    )
    const from = available[0]
    if (available.length !== 1 || !from?.min || !chaosByElemental.has(from.min)) continue
    const min = mod.group === 'ChaosResistance' ? chaosByElemental.get(from.min) : from.min
    const tier = mod.tiers.find(
      (t) => t.min === min && t.max === (mod.group === 'ChaosResistance' ? min! + 3 : from.max),
    )
    if (!tier) continue
    const converted = {
      ...item,
      affixes: item.affixes.map((a) => (a === donor ? tierAffix(mod, tier) : a)),
    }
    if (
      checkItem(converted, ctx).length ||
      !request.goals.some((g) => g.id === mod.id && matches(converted, g, ctx) === true)
    )
      continue
    result.push({
      id: resourceId(name),
      family: 'Fluxes',
      name,
      ingredients: [{ name }],
      requires: [
        'Rare ou Magic com uma única resistência elegível, sem fratura nem destino já presente.',
      ],
      instructions: [
        'Confirme a linha de origem ' + (from.text ?? source.name) + '.',
        apply(name, base.name),
        'Procure ' + (tier.text ?? mod.name) + ' no lugar da resistência anterior.',
      ],
      warnings: ['O valor exato dentro da faixa não é garantido.'],
      source: official + ' • ' + REFER + name.replaceAll(' ', '_'),
      outcomes: certain(converted, tier.text ?? mod.name),
    })
  }
  return result
}

function annul(item: Item, ctx: Context, report: Report): Transition[] {
  const result: Transition[] = []
  const { request, base, modifiers } = ctx
  if (item.unknownAffixes || !['magic', 'rare'].includes(item.rarity)) return []
  const removable = item.affixes.filter((a) => !a.fractured)
  const relevant = (m: Modifier) =>
    request.goals.some(
      (g) =>
        (g.id === 'affixCount' && g.mode === 'required' && (g.max ?? Infinity) < affixCount(item)) ||
        (g.mode === 'forbidden' && g.id === m.id) ||
        (g.id === (m.side === 'prefix' ? 'freePrefixes' : 'freeSuffixes') &&
          matches(item, g, ctx) !== true) ||
        (g.mode === 'required' &&
          modifiers.has(g.id) &&
          overlaps(m, modifiers.get(g.id)!) &&
          matches(item, g, ctx) !== true),
    )
  if (!removable.some((a) => relevant(modifiers.get(a.id)!))) return []
  for (const [side, omen] of [
    ['both', ''],
    ['prefix', 'Omen of Sinistral Annulment'],
    ['suffix', 'Omen of Dextral Annulment'],
  ] as const) {
    if (omen && (removable.length === 1 || !ctx.catalog.bases.some((b) => b.name === omen))) continue
    const candidates = removable.filter((a) => side === 'both' || modifiers.get(a.id)?.side === side)
    if (!candidates.some((a) => relevant(modifiers.get(a.id)!))) continue
    const name = 'Orb of Annulment'
    if (candidates.length !== 1) {
      report(
        'Anulação',
        'missing-data',
        'A identidade da linha removida não é determinada. A quantidade ainda pode ser calculada sem esses pesos.',
        omen || name,
      )
      continue
    }
    const discarded = candidates[0]!
    const line = modifiers.get(discarded.id)!.name
    result.push({
      id: resourceId(omen || name),
      family: omen ? 'Omens' : 'Anulação',
      name: omen ? omen + ' + ' + name : name,
      requires: [
        'Confira se ' + line + ' é a única linha removível ' + (omen ? 'do lado indicado.' : 'do item.'),
      ],
      ingredients: [...(omen ? [{ name: omen }] : []), { name }],
      instructions: [
        ...(omen ? ['No inventário, clique com o botão direito em ' + omen + ' para ativá-lo.'] : []),
        apply(name, base.name),
        'Confirme a remoção de ' + line + '.',
      ],
      warnings: ['O modificador removido é perdido. Desative outros Omens antes da operação.'],
      source: 'https://www.poe2wiki.net/wiki/Orb_of_Annulment',
      outcomes: certain(
        { ...item, affixes: item.affixes.filter((a) => a !== discarded) },
        'Removido — ' + line,
      ),
    })
  }
  return result
}

export function affixActions(item: Item, ctx: Context, report: Report): Transition[] {
  if (
    !hasAffixPool(ctx.base) ||
    item.corrupted ||
    item.mirrored ||
    item.sanctified ||
    item.rarity === 'unique' ||
    item.identification === 'unidentified' ||
    item.identification === 'inspect' ||
    item.reshaped ||
    item.recovered ||
    (item.desecration && item.desecration !== 'none') ||
    (item.fractured && !item.affixes.some((a) => a.fractured))
  )
    return []
  if (
    ctx.base.implicits.includes('Can roll Ring Modifiers') ||
    ctx.base.tags.includes('map_key_highest')
  ) {
    report(
      'Afixos',
      'missing-data',
      'A base requer validação de modificadores especiais ou de aquisição sem corrupção.',
      ctx.base.name,
    )
    return []
  }
  const actions = [
    ...rarity(item, ctx),
    ...addAffixes(item, ctx, report),
    ...fracture(item, ctx, report),
  ].flatMap((action) => variants(action, item, ctx, report))
  if (ctx.request.goals.some((g) => !properties.has(g.id) || physicalGoal(g) || g.id === 'fractured')) {
    actions.push(...essences(item, ctx, report), ...conversion(item, ctx, report))
  }
  actions.push(...annul(item, ctx, report), ...aggregateAnnulments(item, ctx))
  return actions
}
