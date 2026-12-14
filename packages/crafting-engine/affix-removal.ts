import type { Affix, Item, Modifier, Tier } from '../domain/index.js'
import { capacity } from './capabilities.js'
import { knownResource } from './evidence.js'
import { apply, REFER } from './properties.js'
import { tierAffix } from './starts.js'
import { affixCount, checkItem, overlaps, sideCount } from './targets.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'

const official = 'https://pathofexile2.com/community/post/683/comment/1453'
const source = (name: string) => REFER + name.replaceAll(' ', '_')
type Side = 'prefix' | 'suffix'
const sides: Side[] = ['prefix', 'suffix']

/** Remove uma ou mais linhas sem atribuir probabilidade à identidade escolhida.
 * Fora do conjunto candidato, tudo fica intacto. Dentro dele, só a contagem
 * restante é observável de antemão. O estado resultante não permite rolar outra
 * linha identificada antes de importar as linhas sobreviventes.
 */
function project(item: Item, candidates: Affix[], quantity: number, addition?: Affix): Item {
  const kept = item.affixes.filter((a) => !candidates.includes(a))
  const unknown = candidates.length - quantity
  return {
    ...item,
    affixes: addition ? [...kept, addition] : kept,
    ...(unknown ? { unknownAffixes: unknown } : {}),
  }
}

function options(removable: Affix[], ctx: Context, operation: 'Crystallisation' | 'Annulment') {
  const list: { candidates: Affix[]; omen?: string; side?: Side }[] = [{ candidates: removable }]
  for (const side of sides) {
    const candidates = removable.filter((a) => ctx.modifiers.get(a.id)?.side === side)
    if (!candidates.length || candidates.length === removable.length) continue
    const omen = 'Omen of ' + (side === 'prefix' ? 'Sinistral' : 'Dextral') + ' ' + operation
    if (knownResource(omen, ctx.base.classId)) list.push({ candidates, side, omen })
  }
  return list
}

const scope = (side?: Side) =>
  side === 'prefix'
    ? 'entre os prefixos'
    : side === 'suffix'
      ? 'entre os sufixos'
      : 'entre todos os afixos removíveis'
const activate = (omen?: string) =>
  omen
    ? 'Desative os demais Omens. Clique com o botão direito em ' + omen + ' e confira se está ativo.'
    : 'Desative todos os Omens antes da operação.'

/** Perfect e Corrupted Essences têm um destino fixo por classe. O Omen só
 * restringe a remoção. O lado de entrada pode ser diferente do lado de saída. */
export function replaceWithEssence(
  item: Item,
  ctx: Context,
  report: Report,
  name: string,
  mod: Modifier,
  tier: Tier,
): Transition[] {
  if (
    item.rarity !== 'rare' ||
    item.unknownAffixes ||
    !item.affixes.length ||
    mod.side === 'other' ||
    !knownResource(name, item.classId)
  )
    return []
  const existing = item.affixes.map((a) => ctx.modifiers.get(a.id)!)
  if (
    item.fractured ||
    item.affixes.some((a) => a.fractured) ||
    existing.some((m) => m.source !== 'natural' || m.side === 'other')
  ) {
    report(
      'Essências',
      'missing-data',
      'A interação da substituição com linhas especiais ou protegidas requer confirmação.',
      name,
    )
    return []
  }
  if (existing.some((m) => overlaps(m, mod))) {
    report('Essências', 'rule', 'O grupo de destino já está ocupado antes da remoção.', name)
    return []
  }
  // As fontes concordam na identidade, mas divergem no intervalo destas
  // três concessões. Ver docs/research/AFFIX_EXTENSION.md.
  const disputed =
    name === 'Essence of Hysteria' && ['Body Armour', 'Focus', 'Quiver'].includes(item.classId)
  if (
    disputed &&
    ctx.request.goals.some(
      (g) => g.id === mod.id && (g.min !== undefined || g.max !== undefined || g.tier !== undefined),
    )
  ) {
    report(
      'Essências',
      'missing-data',
      'As fontes divergem sobre o valor desta linha. Só a identidade do modificador está confirmada.',
      name,
    )
    return []
  }
  const breach = tier.id === 'EssenceBreach'
  const addition: Affix = disputed
    ? { id: mod.id, origin: 'essence' }
    : { ...tierAffix(mod, tier), origin: 'essence', ...(breach ? { fractured: true } : {}) }
  const line = disputed ? mod.name : (tier.text ?? mod.name)
  const incoming = mod.side === 'prefix' ? 'prefixo' : 'sufixo'
  const output: Transition[] = []
  for (const { candidates, side, omen } of options(item.affixes, ctx, 'Crystallisation')) {
    const operation = omen ? omen + ' + ' + name : name
    // Exigir uma saída válida em cada ramo impede garantir uma troca com o
    // lado de destino cheio e uma remoção que possa ocorrer do lado oposto.
    if (candidates.some((a) => checkItem(project(item, [a], 1, addition), ctx).length)) {
      report(
        'Essências',
        'rule',
        'Uma das remoções possíveis deixaria o destino sem vaga. Confira o lado do Omen.',
        operation,
      )
      continue
    }
    const result = project(item, candidates, 1, addition)
    const lost =
      candidates.length === 1
        ? 'A linha ' + ctx.modifiers.get(candidates[0]!.id)!.name + ' será removida.'
        : 'Uma de ' +
          candidates.length +
          ' linhas será perdida ' +
          scope(side) +
          '. As demais linhas desse conjunto precisam ser conferidas no jogo.'
    output.push({
      id: resourceId(operation),
      name: operation,
      family: omen ? 'Omens' : 'Essências',
      ingredients: [...(omen ? [{ name: omen }] : []), { name }],
      requires: [
        ctx.base.name +
          ' Rare identificada, sem proteção ou efeito pendente. Confira uma vaga de ' +
          incoming +
          ' após a remoção ' +
          scope(side) +
          '.',
      ],
      instructions: [
        activate(omen),
        'Confira se ' + name + ' concede o ' + incoming + ' ' + line + ' nesta classe.',
        apply(name, ctx.base.name),
        'Confira a nova linha' +
          (breach ? ' Fractured' : '') +
          ' e a perda de um afixo. Importe o resultado antes de planejar outra mudança nas linhas sorteadas.',
      ],
      warnings: [
        lost,
        ...(omen ? ['O Omen limita a remoção. A essência determina a linha adicionada.'] : []),
        ...(disputed
          ? [
              'As fontes divergem sobre os valores. Só a identidade do afixo foi projetada. Confira a prévia antes de aplicar a essência.',
            ]
          : tier.min !== tier.max
            ? ['O valor varia dentro da faixa. O alvo aceito cobre todo o intervalo.']
            : []),
        ...(breach
          ? [
              'O modificador de qualidade máxima fica fraturado. A qualidade atual permanece separada do limite.',
            ]
          : []),
      ],
      source: [
        source(name),
        ...(omen ? [source(omen)] : []),
        ...(disputed
          ? ['https://www.poe2wiki.net/index.php?title=Essence_of_Hysteria&oldid=131808']
          : []),
        official,
      ].join(' • '),
      outcomes: certain(
        result,
        'Rare · ' + line + (breach ? ' · Fractured' : '') + ' · ' + affixCount(result) + ' afixos',
      ),
    })
  }
  return output
}

