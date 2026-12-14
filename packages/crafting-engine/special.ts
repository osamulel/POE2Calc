import type { Base, Catalog, Item, PlanRequest } from '../domain/index.js'
import { estimateFor } from './evidence.js'
import { isGem, bosses, hasSkill, doubleEligible } from './capabilities.js'
import { apply, REFER } from './properties.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'

export const corruptionSource = 'https://www.poe2wiki.net/index.php?title=Corrupted&oldid=138029'
export const estimate =
  'ESTIMATIVA comunitária de sobrevivência na dupla corrupção. A chance de 50% por tentativa não foi reconfirmada pela GGG na versão 1.0. O cálculo pressupõe tentativas independentes e recompra nas mesmas condições. Não estima nenhum efeito específico.'
export function corruptionGoal(request: PlanRequest) {
  const goals = request.goals
  if (goals.length !== 1 || goals[0]!.mode !== 'required' || goals[0]!.value === 'false') return
  const id = goals[0]!.id
  if (id === 'twiceCorrupted' || id === 'corrupted') return id
}
export function corruptionActions(item: Item, ctx: Context, report: Report): Transition[] {
  const { base, request } = ctx
  const goal = corruptionGoal(request)
  if (!goal || item.mirrored || item.rarity === 'unique' || item.twiceCorrupted) return []
  const eligible = doubleEligible(base)
  if (!eligible && !['ManaFlask', 'LifeFlask', 'UtilityFlask'].includes(base.classId)) return []
  // Conservar apenas as propriedades que o alvo isolado pode observar.
  const projected: Item = {
    baseId: base.id,
    classId: base.classId,
    rarity: item.rarity,
    affixes: [],
    corrupted: true,
    ...(item.ilvl ? { ilvl: item.ilvl } : {}),
    ...(item.affixes.length || item.unknownAffixes
      ? { unknownAffixes: item.affixes.length + (item.unknownAffixes ?? 0) }
      : {}),
  }
  if (!item.corrupted) {
    if (goal === 'twiceCorrupted' && !eligible) return []
    if (item.socketed?.length || item.affixes.some((a) => a.fractured)) {
      report(
        'Corrupção',
        'missing-data',
        'Exceções para componentes instalados ou afixos protegidos não foram modeladas.',
      )
      return []
    }
    return [
      {
        id: 'vaal-orb',
        family: 'Corrupção',
        name: 'Vaal Orb',
        ingredients: [{ name: 'Vaal Orb' }],
        requires: ['Base comum, elegível e sem corrupção anterior.'],
        instructions: [
          apply('Vaal Orb', base.name),
          'Confirme a marca Corrupted. Confira as propriedades no jogo antes de prosseguir.',
        ],
        warnings: [
          'A ação pode alterar propriedades e impede a maioria dos crafts. Somente a marca de corrupção foi calculada. Para mudar o objetivo, importe o item novamente.',
        ],
        source: REFER + 'Corrupted_Items',
        outcomes: certain(projected, 'Corrupted, com efeito não projetado'),
      },
    ]
  }
  if (!eligible || goal !== 'twiceCorrupted') return []
  const gem = isGem(base)
  const material = gem ? 'Crystallised Corruption' : "Architect's Orb"
  const name = material + ' · ESTIMATIVA'
  const risk = estimateFor(material)
  if (!risk) {
    report('Dupla corrupção', 'missing-data', 'Sem estimativa publicada para a sobrevivência.', material)
    return []
  }
  return [
    {
      id: resourceId(material),
      family: 'Dupla corrupção',
      name,
      ingredients: [{ name: material }],
      requires: [
        'Confirme a marca Corrupted uma única vez. Pare se a marca Twice Corrupted já estiver presente.',
      ],
      instructions: [
        'Confirme que aceita perder este item e todo o investimento nele.',
        apply(material, base.name),
        'Se o item sobreviver, confirme a marca Twice Corrupted. Em caso de perda, registre a destruição e confira o saldo antes de reiniciar.',
      ],
      warnings: [estimate, 'A falha destrói o item. O resultado interno da corrupção não é previsto.'],
      source:
        corruptionSource + ' • https://www.poe2wiki.net/index.php?title=Atziri%27s_Temple&oldid=137856',
      outcomes: [
        {
          item: { ...projected, twiceCorrupted: true },
          p: risk.twiceCorrupted,
          label: 'Twice Corrupted · efeito não projetado',
        },
        { item: null, destroyed: true, p: risk.destroyed, label: 'Item destruído · avaliar outra base' },
      ],
    },
  ]
}

