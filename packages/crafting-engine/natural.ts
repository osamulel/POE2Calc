import type { Affix, Goal, Item, Modifier, RollRange, Tier } from '../domain/index.js'
import { sum, weighted } from '../probability-engine/index.js'
import { partitionRoll } from '../probability-engine/ranges.js'
import { naturalPools, type NaturalPool } from './natural-pool.js'
import { apply, REFER } from './properties.js'
import { achieved, matches, overlaps, sideCount, tierMeets } from './targets.js'
import { capacity } from './capabilities.js'
import {
  resourceId,
  type Context,
  type Outcome,
  type Report,
  type RollEstimate,
  type Transition,
} from './types.js'

const minimumLevelSource = REFER + 'Minimum_Modifier_Level'

export function weightsFor(baseId: string, estimates: Context['catalog']['estimates']) {
  const id = estimates?.basePools[baseId]
  const pool = id && estimates?.pools[id]
  return id && pool ? { id, ...pool, collectedAt: estimates!.collectedAt } : undefined
}

function intervals(tier: Tier, goals: Goal[]) {
  const { min, max } = tier
  const whole = [{ min, max, fraction: 1 }]
  if (min == null || max == null || min === max || !goals.some((g) => g.min != null || g.max != null))
    return whole
  const stat = tier.stats?.[0]
  const points = stat ? stat.max - stat.min + 1 : max - min + 1
  if (!Number.isSafeInteger(points) || points < 2) return whole
  // O catálogo expressa os intervalos em unidades de exibição. Apenas escalas
  // lineares conhecidas podem contribuir com frações de um tier.
  const step = (max - min) / (points - 1)
  if (![1, 0.1, 0.01, 1 / 60].some((s) => Math.abs(s - step) < 1e-10)) return whole
  return partitionRoll(min, max, points, goals)
}

function hit(tier: Tier, goals: Goal[]) {
  return intervals(tier, goals).filter((range) => {
    const values = { ...tier, min: range.min, max: range.max }
    const fits = (g: Goal) => tierMeets(values, g)
    if (goals.some((g) => g.mode === 'forbidden' && fits(g) !== false)) return false
    const must = goals.filter((g) => g.mode === 'required')
    // Cada saída avança ao menos uma condição. A verificação final do grupo
    // (inclusive k de n) continua a cargo do predicado de objetivo.
    return must.some((g) => fits(g) === true) && must.every((g) => g.group || fits(g) === true)
  })
}

function observed(mod: Modifier, rolls: RollRange[]): { affix: Affix; label: string } {
  const details = rolls.map(({ tierId, min, max }) => {
    const tier = mod.tiers.find((t) => t.id === tierId)!
    const value =
      min == null || max == null ? (tier.text ?? mod.name) : min === max ? String(min) : min + '–' + max
    return tier.tier == null ? value : 'T' + tier.tier + ' · ' + value
  })
  const label = mod.name + ' (' + details.join(' ou ') + ')'
  const [only] = rolls
  if (only && rolls.length === 1) {
    const tier = mod.tiers.find((t) => t.id === only.tierId)!
    const affix: Affix = { id: mod.id, origin: 'natural', tierId: tier.id, tier: tier.tier ?? undefined }
    if (only.min !== null && only.min === only.max) affix.value = only.min
    else if (tier.min !== only.min || tier.max !== only.max) affix.rolls = rolls
    return { affix, label }
  }
  return { affix: { id: mod.id, origin: 'natural', rolls }, label }
}

/** Na busca restrita, as ações seguintes só observam grupos, vagas e
 * atendimento das condições. Os pesos e intervalos de cada transição
 * continuam específicos da moeda. O estado guarda o conjunto conservador.
 */
export function naturalProjection(item: Item, ctx: Context) {
  const affixes = item.affixes.map((affix) => {
    const mod = ctx.modifiers.get(affix.id)
    const goals = ctx.request.goals.filter((g) => g.id === affix.id && g.mode !== 'optional')
    if (
      affix.fractured ||
      (affix.origin != null && affix.origin !== 'natural') ||
      goals.some((g) => g.origin !== undefined || g.fractured !== undefined) ||
      affix.rawText !== undefined ||
      affix.values !== undefined ||
      !mod ||
      mod.source !== 'natural' ||
      !goals.some((g) => g.mode === 'required') ||
      goals.some((g) => matches(item, g, ctx) !== (g.mode === 'required'))
    )
      return affix
    const ranges = mod.tiers
      .filter((t) => t.level <= item.ilvl!)
      .flatMap((tier) => hit(tier, goals).map(({ min, max }) => ({ tierId: tier.id, min, max })))
    if (!ranges.length) return affix
    return { ...observed(mod, ranges).affix, origin: affix.origin }
  })
  return { ...item, affixes }
}