/** Metas de quantidade e espaço livre continuam calculáveis quando a remoção
 * exata é desconhecida. Os casos de candidato único já ficam em annul(). */
export function aggregateAnnulments(item: Item, ctx: Context): Transition[] {
  const goals = ctx.request.goals.filter(
    (g) =>
      g.mode === 'required' &&
      ((g.id === 'affixCount' && g.max !== undefined) ||
        (['freePrefixes', 'freeSuffixes'].includes(g.id) && g.min !== undefined)),
  )
  if (!goals.length || item.unknownAffixes || !['magic', 'rare'].includes(item.rarity)) return []
  const removable = item.affixes.filter((a) => !a.fractured)
  if (removable.length < 2 || removable.some((a) => ctx.modifiers.get(a.id)!.side === 'other')) return []
  const name = 'Orb of Annulment'
  const output: Transition[] = []
  for (const { candidates, side, omen } of options(removable, ctx, 'Annulment')) {
    if (candidates.length < 2) continue
    const amounts = new Set<number>()
    for (const goal of goals) {
      if (goal.id === 'affixCount') {
        amounts.add(affixCount(item) - goal.max!)
        continue
      }
      const wanted = goal.id === 'freePrefixes' ? 'prefix' : 'suffix'
      const free = capacity(ctx.base, item, wanted) - sideCount(item, ctx, wanted)
      // Quando há dois lados possíveis, a primeira remoção pode já bastar.
      // Não planejar mais perdas às cegas nem assumir uma distribuição de lados.
      if (candidates.every((a) => ctx.modifiers.get(a.id)?.side === wanted) && goal.min! > free)
        amounts.add(goal.min! - free)
    }
    for (const quantity of amounts) {
      if (
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > candidates.length ||
        quantity >= item.affixes.length
      )
        continue
      const result = project(item, candidates, quantity)
      if (checkItem(result, ctx).length) continue
      const operation = omen ? omen + ' + ' + name : name
      output.push({
        id: resourceId(operation) + '-count-' + quantity,
        name: operation + (quantity > 1 ? ' × ' + quantity : ''),
        family: omen ? 'Omens' : 'Anulação',
        ingredients: [...(omen ? [{ name: omen, quantity }] : []), { name, quantity }],
        requires: [
          'Item identificado. Confira ' +
            candidates.length +
            ' candidatos ' +
            scope(side) +
            ' e as linhas protegidas.',
        ],
        instructions: [
          activate(omen),
          apply(name, ctx.base.name),
          ...(quantity > 1
            ? [
                'Faça ' +
                  quantity +
                  ' aplicações ao todo.' +
                  (omen ? ' Reative um novo Omen antes de cada aplicação.' : ''),
              ]
            : []),
          'Pare ao chegar a ' +
            affixCount(result) +
            ' afixos. Confira as linhas sobreviventes e importe o item para recalcular.',
        ],
        warnings: ['A remoção é definitiva. A identidade das linhas removidas não foi estimada.'],
        source: [source(name), ...(omen ? [source(omen)] : [])].join(' • '),
        outcomes: certain(
          result,
          affixCount(result) + ' afixos após ' + quantity + ' remoção(ões) ' + scope(side),
        ),
      })
    }
  }
  return output
}