export function stackComponent(base: Base, catalog: Catalog) {
  return catalog.bases.find(
    (b) => b.properties?.full_stack_turns_into === base.id && Number(b.properties.stack_size) > 1,
  )
}
export function combine(ctx: Context, item: Item): Transition[] {
  const { base, catalog } = ctx
  if (base.name === 'Origin Core' && base.classId === 'PinnacleKeyStackable') {
    return [
      {
        id: 'combine-origin-core',
        family: 'Combinação',
        name: 'Formar Origin Core',
        ingredients: [{ name: 'Origin Cradle' }, { name: 'Origin Spark' }],
        requires: ['Acesso à Tower of Origins.'],
        instructions: [
          'Entre na Tower of Origins com as duas partes.',
          'Combine Origin Cradle e Origin Spark dentro da torre. Confira se o item resultante é Origin Core.',
        ],
        source: REFER + 'Origin_Cradle',
        outcomes: certain(item, 'Origin Core disponível'),
      },
    ]
  }
  const component = stackComponent(base, catalog)
  if (!component) return []
  const n = Number(component.properties!.stack_size)
  return [
    {
      id: 'combine-' + resourceId(base.name),
      family: 'Combinação',
      name: 'Formar ' + base.name,
      ingredients: [{ name: component.name, quantity: n }],
      requires: ['Componentes da mesma variante.'],
      instructions: [
        'Junte ' + n + ' unidades de ' + component.name + ' numa pilha no inventário.',
        'Confira se a pilha gerou ' + base.name + '.',
      ],
      source: REFER + component.name.replaceAll(' ', '_').replaceAll("'", ''),
      outcomes: certain(item, base.name + ' disponível'),
    },
  ]
}

export function withShards(action: Transition, catalog: Catalog): Transition[] {
  if (
    !action.id.startsWith('artificers-orb') &&
    action.id !== 'regal-orb' &&
    action.id !== 'roll-regal-orb'
  )
    return [action]
  const output = catalog.bases.find((b) => b.name === action.name)
  if (!output) return [action]
  const component = stackComponent(output, catalog)
  if (!component) return [action]
  const n = Number(component.properties!.stack_size)
  return [
    action,
    {
      ...action,
      id: 'combine-' + action.id,
      name: 'Combinar fragmentos e usar ' + action.name,
      instructions: [
        'Junte ' + n + ' unidades de ' + component.name + ' por ' + action.name + ' antes de aplicar.',
        ...action.instructions,
      ],
      ingredients: [{ name: component.name, quantity: n * (action.ingredients[0]?.quantity ?? 1) }],
      source: REFER + component.name.replaceAll(' ', '_').replaceAll("'", '') + ' • ' + action.source,
    },
  ]
}

export function expeditionActions(item: Item, ctx: Context): Transition[] {
  if (ctx.base.classId !== 'Expedition2Logbooks' || item.encounter) return []
  return bosses
    .filter((b) =>
      ctx.request.goals.some((g) => g.mode === 'required' && g.id === 'encounter' && g.value === b),
    )
    .map((b) => {
      const name = b + "'s Saga"
      return {
        id: resourceId(name),
        family: 'Sagas',
        name,
        requires: ['Acesso ao Atlas e a um nó de Logbook Expedition.'],
        ingredients: [{ name }],
        instructions: [
          'Confira se nenhuma outra Saga está ativa e clique com o botão direito em ' +
            name +
            ' no inventário.',
          'Consuma o Expedition Logbook no próximo nó de Logbook Expedition.',
          'Confira a presença do encontro com ' + b + ' no bioma revelado.',
        ],
        warnings: [
          'A Saga e o Logbook são consumidos. O objetivo é revelar o encontro, sem garantia de recompensa.',
        ],
        source: REFER + b + 's_Saga',
        outcomes: certain({ ...item, encounter: b }, 'Bioma com ' + b),
      }
    })
}

export function perfectFlux(item: Item, ctx: Context): Transition[] {
  if (
    !hasSkill(ctx.base) ||
    !ctx.request.goals.some(
      (g) =>
        g.id === 'grantedSkillLevel' &&
        g.mode === 'required' &&
        (g.max ?? 20) >= 20 &&
        (g.min ?? 1) <= 20,
    )
  )
    return []
  if (item.grantedSkillLevel !== undefined && item.grantedSkillLevel >= 20) return []
  const name = 'Perfect Flux'
  return [
    {
      id: 'perfect-flux',
      family: 'Habilidades concedidas',
      name,
      ingredients: [{ name }],
      requires: ['Arma com habilidade concedida abaixo do nível 20.'],
      instructions: [
        apply(name, ctx.base.name),
        'Confira se o nível da habilidade concedida pela arma é 20.',
      ],
      source: REFER + 'Perfect_Flux',
      outcomes: certain({ ...item, grantedSkillLevel: 20 }, 'Habilidade da arma no nível 20'),
    },
  ]
}
