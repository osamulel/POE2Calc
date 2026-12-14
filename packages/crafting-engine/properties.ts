import type { Base, Goal, Item } from '../domain/index.js'
import {
  allocations,
  augmentFor,
  inherentSockets,
  qualityLimit,
  canInstil,
  isEquipment,
  isGem,
  qualityMaterial,
  socketLimit,
} from './capabilities.js'
import { physicalGoal, physicalBounds } from './physical.js'
import { matches, span } from './targets.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'

export const REFER = 'https://poe2db.tw/us/'
export function apply(name: string, itemName: string) {
  return (
    'No inventário, clique com o botão direito em ' +
    name +
    ' e depois com o esquerdo em ' +
    itemName +
    '.'
  )
}
function desired(item: Item, ctx: Context, id: string) {
  return ctx.request.goals.filter(
    (g) => g.id === id && g.mode === 'required' && matches(item, g, ctx) !== true,
  )
}
function acceptable(n: number, goal: Goal) {
  return Number.isInteger(n) && span(goal, n, n) === true
}

export function socketActions(item: Item, ctx: Context, report: Report): Transition[] {
  const { base, catalog } = ctx
  const goals = desired(item, ctx, 'sockets')
  const componentGoals = desired(item, ctx, 'socketed')
  const count = item.sockets
  const max = socketLimit(base)
  const actions: Transition[] = []
  if (!goals.length && !componentGoals.length) return actions
  if (!max || count == null) {
    report(
      'Encaixes',
      'missing-data',
      max
        ? 'Informe quantos encaixes o item já tem.'
        : 'Limite de encaixes não validado para esta classe.',
    )
    return actions
  }
  if (isGem(base)) {
    // A descrição atual exige N < destino. Não exige encaixes intermediários.
    for (const [destination, variant] of [
      [3, 'Lesser'],
      [4, 'Greater'],
      [5, 'Perfect'],
    ] as const) {
      if (count >= destination || !goals.some((g) => acceptable(destination, g))) continue
      const name = variant + " Jeweller's Orb"
      actions.push({
        id: resourceId(name),
        family: 'Gemas',
        name,
        ingredients: [{ name }],
        requires: [base.name + ' com menos de ' + destination + ' encaixes de suporte.'],
        instructions: [
          apply(name, base.name),
          'Abra o painel de habilidades e confira os ' + destination + ' encaixes da gema.',
        ],
        source: REFER + variant + '_Jewellers_Orb',
        outcomes: certain({ ...item, sockets: destination }, destination + ' encaixes de suporte'),
      })
    }
    return actions
  }
  const thresholds = new Set(goals.map((g) => Math.ceil(g.min ?? 0)))
  if (componentGoals.length) thresholds.add((item.socketed?.length ?? 0) + 1)
  for (const needed of thresholds) {
    if (
      base.classId === 'Sceptre' ||
      inherentSockets(base) ||
      needed <= count ||
      needed > max ||
      !Number.isInteger(needed)
    )
      continue
    const quantity = needed - count
    const name = "Artificer's Orb"
    actions.push({
      id: 'artificers-orb' + (thresholds.size > 1 ? '-' + needed : ''),
      family: 'Encaixes',
      name,
      ingredients: [{ name, quantity }],
      requires: ['Base comum, sem limite especial, com ' + count + ' de ' + max + ' encaixes.'],
      instructions: [
        apply(name, base.name),
        quantity > 1
          ? 'Repita até ver ' + needed + ' encaixes no item.'
          : 'Confira o novo encaixe antes de prosseguir.',
      ],
      source: 'https://www.poe2wiki.net/wiki/Augment_socket',
      outcomes: certain({ ...item, sockets: needed }, needed + ' encaixe(s) de Augment'),
    })
  }
  for (const name of new Set(componentGoals.map((g) => g.value))) {
    const aug = catalog.bases.find((b) => b.name === name && augmentFor(b, base))
    if (!aug || !name) continue
    if (item.socketed === undefined && count > 0) {
      report(
        'Augments',
        'missing-data',
        'Confirme o conteúdo dos encaixes antes de instalar componentes.',
      )
      continue
    }
    const used = item.socketed ?? []
    if (count <= used.length) continue
    if (name.includes('Legacy') || aug.tags.includes('soul_core_bound')) {
      report('Augments', 'missing-data', 'Componentes vinculados requerem validação da origem.', name)
      continue
    }
    actions.push({
      id: 'socket-' + resourceId(name),
      family: 'Augments',
      name: 'Encaixar ' + name,
      ingredients: [{ name }],
      requires: [
        'Verifique se há um encaixe vazio em ' + base.name + '.',
        ...(aug.properties?.required_level
          ? ['Nível de personagem exigido pelo componente — ' + aug.properties.required_level + '.']
          : []),
        ...(aug.properties?.limit
          ? ['Confira o limite do componente no equipamento antes de confirmar.']
          : []),
      ],
      instructions: [
        'Arraste ' + name + ' para um encaixe vazio. Não solte sobre outro componente.',
        'Confira o nome do componente instalado e a linha de efeito concedido.',
      ],
      warnings: ['O Augment instalado pode ser perdido caso você o substitua.'],
      source: REFER + 'Augments',
      outcomes: certain({ ...item, socketed: [...used, name] }, name + ' instalado'),
    })
  }
  return actions
}

