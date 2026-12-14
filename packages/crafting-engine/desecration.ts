import rows from '../../data/reference/actions.json' with { type: 'json' }
import type { Base, Item, Affix, Catalog, Modifier, Tier, Goal } from '../domain/index.js'
import { certain, resourceId, type Context, type Report, type Transition } from './types.js'
import { capacity, indexModifiers } from './capabilities.js'
import { achieved, checkItem, groups, tierMeets, overlaps } from './targets.js'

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

type WellContext = Pick<Context, 'base' | 'modifiers'> & { catalog?: Catalog }
const materials = rows.filter(
  (row) =>
    row.family === 'desecration' &&
    row.availability === 'available' &&
    /^(Preserved|Gnawed|Ancient) /.test(row.name),
)
const omens = rows.filter(
  (row) =>
    row.family === 'omens' && row.availability === 'available' && row.name.endsWith(' Necromancy'),
)
function blocked(item: Item, ctx: WellContext) {
  return (
    item.rarity !== 'rare' ||
    item.corrupted ||
    item.twiceCorrupted ||
    item.mirrored ||
    item.sanctified ||
    item.fractured ||
    item.recovered ||
    item.reshaped ||
    item.unresolved?.length ||
    item.identification === 'unidentified' ||
    item.identification === 'inspect' ||
    item.affixes.some((a) => {
      const mod = ctx.modifiers.get(a.id)
      return (
        a.fractured ||
        a.origin === 'desecration' ||
        !mod ||
        mod.side === 'other' ||
        groups(mod).some((g) => /abyssal.?lord/i.test(g))
      )
    })
  )
}
// Only count committed lines here. The selected option replaces the reserved slot.
function fits(item: Item, ctx: WellContext, mod: Modifier) {
  return (
    mod.source === 'natural' &&
    mod.side !== 'other' &&
    (!item.desecrationSide || item.desecrationSide === mod.side) &&
    item.affixes.filter((a) => ctx.modifiers.get(a.id)?.side === mod.side).length <
      capacity(ctx.base, item, mod.side) &&
    !item.affixes.some((a) => overlaps(mod, ctx.modifiers.get(a.id)!))
  )
}
function availableTiers(item: Item, mod: Modifier, min = item.desecrationMinLevel ?? 0) {
  const tiers = mod.tiers.filter((t) => item.ilvl != null && t.level <= item.ilvl)
  const above = tiers.filter((t) => t.level >= min)
  // Minimum Modifier Level preserves the best available tier of an otherwise excluded type.
  return above.length
    ? above
    : tiers.sort((a, b) => b.level - a.level || (a.tier ?? Infinity) - (b.tier ?? Infinity)).slice(0, 1)
}
/** Recognizable observations only. No offer probability follows from natural eligibility. */
export function wellCandidates(item: Item, catalog: Catalog): Modifier[] {
  const base = catalog.bases.find((b) => b.id === item.baseId && b.classId === item.classId)
  if (!base || !canDesecrate(base) || (item.desecration !== 'hidden' && item.desecration !== 'offered'))
    return []
  const ctx = { base, modifiers: indexModifiers(base, catalog), catalog }
  if (
    blocked(item, ctx) ||
    checkItem(item, ctx).length ||
    (item.desecration === 'hidden' && wellErrors(item, ctx).length)
  )
    return []
  return [...ctx.modifiers.values()]
    .filter((m) => fits(item, ctx, m))
    .map((m) => ({
      ...m,
      tiers: availableTiers(item, m).map((t) => ({ ...t, weight: null, estimatedWeight: undefined })),
    }))
    .filter((m) => m.tiers.length)
}

