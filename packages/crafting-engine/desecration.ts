import rows from '../../data/reference/actions.json' with { type: 'json' }
import type { Base, Item, Affix, Catalog } from '../domain/index.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'
import { capacity, indexModifiers } from './capabilities.js'
import { sideCount, checkItem, groups } from './targets.js'

const source = 'https://www.poe2wiki.net/index.php?title=Desecrated_modifier&oldid=138150'
const bones = rows.filter(
  (row) =>
    row.family === 'desecration' &&
    row.availability === 'available' &&
    row.name.startsWith('Preserved '),
)
function bone(base: Base) {
  if (base.classId === 'Jewel' && !['Ruby', 'Emerald', 'Sapphire', 'Diamond'].includes(base.name)) return
  if (/^(Runeforged|Runemastered) /.test(base.name)) return
  return bones.find((row) => row.classIds.includes(base.classId))
}
export function canDesecrate(base: Base) {
  return !!bone(base)
}

/** An offer is conditional evidence supplied by the user. There is no random draw here. */
export function validateWell(item: Item, catalog: Catalog) {
  const base = catalog.bases.find((b) => b.id === item.baseId)
  if (!base) return []
  return wellErrors(item, { base, modifiers: indexModifiers(base, catalog) })
}
export function wellErrors(item: Item, ctx: Pick<Context, 'base' | 'modifiers'>) {
  if (item.desecration && item.desecration !== 'none' && item.rarity !== 'rare')
    return ['Confira a raridade da peça Desecrated.']
  if (item.desecration === 'hidden' && item.unknownAffixes !== 1)
    return ['A linha oculta deve ocupar uma única posição desconhecida.']
  if (item.desecration !== 'offered')
    return item.wellOptions || item.wellFee != null
      ? ['Informe o estado de escolha no Well of Souls.']
      : []
  if (
    !canDesecrate(ctx.base) ||
    item.corrupted ||
    item.sanctified ||
    item.mirrored ||
    item.unknownAffixes ||
    item.fractured ||
    item.affixes.some((a) => a.fractured)
  )
    return ['A peça não admite uma escolha verificada no Well of Souls.']
  if (item.wellOptions?.length !== 3) return ['Registre as três opções exibidas no Well of Souls.']
  if (item.wellFee == null)
    return ['Informe o custo adicional de confirmação no Well of Souls, inclusive se for zero.']
  const options = item.wellOptions
  const mods = options.map((o) => ctx.modifiers.get(o.id))
  const side = mods[0]?.side
  if (!side || side === 'other' || mods.some((m) => !m || m.side !== side || m.source !== 'natural'))
    return ['As opções precisam ser afixos reconhecidos do mesmo lado.']
  if (options.some((a) => a.fractured || a.value == null || !a.tierId))
    return ['Confirme o tier e o valor exibido de cada opção.']
  if (new Set(options.map((o) => o.id)).size !== 3)
    return ['Informe três modificadores distintos observados no jogo.']
  for (const a of options) {
    if (checkItem(reveal(item, a), ctx).length)
      return ['Pelo menos uma opção não cabe na base ou no tier informado.']
  }
  return []
}
function reveal(item: Item, a: Affix): Item {
  const { wellFee: _, wellOptions: _opts, ...prior } = item
  return { ...prior, desecration: 'revealed', affixes: [...item.affixes, a] }
}

