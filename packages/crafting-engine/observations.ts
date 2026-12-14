import { uncut } from './properties.js'
import type { Item } from '../domain/index.js'
import { augmentFor } from './capabilities.js'
import { knownResource } from './evidence.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'

// Os dois estados de saída são terminais. O primeiro requer nova leitura. O segundo
// registra os componentes e a proveniência da peça que deixou de existir.
export function observationActions(item: Item, ctx: Context, report: Report): Transition[] {
  const { request, base, catalog } = ctx
  const goal = request.goals[0]
  if (!goal || request.goals.length !== 1 || goal.mode !== 'required') return []
  if (item.corrupted || item.mirrored || item.sanctified || item.rarity === 'unique') return []
  if (
    goal.id === 'reshaped' &&
    goal.value === 'true' &&
    item === request.item &&
    knownResource('Reshape Gems', base.classId)
  ) {
    const level =
      base.classId === 'Support Skill Gem' ? Number(base.properties?.crafting_level) : item.gemLevel
    const name = level && uncut(base, level, ctx)
    if (!name || base.properties?.is_lineage || !knownResource(name, base.classId)) {
      report(
        'Reshape Gems',
        'missing-data',
        'A gema precisa ser gravável na versão ativa. Confirme o tipo e o nível na prévia.',
      )
      return []
    }
    const cost = item.reshapeGold
    if (!cost || (request.owned.gold ?? 0) < cost) {
      report(
        'Reshape Gems',
        'missing-data',
        'Importe a gema com a tarifa exibida pelo Hooded One e registre o ouro disponível no inventário. Ouro não é convertido em ex.',
      )
      return []
    }
    return [
      {
        id: 'npc-reshape',
        name: 'Reshape Gems · The Hooded One',
        family: 'Reshape Gems',
        ingredients: [{ name: 'Gold', quantity: cost }],
        requires: ['Confira no serviço a prévia de ' + name + ' e o custo de ' + cost + ' em ouro.'],
        instructions: [
          'Fale com The Hooded One e abra Reshape Gems. Escolha ' + base.name + '.',
          'Se o tipo, nível e custo coincidirem com a prévia conferida, confirme a conversão. Recolha ' +
            name +
            '.',
        ],
        warnings: [
          'A gema é consumida. A projeção termina na gema bruta. Qualidade e encaixes anteriores não são garantidos. O valor do ouro não está incluído em ex.',
        ],
        source: 'https://pathofexile2.com/community/post/683/comment/1453',
        outcomes: certain(
          { classId: base.classId, baseId: base.id, rarity: 'normal', affixes: [], reshaped: name },
          name + ' recebida',
        ),
      },
    ]
  }
  if (goal.id === 'identified' && goal.value === 'true' && item.identification === 'unidentified') {
    const name = 'Scroll of Wisdom'
    if (!knownResource(name, base.classId)) return []
    return [
      {
        id: resourceId(name),
        family: 'Identificação',
        name,
        ingredients: [{ name }],
        requires: ['Peça Magic ou Rare com a indicação Unidentified.'],
        instructions: [
          'Clique com o botão direito em Scroll of Wisdom e com o esquerdo em ' + base.name + '.',
          'Confira se a indicação Unidentified desapareceu. Copie o item identificado antes de planejar seus modificadores.',
        ],
        warnings: [
          'A identificação revela propriedades existentes. A previsão termina antes da leitura dos afixos. Confira também se você tem acesso a um serviço de identificação.',
        ],
        source: 'https://poe2db.tw/us/Scroll_of_Wisdom',
        outcomes: certain({ ...item, identification: 'inspect' }, 'Item identificado · conferir afixos'),
      },
    ]
  }
  if (goal.id !== 'recovered' || !goal.value || item !== request.item) return []
  const name = 'Orb of Extraction'
  if (!knownResource(name, base.classId)) return []
  if (!item.socketed?.includes(goal.value) || !item.unboundConfirmed) {
    report(
      'Extração',
      'missing-data',
      'Informe os nomes dos componentes no item e confirme que todos estão livres de Socket-Bound.',
    )
    return []
  }
  const valid = item.socketed.every((s) =>
    catalog.bases.some(
      (b) =>
        b.name === s &&
        augmentFor(b, base) &&
        !b.tags.includes('soul_core_bound') &&
        !b.name.includes('Legacy'),
    ),
  )
  if (!valid) {
    report(
      'Extração',
      'missing-data',
      'Algum componente não está identificado, é vinculado ou carece de validação para esta base.',
    )
    return []
  }
  const parts = item.socketed.join(', ')
  return [
    {
      id: resourceId(name),
      family: 'Extração',
      name,
      ingredients: [{ name }],
      requires: [
        'Confira os componentes de ' +
          base.name +
          ' — ' +
          parts +
          '. Nenhum pode estar marcado Socket-Bound nesta projeção.',
      ],
      instructions: [
        'Confira que pode destruir a peça e tem espaço para receber os componentes. Pare se quiser manter o equipamento.',
        'Clique com o botão direito em Orb of Extraction e com o esquerdo na peça conferida. Verifique o retorno de ' +
          parts +
          '.',
      ],
      warnings: [
        'A peça será destruída. O custo mostrado cobre o orbe. A perda do equipamento não está convertida em ex.',
      ],
      source: 'https://www.poe2wiki.net/wiki/Orb_of_Extraction',
      outcomes: certain(
        {
          baseId: base.id,
          classId: base.classId,
          rarity: 'normal',
          affixes: [],
          recovered: [...item.socketed],
        },
        'Peça destruída · componentes recuperados — ' + parts,
      ),
    },
  ]
}
