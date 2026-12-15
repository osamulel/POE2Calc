import { guidedPaths, type GuidedStep } from './guided.js'
import { observationActions } from './observations.js'
import { catalystActions } from './catalysts.js'
import { validGoalFields, type Catalog, type Item, type PlanRequest } from '../domain/index.js'
import type { Graph } from '../optimization-engine/model.js'
import { assertDistribution } from '../probability-engine/index.js'
import { desecrate, wellErrors } from './desecration.js'
import { affixActions } from './affixes.js'
import { naturalActions, naturalProjection } from './natural.js'
import { levelSearch } from './levels.js'
import { implicitOptions, socketLimit } from './capabilities.js'
import { logCoverage, permitted } from './evidence.js'
import {
  corruptionActions,
  corruptionGoal,
  estimate,
  expeditionActions,
  perfectFlux,
  withShards,
} from './special.js'
import { physicalGoal, physicalSource, physicalBounds } from './physical.js'
import { propertyActions } from './properties.js'
import { acquisitions, withReforging } from './starts.js'
import { achieved, checkItem, contextFor, levelFor, properties } from './targets.js'
import {
  resourceId,
  type ActionDetail,
  type Context,
  type GraphResult,
  type Report,
  type Resource,
  type Transition,
} from './types.js'

const MAX_BASES = 24
const MAX_STATES = 440
const MAX_EDGES = 4500

function stateKey(item: Item | null, inventory: Record<string, number>) {
  const affixes = item?.affixes
    .map((a) => [
      a.id,
      a.tier,
      a.tierId,
      a.value,
      a.fractured ?? false,
      a.rolls,
      a.origin,
      a.values,
      a.rawText,
    ])
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  return JSON.stringify([
    item?.classId,
    item?.baseId,
    item?.rarity,
    item?.name,
    item?.ilvl,
    item?.quality,
    item?.qualityType,
    item?.sockets,
    item?.socketed,
    item?.allocation,
    item?.gemLevel,
    item?.implicits,
    item?.unknownAffixes ?? 0,
    item?.fractured ?? false,
    item?.sanctified ?? false,
    item?.desecration,
    item?.desecrationSide,
    item?.desecrationMinLevel,
    item?.enchantments,
    item?.unresolved,
    item?.displayedProperties,
    item?.reshapeGold,
    item?.reshaped,
    item?.identification,
    item?.recovered,
    item?.unboundConfirmed,
    item?.wellFee,
    item?.wellOptions,
    item?.mirrored ?? false,
    item?.corrupted ?? false,
    item?.twiceCorrupted ?? false,
    item?.encounter,
    item?.grantedSkillLevel,
    affixes,
    Object.entries(inventory)
      .filter(([, n]) => n > 0)
      .sort(([a], [b]) => a.localeCompare(b)),
  ])
}

export function applyTransition(
  action: Transition,
  owned: Record<string, number>,
  prices: Record<string, number>,
) {
  assertDistribution(action.outcomes)
  const inventory = { ...owned }
  const merged = new Map<string, Resource>()
  for (const input of action.ingredients) {
    const id = input.id ?? resourceId(input.name)
    const quantity = input.quantity ?? 1
    const price =
      id === 'gold' ? null : (input.price ?? (Object.hasOwn(prices, id) ? prices[id]! : null))
    if (
      !id ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      (price !== null && (!Number.isFinite(price) || price < 0))
    )
      throw new RangeError('Recurso, quantidade ou preço inválido.')
    const resource = merged.get(id) ?? { id, name: input.name, quantity: 0, owned: 0, price }
    if (resource.price !== price) throw new RangeError('Preços conflitantes para o mesmo insumo.')
    resource.quantity += quantity
    merged.set(id, resource)
  }
  let cost = 0
  const missing: string[] = []
  for (const row of merged.values()) {
    const balance =
      row.id !== 'well-confirmation' && Object.hasOwn(inventory, row.id) ? inventory[row.id]! : 0
    if (!Number.isSafeInteger(balance) || balance < 0)
      throw new RangeError('Quantidade inválida no inventário.')
    row.owned = Math.min(row.quantity, balance)
    if (row.owned) inventory[row.id] = balance - row.owned
    const n = row.quantity - row.owned
    if (row.price === null && n) missing.push(row.id)
    else cost += n * (row.price ?? 0)
  }
  const detail: ActionDetail = {
    id: action.id,
    name: action.name,
    requirements: action.requires ?? [],
    instructions: action.instructions,
    labels: action.outcomes.map((o) => o.label),
    ...(action.outcomes.some((o) => o.destroyed)
      ? { destroyed: action.outcomes.flatMap((o, i) => (o.destroyed ? [i] : [])) }
      : {}),
    source: action.source,
    warnings: action.warnings ?? [],
    ...(action.pause ? { pause: action.pause } : {}),
    ...(action.roll ? { roll: action.roll } : {}),
    ...(action.levels ? { levels: action.levels } : {}),
    resources: [...merged.values()],
  }
  return { detail, inventory, cost: missing.length ? null : cost, missing }
}