export function desecrate(item: Item, ctx: Context, report: Report): Transition[] {
  const { base, request } = ctx
  const resource = bone(base)
  if (
    !resource ||
    item.rarity !== 'rare' ||
    item.corrupted ||
    item.mirrored ||
    item.sanctified ||
    item.unknownAffixes ||
    item.fractured ||
    item.affixes.some((a) => a.fractured)
  )
    return []
  if (item.desecration === 'offered') {
    const errors = wellErrors(item, ctx)
    if (errors.length) {
      report('Well of Souls', 'missing-data', errors.join(' '))
      return []
    }
    return item.wellOptions!.map((a, i) => {
      const mod = ctx.modifiers.get(a.id)!
      const name = mod.name.replace('#', String(a.value))
      return {
        id: 'well-choice-' + (i + 1),
        name: 'Escolher ' + name,
        family: 'Well of Souls',
        ingredients: item.wellFee
          ? [{ name: 'Confirmação no Well of Souls', id: 'well-confirmation', price: item.wellFee }]
          : [],
        requires: [
          'As três opções estão visíveis no Well of Souls. Confira o lado e o valor antes de decidir.',
        ],
        instructions: [
          'Selecione a opção ' + (i + 1) + ' — ' + name + '. Não renove a oferta.',
          'Confira o custo adicional informado de ' +
            item.wellFee +
            ' ex. Se a prévia divergir, pare e atualize as opções.',
          'Confirme a escolha e confira a linha Desecrated revelada.',
        ],
        warnings: [
          'A probabilidade é condicional às ofertas informadas. Os gastos anteriores à escolha não entram no custo adicional.',
        ],
        source,
        outcomes: certain(reveal(item, a), name + ' · Desecrated'),
      }
    })
  }
  if (
    request.goals.length !== 1 ||
    request.goals[0]?.id !== 'desecration' ||
    request.goals[0].mode !== 'required' ||
    request.goals[0].value !== 'hidden'
  )
    return []
  if (item.desecration !== 'none') {
    report(
      'Desecration',
      'missing-data',
      'Confirme no item a ausência de Desecrated, de Mark of the Abyssal Lord e de efeitos pendentes.',
    )
    return []
  }
  if (
    !item.affixes.length ||
    item.affixes.some((a) => {
      const mod = ctx.modifiers.get(a.id)
      return !mod || mod.side === 'other' || groups(mod).some((g) => /abyssal.?lord/i.test(g))
    })
  ) {
    report(
      'Desecration',
      'rule',
      'Confirme ao menos uma linha identificada e a ausência de marcas especiais.',
    )
    return []
  }
  if (
    (['prefix', 'suffix'] as const).some(
      (side) => sideCount(item, ctx, side) >= capacity(base, item, side),
    )
  ) {
    report(
      'Desecration',
      'rule',
      'O modelo de Desecration exige ao menos um prefixo e um sufixo livres.',
    )
    return []
  }
  const compatible = rows.filter(
    (row) =>
      row.family === 'desecration' &&
      row.availability === 'available' &&
      row.classIds.includes(base.classId) &&
      (row.name === resource.name ||
        (item.ilvl != null &&
          ((row.name.startsWith('Gnawed ') &&
            row.maximumItemLevel != null &&
            item.ilvl <= row.maximumItemLevel) ||
            (row.name.startsWith('Ancient ') &&
              row.minimumModifierLevel != null &&
              item.ilvl >= row.minimumModifierLevel)))),
  )
  return compatible.map((resource): Transition => ({
    id: resourceId(resource.name),
    family: 'Desecration',
    name: resource.name,
    ingredients: [{ name: resource.name }],
    requires: [
      ...(resource.maximumItemLevel != null
        ? ['Item Level até ' + resource.maximumItemLevel + '.']
        : []),
      ...(resource.minimumModifierLevel != null
        ? [
            'Modificadores a partir do nível ' +
              resource.minimumModifierLevel +
              '. O modelo exige Item Level igual ou superior.',
          ]
        : []),
      'Item Rare identificado com espaço nos dois lados. Confira que não há linha Desecrated, Mark of the Abyssal Lord, prévia ou Omen ativo.',
    ],
    instructions: [
      'No inventário, clique com o botão direito em ' +
        resource.name +
        ' e com o esquerdo em ' +
        base.name +
        '.',
      'Confira o ícone e a nova linha oculta em símbolos verdes. Pare antes de revelar.',
    ],
    warnings: ['Uma posição fica ocupada. O lado e as opções de revelação não foram estimados.'],
    source: source + ' • https://poe2db.tw/us/Desecrated_Modifiers',
    outcomes: certain(
      { ...item, desecration: 'hidden', unknownAffixes: 1 },
      'Uma linha Desecrated oculta',
    ),
  }))
}