function draw(
  item: Item,
  ctx: Context,
  pool: NaturalPool,
  targets: Map<string, Goal[]>,
  report: Report,
  guide: boolean,
): Transition | undefined {
  const { base, request } = ctx
  const source = weightsFor(base.id, ctx.catalog.estimates)
  const overrides = request.baseId === base.id ? request.weightOverrides : undefined
  const missing = new Set<string>()
  const missingGroups = new Set<string>()
  const parts = new Map<string, ReturnType<typeof hit>>()
  let manual = 0
  const entries = pool.candidates.map(({ mod, tier }) => {
    const override = overrides && Object.hasOwn(overrides, tier.id) ? overrides[tier.id] : undefined
    const weight = override ?? tier.weight ?? source?.weights[tier.id]
    if (override != null) manual++
    if (weight == null || !Number.isFinite(weight) || weight <= 0) {
      missing.add(tier.id)
      missingGroups.add(mod.name)
    }
    const goals = targets.get(mod.id)
    if (goals) {
      const hits = hit(tier, goals)
      if (hits.length) parts.set(tier.id, hits)
    }
    return { value: { mod, tier }, weight }
  })
  if (!parts.size) return
  const name = pool.omen ? pool.omen + ' + ' + pool.name : pool.name
  const resources = pool.omen ? [pool.omen, pool.name] : [pool.name]
  const sources = [
    ...resources.map((r) => REFER + r.replaceAll(' ', '_')),
    ...(source ? [source.url] : []),
    ...(pool.threshold ? [minimumLevelSource] : []),
  ]
  const setup = {
    name,
    family: 'Rolagem natural',
    source: sources.join(' • '),
    ingredients: resources.map((name) => ({ name })),
    requires: [
      base.name +
        ' · ' +
        item.rarity +
        ' · iLvl ' +
        item.ilvl +
        '. Confira os afixos da etapa anterior.',
      ...(pool.threshold
        ? [
            'Nível mínimo de modificador ' +
              pool.threshold +
              '. Se o corte eliminar um tipo inteiro, permanece o melhor tier disponível para esse tipo.',
          ]
        : []),
    ],
    instructions: [
      pool.omen
        ? 'Desative os demais Omens. Clique com o botão direito em ' +
          pool.omen +
          ' e confirme o efeito ativo.'
        : 'Desative todos os Omens.',
      apply(pool.name, base.name),
      'Confira o novo afixo e o valor no item ' +
        (pool.rarity === 'rare' ? 'raro' : 'mágico') +
        '. Escolha o resultado correspondente.',
    ],
  }
  if (missing.size) {
    report(
      'Rolagem natural',
      'missing-data',
      'Pesos ausentes em ' +
        missing.size +
        ' de ' +
        entries.length +
        ' tiers elegíveis (' +
        [...missingGroups].slice(0, 2).join(', ') +
        (missingGroups.size > 2 ? ' e outros' : '') +
        '). Sorteio excluído da comparação. Uma base com o grupo já ocupado pode liberar outro cálculo.',
      name,
    )
    // Um peso desconhecido não invalida o uso da moeda. Confira se há pelo
    // menos uma saída compatível antes de recomendar o gasto até a pausa.
    if (
      !guide ||
      !pool.candidates.some(({ mod, tier }) =>
        parts.get(tier.id)?.some(({ min, max }) => {
          const { affix } = observed(mod, [{ tierId: tier.id, min, max }])
          return achieved({ ...item, rarity: pool.rarity, affixes: [...item.affixes, affix] }, ctx)
        }),
      )
    )
      return
    return {
      ...setup,
      id: 'observe-' + resourceId(name),
      pause: 'roll',
      instructions: [
        ...setup.instructions.slice(0, -1),
        'Pare e reimporte a peça com o novo afixo antes de continuar.',
      ],
      warnings: ['A distribuição é desconhecida. O novo afixo pode não atender à meta.'],
      outcomes: [
        {
          p: 1,
          item: { ...item, rarity: pool.rarity, unknownAffixes: 1 },
          label: 'Novo afixo a identificar',
        },
      ],
    }
  }
  const complete = entries.map((e) => ({ value: e.value, weight: e.weight! }))
  const grouped = new Map<string, { mod: Modifier; rolls: RollRange[]; masses: number[] }>()
  // No modo de recuperação, o afixo observado pode mudar os pesos da
  // próxima adição. Identificamos a família antes de escolher a moeda.
  const recover =
    request.recoverRegal &&
    (request.baseId || request.item) &&
    item.rarity === 'magic' &&
    pool.rarity === 'rare' &&
    targets.size === 1 &&
    request.goals.every((g) => !g.group && (ctx.modifiers.has(g.id) || g.id === 'rarity'))
      ? ctx.modifiers.get([...targets.keys()][0]!)
      : undefined
  const salvage = new Map<Modifier, number[]>()
  const failures: number[] = []
  const accepted: RollEstimate['accepted'] = []
  const distribution = weighted(complete)
  for (const [
    idx,
    {
      value: { mod, tier },
      p,
    },
  ] of distribution.entries()) {
    const ranges = parts.get(tier.id) ?? []
    for (const { min, max, fraction } of ranges) {
      const range = { tierId: tier.id, min, max }
      // Dois intervalos do mesmo tier podem provar ramos diferentes de um OU.
      const signature = targets.get(mod.id)!.map((g) => tierMeets({ ...tier, min, max }, g))
      const key = JSON.stringify([mod.id, signature])
      const group = grouped.get(key) ?? { mod, rolls: [], masses: [] }
      group.rolls.push(range)
      group.masses.push(p * fraction)
      grouped.set(key, group)
      accepted.push({
        ...range,
        modifier: mod.name,
        tier: tier.tier,
        weight: complete[idx]!.weight,
        fraction,
      })
    }
    const left = 1 - sum(ranges.map((r) => r.fraction))
    if (left > 1e-14) {
      if (
        recover &&
        recover.side !== 'other' &&
        !overlaps(mod, recover) &&
        !request.goals.some((g) => g.id === mod.id && g.mode === 'forbidden') &&
        sideCount(item, ctx, recover.side) + Number(mod.side === recover.side) <
          capacity(base, { ...item, rarity: 'rare' }, recover.side)
      ) {
        const values = salvage.get(mod) ?? []
        values.push(p * left)
        salvage.set(mod, values)
      } else failures.push(p * left)
    }
  }
  const outcomes: Outcome[] = []
  for (const { mod, rolls, masses } of grouped.values()) {
    const { affix, label } = observed(mod, rolls)
    const next = { ...item, rarity: pool.rarity, affixes: [...item.affixes, affix] }
    outcomes.push({ item: next, p: sum(masses), label })
  }
  for (const [mod, masses] of salvage) {
    outcomes.push({
      item: {
        ...item,
        rarity: 'rare',
        affixes: [...item.affixes, { id: mod.id, origin: 'natural' as const }],
      },
      p: sum(masses),
      label: (mod.side === 'prefix' ? 'Prefixo · ' : 'Sufixo · ') + mod.name,
    })
  }
  const failure = sum(failures)
  if (failure > 0)
    outcomes.push({
      item: null,
      p: failure,
      label: 'Outro resultado. Reserve a peça e encerre esta tentativa.',
    })
  const roll: RollEstimate = {
    status: manual ? 'MANUAL' : 'ESTIMATED',
    pool: source?.id,
    collectedAt: source?.collectedAt,
    eligible: entries.length,
    threshold: pool.threshold,
    side: pool.side,
    totalWeight: sum(complete.map((e) => e.weight)),
    acceptedWeight: sum(accepted.map((e) => e.weight * e.fraction)),
    accepted,
    ...(pool.name.endsWith('Exalted Orb')
      ? {
          competitors: complete.map(({ value: { mod, tier }, weight }) => ({
            tierId: tier.id,
            modifier: mod.name,
            level: tier.level,
            weight,
            fraction: sum((parts.get(tier.id) ?? []).map((r) => r.fraction)),
          })),
        }
      : {}),
    overrides: manual,
    ...(salvage.size ? { recovery: true } : {}),
  }
  return {
    ...setup,
    id: 'roll-' + resourceId(name),
    warnings: [
      manual
        ? 'Cenário com pesos manuais. Use os resultados apenas para comparar hipóteses.'
        : 'Estimativa comunitária de geração natural. A GGG não publicou as chances.',
      ...(salvage.size
        ? [
            'Identifique a nova linha antes de continuar. O próximo passo considera as vagas e os grupos que sobraram.',
          ]
        : failure > 0
          ? [
              'Se errar, a peça continua em sua posse. O cálculo recomeça sem valor de revenda. Para aproveitá-la, importe o novo estado.',
            ]
          : []),
    ],
    outcomes,
    roll,
  }
}

export function naturalActions(item: Item, ctx: Context, report: Report, guide = false): Transition[] {
  if (ctx.request.naturalRolls === false) return []
  const targets = new Map<string, Goal[]>()
  for (const g of ctx.request.goals) {
    if (
      g.mode !== 'required' ||
      g.fractured ||
      (g.origin != null && g.origin !== 'natural') ||
      ctx.modifiers.get(g.id)?.source !== 'natural' ||
      matches(item, g, ctx) === true
    )
      continue
    targets.set(
      g.id,
      ctx.request.goals.filter(
        (j) =>
          j.id === g.id &&
          j.mode !== 'optional' &&
          !j.fractured &&
          (j.origin == null || j.origin === 'natural'),
      ),
    )
  }
  if (!targets.size) return []
  return naturalPools(item, ctx).flatMap((pool) => {
    const action = draw(item, ctx, pool, targets, report, guide)
    return action ? [action] : []
  })
}