function inputs(request: PlanRequest, catalog: Catalog, errors: string[], report: Report) {
  if (!request.goals.length || request.goals.every((g) => g.mode === 'optional'))
    errors.push('Informe ao menos uma condição obrigatória ou proibida.')
  if (request.goals.some((g) => !validGoalFields(g)))
    errors.push('Use intervalos em propriedades numéricas, opções em categorias e tiers nos afixos.')
  if (request.goals.some((g) => g.min !== undefined && g.max !== undefined && g.min > g.max))
    errors.push('O valor mínimo não pode superar o máximo.')
  if (
    request.item &&
    (request.item.classId !== request.classId ||
      (request.baseId && request.baseId !== request.item.baseId))
  )
    errors.push('O item não corresponde à classe e à base informadas.')
  const only = request.baseId ?? request.item?.baseId
  const candidates = catalog.bases.filter(
    (b) => b.classId === request.classId && (!only || b.id === only),
  )
  if (!candidates.length) errors.push('Classe ou base não encontrada no catálogo do patch.')
  const unknown = request.goals.find(
    (g) =>
      !properties.has(g.id) &&
      !catalog.modifiers.some((m) => m.id === g.id && m.classIds.includes(request.classId)),
  )
  if (unknown) errors.push('Modificador fora do catálogo ou incompatível com a classe — ' + unknown.id)
  if (
    request.baseLevel != null &&
    (!Number.isInteger(request.baseLevel) || request.baseLevel < 1 || request.baseLevel > 100)
  )
    errors.push('Informe um nível de aquisição entre 1 e 100.')
  if (request.weightOverrides) {
    const fixed = candidates.find((b) => b.id === request.baseId)
    const allowed = new Set(
      fixed
        ? [...contextFor(fixed, catalog, request).modifiers.values()]
            .filter((m) => m.source === 'natural')
            .flatMap((m) => m.tiers.map((t) => t.id))
        : [],
    )
    if (
      !fixed ||
      Object.entries(request.weightOverrides).some(
        ([key, weight]) =>
          !allowed.has(key) || !Number.isFinite(weight) || weight < 0.000001 || weight > 1e9,
      )
    )
      errors.push('Peso manual inválido ou tier incompatível com a base selecionada.')
  }
  const known = new Set(Object.keys(request.prices).concat(Object.keys(request.owned)))
  const preparedPrices = [...known].filter((v) => v.startsWith('magic-') || /-ilvl-\d+$/.test(v))
  const targetNames = new Set(
    request.goals.filter((g) => g.id === 'identity' && g.mode === 'required').map((g) => g.value),
  )
  const priority = (id: string, name: string) =>
    request.starts?.some((s) => s.item.baseId === id) || targetNames.has(name)
      ? 0
      : known.has(resourceId(name)) ||
          preparedPrices.some(
            (v) =>
              v.startsWith('magic-' + resourceId(name) + '-') ||
              v.startsWith(resourceId(name) + '-ilvl-'),
          )
        ? 1
        : 2
  const sorted = candidates.sort(
    (a, b) =>
      priority(a.id, a.name) - priority(b.id, b.name) ||
      (a.level ?? 0) - (b.level ?? 0) ||
      a.id.localeCompare(b.id),
  )
  const contexts = new Map<string, Context>()
  let eligible = 0
  for (const base of sorted) {
    const ctx = contextFor(base, catalog, request)
    const floor = levelFor(ctx)
    if (
      !request.item &&
      !request.starts?.some((s) => s.item.baseId === base.id) &&
      request.goals.some(
        (g) =>
          !g.group &&
          ((g.id === 'implicit' &&
            g.mode !== 'optional' &&
            implicitOptions(base).includes(g.value!) !== (g.mode === 'required')) ||
            (g.id === 'sockets' && g.mode === 'required' && (g.min ?? 0) > socketLimit(base)) ||
            (g.id === 'identity' && g.mode === 'required' && g.value !== base.name)),
      )
    )
      continue
    if (
      !request.item &&
      !request.starts?.some((s) => s.item.baseId === base.id) &&
      (floor === Infinity || (request.baseLevel != null && floor != null && request.baseLevel < floor))
    )
      continue
    if (++eligible <= MAX_BASES) contexts.set(base.id, ctx)
  }
  if (!contexts.size && candidates.length)
    errors.push(
      'Sem base compatível com os grupos, limites de afixos e tiers selecionados. Revise os valores ou reduza os requisitos.',
    )
  if (eligible > contexts.size)
    report(
      'Aquisição',
      'limit',
      'Busca restrita a ' +
        contexts.size +
        ' de ' +
        eligible +
        ' bases elegíveis. Fixe uma base para analisá-la.',
    )
  if (request.item && contexts.has(request.item.baseId))
    errors.push(
      ...checkItem(request.item, contexts.get(request.item.baseId)!),
      ...wellErrors(request.item, contexts.get(request.item.baseId)!),
    )
  return contexts
}

