import type { Item, Modifier, Tier } from '../domain/index.js'
import { atLevel, hasVariant, marketKey, offerKey } from './acquisition.js'
import bench from '../../data/reference/bench.json' with { type: 'json' }
import { physicalGoal } from './physical.js'
import { combine, corruptionGoal } from './special.js'
import {
  doubleEligible,
  hasSkill,
  hasAffixPool,
  inherentSockets,
  qualityLimit,
  isGem,
  qualityMaterial,
  socketLimit,
} from './capabilities.js'
import { achieved, checkItem, levelFor, properties, tierMeets } from './targets.js'
import { engrave } from './properties.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'

const benchAccess =
  'Desbloqueie a Forgemaster’s Bench entregando The Hammer of Kamasa a Oswald no Ato 3.'
const byOutput = new Map(bench.map((row) => [row.output, row]))
export function withReforging(action: Transition): Transition[] {
  const result = [action]
  if (action.family === 'Aquisição' || action.family === 'Reforja') return result
  // Trocar um único tipo de material por vez. Não é uma equivalência de preço.
  for (const name of new Set(action.ingredients.map((i) => i.name))) {
    const recipe = byOutput.get(name)
    if (!recipe || recipe.output.startsWith('Waystone')) continue
    const n = action.ingredients
      .filter((i) => i.name === name)
      .reduce((s, i) => s + (i.quantity ?? 1), 0)
    const inputs = recipe.inputs.map((name) => ({ name, quantity: n }))
    result.push({
      ...action,
      id: 'forge-' + resourceId(name) + '-' + action.id,
      name: 'Reforja e ' + action.name,
      source: recipe.source + ' • ' + action.source,
      requires: [benchAccess, ...(action.requires ?? [])],
      instructions: [
        'Na bancada, use ' +
          recipe.inputs.join(' + ') +
          ' para obter ' +
          name +
          '. ' +
          (n > 1 ? 'Repita ' + n + ' vezes no total. ' : '') +
          recipe.note,
        ...action.instructions,
      ],
      ingredients: [...action.ingredients.filter((i) => i.name !== name), ...inputs],
    })
  }
  return result
}

export function tierAffix(mod: Modifier, tier: Tier) {
  return {
    id: mod.id,
    tierId: tier.id,
    ...(tier.tier === null ? {} : { tier: tier.tier }),
    ...(tier.min === tier.max && tier.min !== null ? { value: tier.min } : {}),
  }
}

function purchase(
  ctx: Context,
  item: Item,
  id: string,
  description: string,
  extra: string[] = [],
  price?: number,
): Transition {
  const variant = hasVariant(ctx.catalog.bases, ctx.base.name)
  const distinction = variant ? ctx.base.implicits.join(' · ') || ctx.base.id.split('/').at(-1)! : ''
  if (variant) {
    description += ' · ' + distinction
    id += '-' + resourceId(ctx.base.id)
  }
  const exactLevel =
    price == null &&
    item.ilvl !== undefined &&
    (ctx.request.baseLevel !== undefined || ctx.request.goals.some((g) => ctx.modifiers.has(g.id)))
  if (exactLevel) id = atLevel(id, item.ilvl!)
  if (price == null) {
    extra = [
      ...extra,
      'Sem Desecration, fratura, espelhamento ou santificação. Confira os implícitos da variante.',
    ]
  }
  const key = price == null ? marketKey(id) : offerKey(ctx.base.name, item)
  const expected = [description, ...(item.ilvl ? ['Item Level ' + item.ilvl] : []), ...extra]
  const material = description + (exactLevel ? ' · iLvl ' + item.ilvl : '')
  return {
    id: 'buy-' + id,
    family: 'Aquisição',
    name: 'Obter ' + ctx.base.name,
    ingredients: [{ id: key, name: material, price }],
    requires: expected,
    instructions: [
      'Confira seu inventário ou encontre ' + description + ' no Trade.',
      'Antes de comprar, confirme ' + expected.join(' · ').replace(/\.$/, '') + '.',
      'Se a base divergir, importe o item e recalcule.',
    ],
    source: 'https://www.pathofexile.com/trade2',
    outcomes: certain(item, material + ' após aquisição'),
  }
}