/** An offer is conditional evidence supplied by the user. There is no random draw here. */
export function validateWell(item: Item, catalog: Catalog) {
  const base = catalog.bases.find((b) => b.id === item.baseId)
  if (!base) return []
  return wellErrors(item, { base, modifiers: indexModifiers(base, catalog), catalog })
}
export function wellErrors(item: Item, ctx: WellContext) {
  if (
    (item.desecrationSide || item.desecrationMinLevel != null) &&
    !['hidden', 'offered'].includes(item.desecration ?? '')
  )
    return ['A restrição da oferta exige uma linha oculta ou em escolha.']
  if (
    item.desecrationMinLevel != null &&
    (!materials.some(
      (r) => r.classIds.includes(item.classId) && r.minimumModifierLevel === item.desecrationMinLevel,
    ) ||
      item.ilvl == null ||
      item.ilvl < item.desecrationMinLevel)
  )
    return ['Nível mínimo incompatível com o material e a peça.']
  if (
    item.desecrationSide &&
    item.affixes.filter((a) => ctx.modifiers.get(a.id)?.side === item.desecrationSide).length >=
      capacity(ctx.base, item, item.desecrationSide)
  )
    return ['Não há vaga para o lado da linha oculta.']
  if (item.desecration && item.desecration !== 'none' && item.rarity !== 'rare')
    return ['Confira a raridade da peça Desecrated.']
  if (item.desecration === 'hidden' && item.unknownAffixes !== 1)
    return ['A linha oculta deve ocupar uma única posição desconhecida.']
  if (item.desecration !== 'offered')
    return item.wellOptions || item.wellFee != null
      ? ['Informe o estado de escolha no Well of Souls.']
      : []
  if (!canDesecrate(ctx.base) || blocked(item, ctx) || item.unknownAffixes || !item.ilvl)
    return ['A peça não admite uma escolha verificada no Well of Souls.']
  if (item.wellOptions?.length !== 3) return ['Registre as três opções exibidas no Well of Souls.']
  if (item.wellFee == null || !Number.isFinite(item.wellFee) || item.wellFee < 0)
    return ['Informe o custo adicional de confirmação no Well of Souls, inclusive se for zero.']
  const options = item.wellOptions
  const mods = options.map((o) => ctx.modifiers.get(o.id))
  const side = mods[0]?.side
  if (!side || side === 'other' || mods.some((m) => !m || m.side !== side || !fits(item, ctx, m)))
    return ['As opções precisam ser afixos reconhecidos do mesmo lado.']
  if (
    options.some((a, i) => {
      const t = availableTiers(item, mods[i]!).find((t) => t.id === a.tierId)
      return (
        !t ||
        a.fractured ||
        a.rolls ||
        (a.origin && a.origin !== 'desecration') ||
        (t.min != null && a.value == null)
      )
    })
  )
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
  const {
    wellFee: _,
    wellOptions: _opts,
    desecrationSide: _side,
    desecrationMinLevel: _min,
    ...prior
  } = item
  return {
    ...prior,
    desecration: 'revealed',
    affixes: [...item.affixes, { ...a, origin: 'desecration' }],
  }
}

// Existential check only. A possible value is never emitted as an observed outcome.
function canComplete(item: Item, ctx: Context, goal: Goal, t: Tier) {
  if (tierMeets(t, goal) === false) return false
  const line = { id: goal.id, tierId: t.id }
  if (t.min == null || t.max == null)
    return tierMeets(t, goal) === true && achieved(reveal(item, line), ctx)
  const stat = t.stats?.[0]
  const width = stat ? stat.max - stat.min : t.max - t.min
  const steps = Number.isSafeInteger(width) && width > 0 ? width : 1
  for (let i = 0; i <= steps; i++) {
    const value = i === steps ? t.max : t.min + ((t.max - t.min) * i) / steps
    if (tierMeets(t, goal, value) === true && achieved(reveal(item, { ...line, value }), ctx))
      return true
  }
  return false
}