function startingActions(contexts: Map<string, Context>, report: Report, compact: boolean) {
  const variants = levelSearch()
  return [...contexts.values()].map((ctx) => {
    const offers = acquisitions(ctx, report)
    return compact ? offers : offers.flatMap((a) => variants(ctx, a))
  })
}

/** A cotação usa as mesmas entradas e os mesmos pontos de mudança de iLvl do grafo. */
export function purchaseCandidates(
  request: PlanRequest,
  catalog: Catalog,
): { id: string; item: Item }[] {
  if (request.item?.desecration === 'hidden' || request.item?.desecration === 'offered') return []
  const errors: string[] = []
  const report: Report = () => {}
  const contexts = inputs(request, catalog, errors, report)
  if (errors.length) return []
  const groups = startingActions(contexts, report, false).map((actions) =>
    actions.flatMap((action) => {
      const item = action.outcomes[0]?.item
      const id = action.ingredients[0]?.id
      if (
        !action.id.startsWith('buy-') ||
        action.id.startsWith('buy-offer-') ||
        !item?.ilvl ||
        !['normal', 'magic'].includes(item.rarity) ||
        item.corrupted ||
        !id ||
        request.prices[id] != null
      )
        return []
      return [{ id, item }]
    }),
  )
  // Intercalar as bases para que muitas preparações da primeira não ocupem toda a cota.
  const purchases = new Map<string, Item>()
  const limit = 4 * MAX_BASES
  for (let i = 0; groups.some((group) => i < group.length) && purchases.size < limit; i++) {
    for (const group of groups) {
      const entry = group[i]
      if (entry) purchases.set(entry.id, entry.item)
      if (purchases.size === limit) break
    }
  }
  return [...purchases].map(([id, item]) => ({ id, item }))
}