function prepared(ctx: Context, baseItem: Item): Transition[] {
  const { request, base, modifiers } = ctx
  const result: Transition[] = []
  const desired = request.goals.filter((g) => g.mode === 'required' && modifiers.has(g.id))
  const physical = request.goals.some(physicalGoal)
  if (!desired.length && !physical) return []
  const candidates = new Map<string, { m: Modifier; tier: Tier }>()
  const natural = [...modifiers.values()].filter((m) => m.source === 'natural' && m.side !== 'other')
  const resistances = ['FireResistance', 'ColdResistance', 'LightningResistance']
  if (physical) {
    for (const m of natural.filter((m) => m.group === 'LocalPhysicalDamagePercent')) {
      for (const tier of m.tiers) candidates.set(tier.id, { m, tier })
    }
  }
  for (const goal of desired) {
    const mod = modifiers.get(goal.id)!
    for (const m of natural) {
      const direct = m.id === mod.id
      if (!direct && !(resistances.includes(mod.group) && resistances.includes(m.group))) continue
      const tiers = m.tiers.filter((t) => tierMeets(t, goal) === true).sort((a, b) => a.level - b.level)
      if (tiers[0]) candidates.set(tiers[0].id, { m, tier: tiers[0] })
    }
  }
  // Uma entrada mágica com linha conhecida permite testar bloqueios da essência.
  if (desired.length === 1) {
    const wanted = modifiers.get(desired[0]!.id)!
    const donor = natural
      .filter((m) => m.side !== wanted.side && !request.goals.some((g) => g.id === m.id))
      .flatMap((m) => m.tiers.map((tier) => ({ m, tier })))
      .sort((a, b) => a.tier.level - b.tier.level || a.tier.id.localeCompare(b.tier.id))[0]
    if (donor) candidates.set(donor.tier.id, donor)
  }
  for (const { m, tier } of candidates.values()) {
    if (request.baseLevel !== undefined && tier.level > request.baseLevel) continue
    const item: Item = {
      ...baseItem,
      rarity: 'magic',
      ilvl: Math.max(baseItem.ilvl ?? 1, tier.level),
      affixes: [tierAffix(m, tier)],
    }
    if (achieved(item, ctx) || checkItem(item, ctx).length) continue
    const id =
      'magic-' +
      (item.quality ? 'q' + item.quality + '-' : '') +
      resourceId(base.name) +
      '-' +
      resourceId(tier.id)
    result.push(
      purchase(ctx, item, id, base.name + ' (Magic, ' + (tier.text ?? m.name) + ')', [
        'Apenas esse afixo explícito, sem fratura, corrupção ou espelhamento',
        'Confira a origem natural, o tier e o intervalo do valor no item',
        ...(item.quality !== undefined ? [item.quality + '% de qualidade'] : []),
        ...(item.sockets !== undefined ? [item.sockets + ' encaixe(s)'] : []),
      ]),
    )
  }
  return result
}