export function desecrate(item: Item, ctx: Context, report: Report): Transition[] {
  const { base, request } = ctx
  const resource = bone(base)
  if (!resource || blocked(item, ctx) || item.unknownAffixes) return []
  if (item.desecration === 'offered') {
    const errors = wellErrors(item, ctx)
    if (errors.length) {
      report('Well of Souls', 'missing-data', errors.join(' '))
      return []
    }
    return item.wellOptions!.map((a, i) => {
      const mod = ctx.modifiers.get(a.id)!
      const name =
        a.value != null
          ? mod.name.replace('#', String(a.value))
          : (mod.tiers.find((t) => t.id === a.tierId)?.text ?? mod.name) +
            (a.values?.length ? ' · ' + a.values.join(' / ') : '')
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
  const first = request.goals[0]
  const isolated =
    request.goals.length === 1 &&
    first?.id === 'desecration' &&
    first.mode === 'required' &&
    first.value === 'hidden'
  const goals = request.goals.filter(
    (g) =>
      g.mode !== 'forbidden' &&
      !g.fractured &&
      (!g.origin || g.origin === 'desecration') &&
      ctx.modifiers.get(g.id)?.source === 'natural',
  )
  if (!isolated && !goals.length) return []
  if (
    item.wellOptions ||
    item.wellFee != null ||
    item.desecrationSide ||
    item.desecrationMinLevel != null ||
    checkItem(item, ctx).length
  )
    return []
  if (
    (item.desecration ?? (isolated ? undefined : 'none')) !== 'none' ||
    !item.affixes.length ||
    (!isolated && !item.ilvl)
  ) {
    report(
      'Desecration',
      'missing-data',
      'Confirme Item Level, afixos e ausência de linha Desecrated e de efeitos pendentes.',
    )
    return []
  }
  const sides = ['prefix', 'suffix'] as const
  if (
    isolated &&
    sides.some(
      (side) =>
        item.affixes.filter((a) => ctx.modifiers.get(a.id)?.side === side).length >=
        capacity(base, item, side),
    )
  ) {
    report('Desecration', 'rule', 'Sem direcionamento, o modelo exige vagas nos dois lados.')
    return []
  }
  const result: Transition[] = []
  const completion = new Map<Goal, Map<Tier, boolean>>()
  for (const material of materials) {
    if (
      !material.classIds.includes(base.classId) ||
      (material.maximumItemLevel != null &&
        (item.ilvl == null || item.ilvl > material.maximumItemLevel)) ||
      (material.minimumModifierLevel != null &&
        (item.ilvl == null || item.ilvl < material.minimumModifierLevel))
    )
      continue
    for (const side of isolated ? [undefined] : sides) {
      const omen =
        side &&
        omens.find(
          (r) => r.classIds.includes(base.classId) && r.trigger?.includes('only ' + side + ' modifiers'),
        )
      const eligible = goals.flatMap((goal) => {
        const mod = ctx.modifiers.get(goal.id)!
        if (mod.side !== side || !fits(item, ctx, mod)) return []
        // Variants share many tiers. Test each goal and tier at most once per state.
        const checked = completion.get(goal) ?? new Map<Tier, boolean>()
        completion.set(goal, checked)
        return availableTiers(item, mod, material.minimumModifierLevel ?? 0)
          .filter((t) => {
            if (!checked.has(t)) checked.set(t, canComplete(item, ctx, goal, t))
            return checked.get(t)
          })
          .map(
            (t) =>
              mod.name +
              ' · ' +
              (t.tier == null ? t.id : 'T' + t.tier) +
              (t.min == null ? '' : ' (' + t.min + '–' + t.max + ')'),
          )
      })
      if (side && (!omen || !eligible.length)) continue
      const label = side === 'prefix' ? 'prefixo' : 'sufixo'
      const names = omen ? [omen.name, material.name] : [material.name]
      result.push({
        id: names
          .slice()
          .reverse()
          .map((n) => resourceId(n))
          .join('-'),
        family: 'Desecration',
        name: names.join(' + '),
        ingredients: names.map((name) => ({ name })),
        requires: [
          ...(material.maximumItemLevel != null
            ? ['Item Level até ' + material.maximumItemLevel + '.']
            : []),
          ...(material.minimumModifierLevel != null
            ? ['Nível mínimo de modificador ' + material.minimumModifierLevel + '.']
            : []),
          'Rare identificado sem linha Desecrated, Mark of the Abyssal Lord, prévia ou Omen ativo. Confira ' +
            (side ? 'uma vaga de ' + label + ' e acesso ao Well of Souls.' : 'vagas nos dois lados.'),
        ],
        instructions: [
          ...(omen
            ? [
                'Ative ' +
                  omen.name +
                  ' com o botão direito no inventário. O próximo uso de Desecration consumirá o Omen e adicionará somente ' +
                  label +
                  '.',
              ]
            : []),
          'Clique com o botão direito em ' + material.name + ' e com o esquerdo em ' + base.name + '.',
          'Confira a nova linha oculta em símbolos verdes' +
            (side ? ' e o consumo do Omen.' : ' e pare antes de revelar.'),
          ...(side
            ? [
                'No Well of Souls, revele sem renovar. Pare e registre as três opções, tiers, valores e custo antes de escolher.',
              ]
            : []),
        ],
        warnings: side
          ? [
              'O lado está definido. As ofertas e suas chances são desconhecidas.',
              'Tiers com pelo menos um valor compatível com as metas — ' + eligible.join(', '),
            ]
          : ['Uma posição fica ocupada. O lado e as opções de revelação não foram estimados.'],
        source:
          source +
          ' • https://poe2db.tw/us/Desecrated_Modifiers' +
          (omen ? ' • https://poe2db.tw/us/' + omen.name.replaceAll(' ', '_') : ''),
        outcomes: certain(
          {
            ...item,
            desecration: 'hidden',
            unknownAffixes: 1,
            desecrationSide: side,
            desecrationMinLevel: material.minimumModifierLevel ?? undefined,
          },
          'Uma linha Desecrated oculta' + (side ? ' de ' + label : ''),
        ),
      })
    }
  }
  if (!result.length)
    report('Desecration', 'rule', 'Sem vaga, grupo ou tier compatível com a meta e o material.')
  return result
}
