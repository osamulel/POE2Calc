import rows from '../../data/reference/actions.json' with { type: 'json' }
import type { Base, Item } from '../domain/index.js'
import { qualityLimit } from './capabilities.js'
import { achieved } from './targets.js'
import {
  certain,
  resourceId,
  type Capability,
  type Context,
  type Report,
  type Transition,
} from './types.js'

// O identificador do jogo distingue Jewel de Jewellery. O nome da base não faz essa distinção.
const variants = rows.flatMap((row) => {
  if (row.family !== 'quality' || row.availability !== 'available' || row.status !== 'CROSS_VALIDATED')
    return []
  const match = /^use\.Currency\/Currency(Jewel|Jewellery)Quality([A-Z][a-z]+)$/.exec(row.id)
  if (!match) return []
  const classes = match[1] === 'Jewel' ? ['Jewel'] : ['Ring', 'Amulet']
  return [{ name: row.name, type: match[2], classes: classes.filter((id) => row.classIds.includes(id)) }]
})
function options(base: Base) {
  return variants.filter((v) => v.classes.includes(base.classId))
}

export function catalystCapabilities(base: Base): Capability[] {
  const types = options(base).map((variant) => variant.type)
  if (!types.length) return []
  return [
    { id: 'qualityType', name: 'Tipo de qualidade do Catalyst', options: types },
    { id: 'quality', name: 'Qualidade do Catalyst (%)', min: 0, max: qualityLimit(base) },
  ]
}

const family = 'Catalysts'
const isQuality = (id: string) => id === 'qualityType' || id === 'quality'

function gain(value?: number) {
  return value && Number.isInteger(value) && value >= 1 && value <= 20 ? value : undefined
}

// O menor número de aplicações precisa atender também a máximos, exclusões e grupos.
function firstAmount(item: Item, ctx: Context, current: number, limit: number, increment: number) {
  const last = Math.ceil((limit - current) / increment)
  for (let quantity = 1; quantity <= last; quantity++) {
    const quality = Math.min(limit, current + quantity * increment)
    if (achieved({ ...item, quality }, ctx)) return { quality, quantity }
  }
}

export function catalystActions(item: Item, ctx: Context, report: Report): Transition[] {
  const { base, request } = ctx
  const { goals, qualityPerUse } = request
  if (!goals.some((g) => isQuality(g.id) && g.mode !== 'optional')) return []
  const choices = options(base)
  if (!choices.length || achieved(item, ctx)) return []
  if (
    item.classId !== base.classId ||
    item.baseId !== base.id ||
    item.corrupted ||
    item.mirrored ||
    item.sanctified ||
    (item.desecration && item.desecration !== 'none') ||
    item.rarity === 'unique'
  ) {
    report(family, 'rule', 'Use uma base compatível e modificável de raridade Normal, Magic ou Rare.')
    return []
  }
  if (goals.some((g) => !isQuality(g.id))) {
    report(
      family,
      'missing-data',
      'Avalie o tipo e o percentual de qualidade isoladamente. O efeito sobre valores de modificadores e outras etapas ainda não foi validado.',
    )
    return []
  }
  const current = item.quality
  const limit = qualityLimit(base)
  if (
    current == null ||
    !Number.isInteger(current) ||
    current < 0 ||
    (current === 0 ? item.qualityType != null : !choices.some((v) => v.type === item.qualityType))
  ) {
    report(
      family,
      'missing-data',
      'Confirme a qualidade atual. Informe 0 para uma base sem qualidade ou indique o percentual e o tipo de Catalyst já aplicado.',
    )
    return []
  }
  if (current >= limit) {
    report(
      family,
      'rule',
      'A qualidade já atingiu o limite validado de ' +
        limit +
        '% nesta base. A troca no limite exige confirmação.',
    )
    return []
  }
  const numeric = goals.some((g) => g.id === 'quality' && g.mode !== 'optional')
  const specialLimit = item.affixes.some((a) => ctx.modifiers.get(a.id)?.group === 'LocalMaximumQuality')
  if (numeric && (specialLimit || item.unknownAffixes)) {
    report(
      family,
      'missing-data',
      'Confirme os afixos. A projeção numérica requer o limite de qualidade normal da base, sem bônus de afixos.',
    )
    return []
  }
  const increment = gain(qualityPerUse)
  const actions: Transition[] = []
  const newType = goals.some(
    (g) => g.id === 'qualityType' && g.mode === 'required' && g.value !== item.qualityType,
  )
  for (const { name, type } of choices) {
    const replaces = current > 0 && item.qualityType !== type
    // O texto do recurso garante o tipo, sem especificar o novo percentual na troca.
    const after: Item = { ...item, qualityType: type, quality: undefined }
    let quantity = 1
    if (!achieved(after, ctx)) {
      if (!numeric || !increment || replaces) continue
      const result = firstAmount(after, ctx, current, limit, increment)
      if (!result) continue
      after.quality = result.quality
      quantity = result.quantity
    }
    const label =
      after.quality === undefined
        ? 'Qualidade de tipo ' + type
        : after.quality + '% de qualidade de tipo ' + type
    const warnings = [
      'Confira no jogo os valores dos modificadores afetados. A meta avalia apenas a qualidade do item.',
    ]
    if (replaces)
      warnings.push(
        'O Catalyst substitui a qualidade ' +
          item.qualityType +
          ' atual. O percentual anterior pode ser perdido.',
      )
    if (after.quality === undefined)
      warnings.push(
        'O percentual após a aplicação é desconhecido. Confira o valor e importe o item novamente para calcular novos usos.',
      )
    else
      warnings.push(
        'Cálculo condicionado ao ganho informado de ' +
          qualityPerUse +
          ' ponto(s) percentuais por uso. Se o ganho mudar, pare e recalcule.',
      )
    actions.push({
      id: resourceId(name) + '-' + quantity,
      family,
      name,
      ingredients: [{ name, quantity }],
      requires: [
        base.name +
          ' com ' +
          current +
          '% de qualidade' +
          (item.qualityType ? ' do tipo ' + item.qualityType : '') +
          ' e limite de ' +
          limit +
          '%.',
      ],
      instructions: [
        'No inventário, clique com o botão direito em ' +
          name +
          ' e depois com o esquerdo em ' +
          base.name +
          '.',
        (quantity > 1
          ? 'Faça ' + quantity + ' aplicações ao todo, conferindo o ganho a cada uso. '
          : '') +
          'Confira o resultado esperado no item — ' +
          label +
          '.',
      ],
      warnings,
      source: 'https://poe2db.tw/us/' + name.replaceAll("'", '').replaceAll(' ', '_'),
      outcomes: certain(after, label),
    })
  }
  if (!actions.length && numeric) {
    if (current > 0 && newType)
      report(
        family,
        'missing-data',
        'Ao trocar de tipo, o percentual resultante é desconhecido. Planeje primeiro o novo tipo e depois importe o resultado.',
      )
    else if (!increment)
      report(
        family,
        'missing-data',
        'Para estimar o percentual, informe o ganho observado por uso deste Catalyst no mesmo nível de item.',
      )
    else
      report(
        family,
        'rule',
        'O ganho informado e o limite da base não permitem alcançar a faixa de qualidade solicitada.',
      )
  }
  return actions
}