export function acquisitions(ctx: Context, report: Report): Transition[] {
  const { base, request } = ctx
  const result: Transition[] = []
  const level = levelFor(ctx)
  const slug = resourceId(base.name)
  request.starts?.forEach(({ item, price }, i) => {
    if (item.baseId !== base.id) return
    const errs = checkItem(item, ctx)
    if (errs.length || !Number.isFinite(price) || price < 0) {
      report('Aquisição', 'rule', errs.join(' ') || 'Preço inválido na oferta.', String(i))
      return
    }
    const affixes = item.affixes.map(
      (a) => ctx.modifiers.get(a.id)?.name + ' ' + (a.value ?? '') + (a.fractured ? ' (Fractured)' : ''),
    )
    const extras = [
      item.name,
      item.allocation && 'Passiva ' + item.allocation,
      item.corrupted && 'Corrupted',
      item.mirrored && 'Mirrored',
      item.sanctified && 'Sanctified',
      item.quality != null && item.quality + '% de qualidade',
      item.sockets != null && item.sockets + ' encaixes',
      ...(item.socketed ?? []),
    ].filter((v): v is string => !!v)
    result.push(
      purchase(
        ctx,
        item,
        'offer-' + i + '-' + slug,
        [base.name + ' (oferta ' + (i + 1) + ', ' + item.rarity + ')', ...extras].join(' · '),
        [
          ...affixes,
          'Confirme que há outras peças equivalentes pelo mesmo preço caso precise repetir a compra.',
        ],
        price,
      ),
    )
  })
  if (
    level === Infinity ||
    (level != null && request.baseLevel !== undefined && request.baseLevel < level)
  ) {
    report('Aquisição', 'rule', 'Tiers, grupos ou espaços incompatíveis com esta base.', base.name)
    return result
  }
  const item: Item = {
    baseId: base.id,
    classId: base.classId,
    rarity: 'normal',
    affixes: [],
    ...(level === null ? {} : { ilvl: request.baseLevel ?? level }),
    ...(qualityMaterial(base) || ['Ring', 'Amulet', 'Jewel'].includes(base.classId)
      ? { quality: 0 }
      : {}),
    ...(socketLimit(base) ? { sockets: isGem(base) ? 2 : inherentSockets(base), socketed: [] } : {}),
    ...(isGem(base) && Number(base.properties?.crafting_level) > 0
      ? { gemLevel: Number(base.properties!.crafting_level) }
      : {}),
  }
  const identityOnly = request.goals.every((g) => g.id === 'identity' || g.mode === 'optional')
  if (
    !identityOnly &&
    (base.tags.includes('map_key_highest') || base.implicits.includes('Can roll Ring Modifiers'))
  ) {
    report(
      'Aquisição',
      'missing-data',
      'Esta base especial não tem aquisição normal e conjunto de afixos validados. Importe uma peça existente.',
      base.name,
    )
    return result
  }
  if (
    base.classId === 'Sceptre' &&
    request.goals.some((g) => ['sockets', 'socketed'].includes(g.id) && g.mode === 'required')
  ) {
    result.push(
      purchase(ctx, { ...item, sockets: 1 }, 'socketed-' + slug, base.name + ' (1 encaixe)', [
        'Normal, com um encaixe vazio. Não use Artificer’s Orb sem confirmar a compatibilidade.',
      ]),
    )
  }
  if (corruptionGoal(request) === 'twiceCorrupted' && doubleEligible(base)) {
    const corrupted: Item = {
      baseId: item.baseId,
      classId: item.classId,
      rarity: 'normal',
      affixes: [],
      corrupted: true,
    }
    result.push(
      purchase(ctx, corrupted, 'corrupted-' + slug, base.name + ' (Corrupted)', [
        'Exatamente uma corrupção, sem espelhamento e sem a marca Twice Corrupted',
      ]),
    )
  }
  if (base.classId === 'Expedition2Logbooks') {
    result.push(purchase(ctx, item, slug, base.name, ['Logbook disponível para uso no Atlas']))
    return result
  }
  if (hasSkill(base) && request.goals.some((g) => g.id === 'grantedSkillLevel')) {
    // A compra condiciona-se a qualquer nível abaixo de 20, sem pressupor que o ilvl da base gere 19.
    result.push(
      purchase(ctx, item, 'granted-skill-' + slug, base.name + ' (habilidade abaixo do nível 20)', [
        'Normal, sem corrupção nem espelhamento',
      ]),
    )
    return result
  }
  if (identityOnly) {
    result.push(...combine(ctx, item))
    const recipe = byOutput.get(base.name)
    if (recipe)
      result.push({
        id: 'forge-' + slug,
        family: 'Reforja',
        name: 'Reforjar ' + base.name,
        source: recipe.source,
        ingredients: recipe.inputs.map((name) => ({ name })),
        requires: [benchAccess],
        instructions: [
          recipe.note,
          'Insira ' +
            recipe.inputs.join(' + ') +
            '. Confira a prévia de ' +
            base.name +
            ', confirme a reforja e recolha o resultado.',
        ],
        warnings: ['Os componentes são consumidos. Apenas a identidade da saída é verificada.'],
        outcomes: certain(item, base.name + ' obtido'),
      })
    if (base.classId === 'Support Skill Gem') {
      result.push(...engrave(ctx, Number(base.properties?.crafting_level), item, false))
    }
    return result
  }
  if (isGem(base)) {
    const levels = new Set(
      request.goals
        .filter((g) => g.id === 'gemLevel' && g.mode === 'required')
        .map((g) => Math.max(item.gemLevel ?? 1, g.min ?? 1)),
    )
    if (!levels.size) levels.add(item.gemLevel ?? 1)
    for (const gemLevel of levels) result.push(...engrave(ctx, gemLevel, { ...item, gemLevel }, false))
    result.push(
      purchase(ctx, item, slug, base.name, [
        ...(item.gemLevel ? ['Nível da gema ' + item.gemLevel] : []),
        '2 encaixes de suporte, 0% de qualidade, sem corrupção',
      ]),
    )
    return result
  }
  if (!hasAffixPool(base)) return result
  const inputs = [item]
  if (!request.qualityPerUse && qualityMaterial(base)) {
    const levels = new Set(
      request.goals.filter((g) => g.id === 'quality' && g.mode === 'required').map((g) => g.min),
    )
    for (const q of levels) {
      if (!q || !Number.isInteger(q) || q > qualityLimit(base)) continue
      report(
        'Qualidade',
        'missing-data',
        'Sem ganho observado por aplicação, a compra exige a qualidade pronta.',
      )
      inputs.push({ ...item, quality: q })
    }
  }
  for (const input of inputs) {
    const q = input.quality ? 'q' + input.quality + '-' : ''
    const requirements = ['Normal e identificada, sem corrupção nem espelhamento']
    if (input.quality !== undefined) requirements.push(input.quality + '% de qualidade')
    if (input.sockets !== undefined)
      requirements.push(input.sockets ? input.sockets + ' encaixe(s) vazios' : 'Sem encaixes')
    const description = base.name + (input.quality ? ' (' + input.quality + '% de qualidade)' : '')
    result.push(purchase(ctx, input, q + slug, description, requirements))
    if (request.goals.some((g) => !properties.has(g.id) || physicalGoal(g)))
      result.push(...prepared(ctx, input))
  }
  return result
}