function itemActions(item: Item, ctx: Context, report: Report): Transition[] {
  if (item.desecration === 'hidden') {
    report(
      'Well of Souls',
      'observation',
      'Registre as três ofertas do Well para continuar com esta peça.',
    )
    return []
  }
  if (
    item.sanctified ||
    item.desecration === 'revealed' ||
    (item.fractured && !item.affixes.some((a) => a.fractured))
  ) {
    report(
      'Proteção',
      'rule',
      'Estado santificado, Desecrated ou fratura sem linha identificada. Reimporte o item antes de prosseguir.',
    )
    return []
  }
  if (item.reshaped || item.recovered || item.identification === 'inspect') return []
  if (item.identification === 'unidentified') {
    const actions = observationActions(item, ctx, report)
    if (!actions.length)
      report(
        'Proteção',
        'rule',
        'Item não identificado. Planeje a identificação ou importe o item já identificado.',
      )
    return actions
  }
  if (item.desecration === 'offered') return desecrate(item, ctx, report)
  const corruptions = corruptionActions(item, ctx, report)
  if (corruptions.length) return corruptions
  if (item.mirrored || item.corrupted || item.rarity === 'unique') {
    report(
      'Proteção',
      'rule',
      item.mirrored
        ? 'Cópias espelhadas não aceitam modificações.'
        : item.corrupted
          ? 'As exceções aplicáveis aos corrompidos ainda não foram validadas.'
          : 'O efeito específico do único requer validação.',
    )
    return []
  }
  return [
    ...observationActions(item, ctx, report),
    ...catalystActions(item, ctx, report),
    ...desecrate(item, ctx, report),
    ...expeditionActions(item, ctx),
    ...perfectFlux(item, ctx),
    ...propertyActions(item, ctx, report),
    ...affixActions(item, ctx, report),
    ...naturalActions(item, ctx, report, true),
  ]
}

// Remove uma ação somente quando nenhum desfecho alcança o objetivo no grafo.
// Uma falha destrutiva com probabilidade positiva continua na distribuição original.
function prune(graph: Graph) {
  const possible = new Set<string>()
  const parents = new Map<string, Set<string>>()
  for (const [id, state] of Object.entries(graph.states)) {
    if (state.goal) possible.add(id)
    for (const a of state.actions)
      for (const o of a.outcomes) {
        if (o.p <= 0) continue
        const previous = parents.get(o.to) ?? new Set<string>()
        previous.add(id)
        parents.set(o.to, previous)
      }
  }
  for (const id of possible) for (const previous of parents.get(id) ?? []) possible.add(previous)
  for (const state of Object.values(graph.states))
    state.actions = state.actions.filter((a) => a.outcomes.some((o) => o.p > 0 && possible.has(o.to)))
  return possible
}

// As filas podem ter identificado estados diferentes. Preserve o caminho
// completo de cada variante, com preferência à preparação já cotada.
function mergeGuides(primary: GraphResult, fallback: GraphResult) {
  const paths = new Map<string, GuidedStep[]>()
  for (const path of [...(primary.guided ?? []), ...(fallback.guided ?? [])]) {
    const id = path.at(-1)!.detail.id
    const old = paths.get(id)
    if (!old || (old.some((s) => s.cost === null) && path.every((s) => s.cost !== null)))
      paths.set(id, path)
  }
  primary.guided = [...paths.values()]
}

export function buildGraph(request: PlanRequest, catalog: Catalog): GraphResult {
  const result = explore(request, catalog, false)
  if (result.errors.length || !result.warnings.some((w) => w.startsWith('Busca limitada a')))
    return result
  if (Object.keys(request.prices).length || Object.keys(request.owned).length) {
    const funded = explore(request, catalog, false, true)
    if (funded.graph.states[funded.graph.start]?.actions.length) {
      funded.missingPrices = [...new Set([...funded.missingPrices, ...result.missingPrices])].sort()
      mergeGuides(funded, result)
      funded.audit.push(
        ...result.audit.filter((a) => a.status === 'observation' || a.status === 'limit'),
      )
      funded.warnings = [
        ...new Set([
          ...funded.warnings,
          ...result.warnings.filter((w) => w.startsWith('Busca limitada a')),
        ]),
      ]
      return funded
    }
  }
  const goals = request.goals.filter((g) => g.mode === 'required')
  if (
    request.naturalRolls === false ||
    goals.length < 2 ||
    !goals.every(
      (g) => !g.group && catalog.modifiers.some((m) => m.id === g.id && m.source === 'natural'),
    ) ||
    result.unpricedGraph.states[result.graph.start]?.actions.length
  )
    return result
  // Uma fila larga pode atingir o teto antes da última adição. Neste caso,
  // tenta novamente observando apenas propriedades relevantes às adições.
  const reduced = explore(request, catalog, true)
  if (!Object.values(reduced.graph.states).some((s) => s.goal)) return result
  mergeGuides(reduced, result)
  reduced.audit.push(...result.audit.filter((a) => a.status === 'observation' || a.status === 'limit'))
  return reduced
}