function quality(item: Item, ctx: Context, report: Report): Transition[] {
  const { base, request } = ctx
  const ceiling = qualityLimit(base)
  const goals = desired(item, ctx, 'quality')
  if (item.quality !== undefined)
    for (const target of ctx.request.goals.filter(physicalGoal)) {
      if (target.mode !== 'required' || matches(item, target, ctx) === true) continue
      for (let q = item.quality + 1; q <= ceiling; q++) {
        const bounds = physicalBounds({ ...item, quality: q }, ctx, target.id)
        if (bounds && span(target, ...bounds) === true) {
          goals.push({ id: 'quality', mode: 'required', min: q })
          break
        }
      }
    }
  const name = qualityMaterial(base)
  if (!goals.length || !name) return []
  if (item.quality == null || item.qualityType) {
    report(
      'Qualidade',
      'missing-data',
      'Informe a qualidade atual e confira se o tipo de qualidade é o padrão.',
    )
    return []
  }
  const increment = isGem(base) ? 5 : request.qualityPerUse
  if (!increment || !Number.isInteger(increment) || increment < 1 || increment > 20) {
    report(
      'Qualidade',
      'missing-data',
      'O ganho depende do ilvl. Informe o aumento em pontos percentuais observado por uso neste nível.',
    )
    return []
  }
  const wanted = new Set(goals.map((g) => Math.ceil(((g.min ?? 0) - item.quality!) / increment)))
  const actions: Transition[] = []
  for (const quantity of wanted) {
    const target = Math.min(ceiling, item.quality + quantity * increment)
    if (
      !Number.isSafeInteger(quantity) ||
      quantity <= 0 ||
      target <= item.quality ||
      !goals.some((g) => acceptable(target, g))
    )
      continue
    actions.push({
      id: resourceId(name) + '-' + target,
      family: 'Qualidade',
      name,
      ingredients: [{ name, quantity }],
      requires: ['Qualidade atual de ' + item.quality + '%, limite de ' + ceiling + '%.'],
      instructions: [
        apply(name, base.name),
        'Confira o valor após cada uso. Pare ao atingir ' +
          target +
          '% ou se o ganho divergir do previsto.',
      ],
      warnings: isGem(base)
        ? []
        : [
            'Aumento informado pelo jogador de ' +
              increment +
              ' ponto(s) por aplicação. Se divergir, importe o item novamente.',
          ],
      source: 'https://www.poe2wiki.net/wiki/Quality',
      outcomes: certain({ ...item, quality: target }, target + '% de qualidade'),
    })
  }
  return actions
}