function explore(
  request: PlanRequest,
  catalog: Catalog,
  compact: boolean,
  fundedOnly = false,
): GraphResult {
  const start = 's0'
  const maxStates = Math.min(MAX_STATES, request.maxStates ?? MAX_STATES)
  const observations: GuidedStep[] = []
  const result: GraphResult = {
    graph: { start, states: {} },
    unpricedGraph: { start, states: {} },
    states: {},
    inventory: {},
    details: {},
    audit: [],
    warnings: [],
    errors: [],
    missingPrices: [],
    minimumLevel: null,
    recommendedLevel: null,
  }
  const seen = new Set<string>()
  const notices = new Set<string>()
  const missing = new Set<string>()
  const report: Report = (family, status, reason, action) => {
    const key = JSON.stringify([family, status, reason, action])
    if (seen.has(key)) return
    seen.add(key)
    if (status === 'limit') notices.add(reason)
    if (result.audit.length < 500)
      result.audit.push({ family, status, reason, ...(action ? { action } : {}) })
  }
  const contexts = inputs(request, catalog, result.errors, report)
  if (fundedOnly)
    report(
      'Busca',
      'limit',
      'A busca ampla atingiu o limite. Uma segunda busca priorizou as ações com estoque ou preço disponível em cada estado.',
    )
  const supplies = new Set(catalog.bases.map((b) => b.name))
  const keys = new Map<string, string>()
  const queue: string[] = []
  const identify = (item: Item | null, inventory: Record<string, number>, project = false) => {
    if (compact && project && item && contexts.has(item.baseId))
      item = naturalProjection(item, contexts.get(item.baseId)!)
    const hash = stateKey(item, inventory)
    if (keys.has(hash)) return keys.get(hash)!
    const id = 's' + keys.size
    const ctx = item && contexts.get(item.baseId)
    const goal = !!(item && ctx && !result.errors.length && achieved(item, ctx))
    result.graph.states[id] = { goal, actions: [] }
    result.unpricedGraph.states[id] = { goal, actions: [] }
    result.details[id] = {}
    result.states[id] = item
    result.inventory[id] = inventory
    keys.set(hash, id)
    if (!goal) queue.push(id)
    return id
  }
  identify(request.item ?? null, request.owned)
  if (result.errors.length) return result
  const levels = [...contexts.values()]
    .map(levelFor)
    .filter((n): n is number => n !== null && Number.isFinite(n))
  if (levels.length) result.minimumLevel = Math.min(...levels)
  result.recommendedLevel = request.item?.ilvl ?? (contexts.size === 1 ? result.minimumLevel : null)
  if (result.graph.states[start]!.goal) return result
  if (corruptionGoal(request) === 'twiceCorrupted') notices.add(estimate)
  const physical = request.goals.filter(physicalGoal)
  if (physical.length)
    notices.add(
      'Dano físico local da arma com intervalos conservadores. Divergências de arredondamento entre a wiki e o Path of Building impedem cravar valores limítrofes.',
    )
  const hasAffixes = request.goals.some((g) => !properties.has(g.id) || physicalGoal(g))
  if (hasAffixes) {
    const message =
      request.naturalRolls === false
        ? 'Pesos naturais desativados. As rotas exigem resultados garantidos ou afixos já presentes.'
        : 'Pesos naturais sem confirmação oficial. Só entram sorteios com estimativas para todos os tiers elegíveis.'
    if (request.naturalRolls === false) notices.add(message)
    report('Afixos', 'missing-data', message)
  }
  logCoverage(request.classId, report)
  let starts = startingActions(contexts, report, compact).flat()
  if (compact) {
    report(
      'Busca',
      'limit',
      'A busca ampla atingiu o limite. A segunda busca comparou adições naturais em uma base, agrupando os tiers que satisfazem as mesmas metas. Confira a faixa da ação aplicada.',
    )
    const options = starts.filter((a) => {
      const first = a.outcomes[0]?.item
      return (
        first &&
        (a.id.startsWith('buy-offer-') ||
          first.affixes.every((v) => request.goals.some((g) => g.id === v.id && g.mode === 'required')))
      )
    })
    const leader =
      options.find((a) =>
        a.ingredients.every(
          (r) => r.price != null || request.prices[r.id!] != null || request.owned[r.id!],
        ),
      ) ??
      options.find((a) => catalog.estimates?.basePools[a.outcomes[0]!.item!.baseId]) ??
      options[0]
    // Uma oferta por origem evita multiplicar os estados pelas permutações
    // de qual afixo veio da compra. A busca ampla conserva todas as ofertas.
    const sameBase = options.filter(
      (a) => a.outcomes[0]?.item?.baseId === leader?.outcomes[0]?.item?.baseId,
    )
    const magic = sameBase.filter(
      (a) => a.outcomes[0]?.item?.rarity === 'magic' && !a.id.startsWith('buy-offer-'),
    )
    const preferred =
      magic.find((a) =>
        a.ingredients.every((r) => request.prices[r.id!] != null || request.owned[r.id!]),
      ) ?? magic[0]
    starts = sameBase.filter((a) => !magic.includes(a) || a === preferred)
    if (magic.length > 1)
      report(
        'Busca',
        'limit',
        'Na busca reduzida, apenas uma compra mágica gerada foi explorada para preservar a origem dos afixos.',
      )
  }
  const supplied = request.item
  const recoveries = new Set<string>()
  let edges = 0
  for (const stateId of queue) {
    const item = result.states[stateId]!
    const baseActions = item
      ? compact
        ? naturalActions(item, contexts.get(item.baseId)!, report)
        : itemActions(item, contexts.get(item.baseId)!, report)
      : starts
    if (item && recoveries.has(stateId)) {
      baseActions.push({
        id: 'reserve-after-regal',
        name: 'Reservar a peça',
        family: 'Aquisição',
        source: 'Decisão do jogador',
        ingredients: [],
        instructions: ['Separe a peça para uso futuro. O plano não atribui valor de revenda.'],
        outcomes: [{ p: 1, item: null, label: 'Peça reservada' }],
      })
    }
    if (
      item &&
      supplied &&
      stateId === start &&
      item.desecration !== 'offered' &&
      item.desecration !== 'hidden'
    ) {
      baseActions.push(
        ...starts.map((a) => ({
          ...a,
          warnings: [
            'Esta opção começa com outro item. Reserve o original, sem contar com revenda.',
            ...(a.warnings ?? []),
          ],
        })),
      )
    }
    const processed = new Set<string>()
    for (const action of baseActions
      .filter((a) => permitted(a, request.classId, supplies, report))
      .flatMap(withReforging)
      .flatMap((a) => withShards(a, catalog))) {
      if (processed.has(action.id)) continue
      if (!permitted(action, request.classId, supplies, report)) continue
      const next = action.outcomes[0]?.item
      const pause =
        action.pause ||
        (action.family === 'Desecration' && next?.desecration === 'hidden' && next.desecrationSide)
      if (
        edges + action.outcomes.length > MAX_EDGES ||
        (!pause && keys.size + action.outcomes.length > maxStates)
      ) {
        report(
          'Busca',
          'limit',
          'Busca limitada a ' +
            maxStates +
            ' estados e ' +
            MAX_EDGES +
            ' resultados. Alternativas podem ter sido omitidas.',
        )
        if (edges >= MAX_EDGES) break
        continue
      }
      const {
        detail,
        cost,
        inventory,
        missing: pending,
      } = applyTransition(action, result.inventory[stateId]!, request.prices)
      if (fundedOnly && cost === null) continue
      if (
        action.outcomes.some((o) => o.item && checkItem(o.item, contexts.get(o.item.baseId)!).length)
      ) {
        report(action.family, 'rule', 'Estado de saída incompatível com a classe.', action.id)
        continue
      }
      if (next && pause) {
        observations.push({ stateId, before: item, after: next, detail, cost })
        report(
          action.pause ? action.family : 'Well of Souls',
          'observation',
          action.pause
            ? 'Pesos incompletos. Reimporte a peça após adicionar o afixo.'
            : 'A linha oculta ocupa uma vaga. Registre as três ofertas reais. Distribuição desconhecida.',
          action.id,
        )
        if (pending.length)
          report(action.family, 'missing-price', 'Sem preço para ' + pending.join(', ') + '.', action.id)
        processed.add(action.id)
        edges++
        continue
      }
      const outcomes = action.outcomes.map((o) => {
        const to = identify(o.item, inventory, !!action.roll)
        if (action.roll?.recovery && o.item && !result.graph.states[to]!.goal) recoveries.add(to)
        return { p: o.p, to }
      })
      if (physical.length) {
        detail.source += ' • ' + physicalSource
        for (const [index, outcome] of action.outcomes.entries()) {
          if (!outcome.item) continue
          for (const goal of physical) {
            const bounds = physicalBounds(outcome.item, contexts.get(outcome.item.baseId)!, goal.id)
            if (bounds)
              detail.labels[index] +=
                ' · Dano físico ' +
                (goal.id === 'physicalMinimum' ? 'mínimo' : 'máximo') +
                ' da arma em ' +
                bounds.join('–')
          }
        }
      }
      if (outcomes.every((o) => o.to === stateId)) continue
      processed.add(action.id)
      edges += outcomes.length
      result.details[stateId]![action.id] = detail
      result.unpricedGraph.states[stateId]!.actions.push({
        id: action.id,
        cost: action.id === 'reserve-after-regal' ? 0 : 1,
        outcomes,
      })
      if (cost === null) {
        report(action.family, 'missing-price', 'Sem preço para ' + pending.join(', ') + '.', action.id)
      } else {
        result.graph.states[stateId]!.actions.push({ id: action.id, cost, outcomes })
        report(action.family, 'evaluated', 'Transição avaliada com preço ou estoque.', action.id)
      }
    }
  }
  result.guided = guidedPaths(result, observations)
  const feasible = prune(result.unpricedGraph)
  prune(result.graph)

  for (const [state, details] of Object.entries(result.details)) {
    const viable = new Set(result.unpricedGraph.states[state]!.actions.map((a) => a.id))
    for (const [key, detail] of Object.entries(details)) {
      if (!viable.has(key)) {
        delete details[key]
        continue
      }
      for (const resource of detail.resources) {
        if (resource.price === null && resource.owned < resource.quantity) missing.add(resource.id)
      }
    }
  }
  const rolls = Object.values(result.details)
    .flatMap((d) => Object.values(d))
    .filter((d) => d.roll)
  if (rolls.length) {
    notices.add(
      'Pesos estimados pela comunidade. O modelo sorteia os tiers elegíveis por peso e considera os valores do tier equiprováveis.',
    )
    if (rolls.some((d) => d.roll?.overrides))
      notices.add('O cenário inclui pesos manuais específicos desta base.')
  }
  const excluded = result.audit.find(
    (a) => a.family === 'Rolagem natural' && a.status === 'missing-data',
  )
  if (excluded && !feasible.has(start)) notices.add(excluded.reason)
  if (excluded && feasible.has(start))
    notices.add(
      'Alguns sorteios ficaram fora da comparação por falta de pesos. Veja os detalhes da busca.',
    )
  if (!feasible.has(start) && !result.guided.length && supplied?.desecration !== 'hidden') {
    const causes = result.audit.filter(
      (a) =>
        (a.status === 'missing-data' &&
          [
            'Reshape Gems',
            'Extração',
            'Catalysts',
            'Desecration',
            'Well of Souls',
            'Qualidade',
            'Encaixes',
            'Augments',
            'Essências',
          ].includes(a.family)) ||
        a.family === 'Proteção',
    )
    for (const cause of causes.slice(0, 3)) notices.add(cause.reason)
    notices.add(
      'Nenhuma rota validada alcançou o alvo nos limites da busca. Confira a base, o estado importado e os requisitos.',
    )
  }
  result.missingPrices = [...missing].sort()
  result.warnings = [...notices]
  return result
}