function instil(item: Item, ctx: Context): Transition[] {
  if (!canInstil(ctx.base)) return []
  const actions: Transition[] = []
  for (const name of new Set(desired(item, ctx, 'allocation').map((g) => g.value))) {
    if (!name || !Object.hasOwn(allocations, name)) continue
    const ingredients = allocations[name]!
    actions.push({
      id: 'instil-' + resourceId(name),
      family: 'Instilação',
      name: 'Alocar ' + name,
      ingredients: ingredients.map((name) => ({ name })),
      requires: ['The Withered Willow disponível e amuleto comum sem corrupção.'],
      instructions: [
        'Abra a interface de instilação em The Withered Willow e insira o amuleto.',
        'Coloque as emoções nesta ordem — ' + ingredients.join(' → ') + '.',
        'Confira se a prévia mostra ' + name + '. Se divergir, cancele e reveja a ordem.',
        'Confirme a instilação e verifique a passiva alocada.',
      ],
      warnings: [
        item.allocation
          ? 'A alocação anterior será substituída (' + item.allocation + ').'
          : 'A instilação substitui qualquer alocação anterior.',
        'A mesma passiva já alocada na árvore não acumula o efeito.',
      ],
      source: REFER + 'Liquid_Emotions',
      outcomes: certain({ ...item, allocation: name }, 'Passiva ' + name + ' alocada'),
    })
  }
  return actions
}

export function uncut(base: Base, level: number, ctx: Context): string | undefined {
  const tags = base.properties?.tags
  const spirit =
    base.properties?.gem_type === 'spirit' || (Array.isArray(tags) && tags.includes('persistent'))
  const type = base.classId === 'Support Skill Gem' ? 'Support' : spirit ? 'Spirit' : 'Skill'
  const name = 'Uncut ' + type + ' Gem (Level ' + level + ')'
  const min = Number(base.properties?.crafting_level ?? 0)
  if (!min || !Number.isInteger(level) || level < min || !ctx.catalog.bases.some((b) => b.name === name))
    return
  return name
}
export function engrave(ctx: Context, level: number, result: Item, upgrading: boolean): Transition[] {
  const { base } = ctx
  const name = uncut(base, level, ctx)
  if (!name) return []
  const support = base.classId === 'Support Skill Gem'
  const label = base.name + (support ? '' : ' no nível ' + level)
  return [
    {
      id: (upgrading ? 'upgrade-' : 'cut-') + resourceId(name) + '-' + resourceId(base.name),
      family: 'Lapidação',
      name: upgrading ? 'Elevar a gema ao nível ' + level : 'Lapidar ' + base.name,
      ingredients: [{ name }],
      instructions: [
        'Clique com o botão direito em ' + name + ' para abrir Gemcutting.',
        (upgrading ? 'Escolha elevar a gema existente ' : 'Selecione ') +
          base.name +
          '. Confira o nome e o nível na prévia. Se a opção não aparecer, cancele.',
        'Confirme e verifique ' + label + '.',
      ],
      source: 'https://www.poe2wiki.net/wiki/Gem',
      outcomes: certain(result, label),
    },
  ]
}

export function propertyActions(item: Item, ctx: Context, report: Report): Transition[] {
  const actions = [
    ...quality(item, ctx, report),
    ...socketActions(item, ctx, report),
    ...instil(item, ctx),
  ]
  if (isGem(ctx.base) && item.gemLevel !== undefined) {
    for (const level of new Set(desired(item, ctx, 'gemLevel').map((g) => g.min))) {
      if (level && level > item.gemLevel && level <= 20)
        actions.push(...engrave(ctx, level, { ...item, gemLevel: level }, true))
    }
  }
  if (isEquipment(ctx.base) && desired(item, ctx, 'mirrored').some((g) => g.value !== 'false')) {
    if (item.socketed?.length || (item.sockets && !item.socketed)) {
      report(
        'Cópias',
        'rule',
        'A cópia pode perder os componentes encaixados. Retire os Augments ou confirme todos os encaixes vazios.',
      )
      return actions
    }
    const name = 'Mirror of Kalandra'
    actions.push({
      id: 'mirror-of-kalandra',
      family: 'Cópias',
      name,
      ingredients: [{ name }],
      instructions: [
        apply(name, ctx.base.name),
        'Confira se a cópia está marcada como Mirrored. O original fica no seu inventário.',
      ],
      requires: ['O original precisa ser equipável, modificável e não único.'],
      warnings: ['Cópias espelhadas não podem mais ser modificadas.'],
      source: REFER + 'Mirror_of_Kalandra',
      outcomes: certain({ ...item, mirrored: true }, 'Cópia espelhada'),
    })
  }
  return actions
}
