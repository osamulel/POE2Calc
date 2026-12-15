import { purchaseCandidates } from '../crafting-engine/graph.js'
import { baseQuoteSchema, type BaseQuoteResult } from '../market/listings.js'
import { measureWell, observeWell } from './well.js'
import { contextFor, matches } from '../crafting-engine/targets.js'
import { weightsFor } from '../crafting-engine/natural.js'
import { validateWell } from '../crafting-engine/desecration.js'
import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { getCatalog, getCoverage } from '../game-data/index.js'
import { buildGraph, validateItem, simulateAction } from '../crafting-engine/index.js'
import { capabilities, compatible } from '../crafting-engine/capabilities.js'
import type { Capability } from '../crafting-engine/types.js'
import { baseSearch, baseSearchSchema, manualPricesSchema } from '../market/index.js'
import { solve, type Graph } from '../optimization-engine/index.js'
import { guidedRecipe, recipeFrom, advance, type Recipe } from '../recipe-generator/index.js'
import { parseItem, fold } from '../item-parser/index.js'
import version from '../../data/reference/version.json' with { type: 'json' }
import { itemSchema, planSchema, actionSchema, listSchema } from './schema.js'
import type { PlanRequest } from '../domain/index.js'
export { planSchema }

const classTargets = new Map<string, Capability[]>()
function classCapabilities(classId: string) {
  const hit = classTargets.get(classId)
  if (hit) return hit
  const catalog = getCatalog()
  const ids = new Map<string, Capability>()
  for (const base of catalog.bases.filter((b) => b.classId === classId)) {
    for (const cap of capabilities(base, catalog)) {
      const existing = ids.get(cap.id)
      if (!existing) ids.set(cap.id, { ...cap })
      else {
        if (cap.min !== undefined) existing.min = Math.min(existing.min ?? Infinity, cap.min)
        if (cap.max !== undefined) existing.max = Math.max(existing.max ?? -Infinity, cap.max)
        if (cap.options) existing.options = [...new Set([...(existing.options ?? []), ...cap.options])]
      }
    }
  }
  const rows = [...ids.values()]
  if (rows.length) classTargets.set(classId, rows)
  return rows
}

function lookup(op: string, input: unknown) {
  const c = getCatalog()
  const { baseId, classId, limit, offset, q } = listSchema.parse(input)
  const b = baseId ? c.bases.find((b) => b.id === baseId) : undefined
  if (baseId && (!b || (classId && b.classId !== classId)))
    throw new Error('A base não pertence a esta classe ou está indisponível no catálogo.')
  const term = fold(q ?? '')
  function page<T>(all: T[]) {
    return { items: all.slice(offset, offset + limit), total: all.length, offset, limit }
  }
  if (op === 'classes') return page(c.classes.filter((x) => fold(x.name + ' ' + x.id).includes(term)))
  if (op === 'bases')
    return page(
      c.bases.filter(
        (x) =>
          (!classId || x.classId === classId) &&
          (!b || x === b) &&
          (!term || fold([x.name, ...x.implicits, ...x.tags].join(' ')).includes(term)),
      ),
    )
  if (op === 'modifiers') {
    const result = page(
      c.modifiers.filter(
        (x) =>
          (!classId || x.classIds.includes(classId)) &&
          (!b || compatible(x, b)) &&
          (!term || fold([x.name, x.group, ...x.tags].join(' ')).includes(term)),
      ),
    )
    if (!b) return result
    const source = weightsFor(b.id, c.estimates)
    return {
      ...result,
      weightSource: source?.url ?? null,
      items: result.items.map((mod) =>
        mod.source !== 'natural'
          ? mod
          : {
              ...mod,
              tiers: mod.tiers.map((tier) => ({
                ...tier,
                estimatedWeight: source?.weights[tier.id] ?? null,
              })),
            },
      ),
    }
  }
  if (b) return page(capabilities(b, c).filter((a) => fold(a.name).includes(term)))
  if (classId) return page(classCapabilities(classId).filter((a) => fold(a.name).includes(term)))
  const inventory = JSON.parse(
    readFileSync(new URL('../../data/reference/actions.json', import.meta.url), 'utf8'),
  )
  const all: unknown[] = Array.isArray(inventory) ? inventory : inventory.actions
  return page(all.filter((x) => !term || fold(JSON.stringify(x)).includes(term)))
}

// Duas bases de nomes diferentes podem descrever exatamente o mesmo sorteio.
// Preserve ofertas observadas, afixos iniciais e custos distintos na comparação.
function methodKey(recipe: Recipe) {
  const natural = recipe.steps.some((s) => s.roll)
  return JSON.stringify(
    recipe.steps.map((step) => {
      const item = step.outcomes[0]?.after
      if (natural && step.actionId.startsWith('buy-') && !step.actionId.startsWith('buy-offer-'))
        return [
          'base',
          item?.ilvl,
          item?.rarity,
          item?.affixes,
          step.cost,
          step.resources.map((r) => r.owned),
        ]
      return [
        step.actionId,
        step.cost,
        step.outcomes.map((o) => o.p),
        step.resources.map((r) => [r.id, r.quantity]),
      ]
    }),
  )
}

function rollMethod(id: string) {
  const start = id.indexOf('roll-')
  return start < 0 ? undefined : id.slice(start)
}

// The public request schema is strict. Only the API can attach a snapshot to a job.
const jobSchema = planSchema.safeExtend({
  baseQuotes: z.record(z.string(), baseQuoteSchema).optional(),
})
export function optimize(request: PlanRequest, baseQuotes?: Record<string, BaseQuoteResult>) {
  manualPricesSchema.parse(request.prices)
  const catalog = getCatalog()
  const result = buildGraph(request, catalog)
  const { warnings, errors, missingPrices, minimumLevel, recommendedLevel, audit } = result
  const resources = new Map<string, { id: string; name: string }>()
  for (const byId of Object.values(result.details))
    for (const d of Object.values(byId))
      for (const r of d.resources) {
        if (r.id !== 'well-confirmation') resources.set(r.id, { id: r.id, name: r.name })
      }
  const recipes: Recipe[] = []
  let statesEvaluated = 0
  const explanation = [...warnings]
  if (!errors.length) {
    const { budget, objective } = request
    const priced = solve(result.graph, { budget, objective })
    statesEvaluated = priced.statesEvaluated
    for (const s of priced.strategies) recipes.push(recipeFrom(result, s, request, version.patch, true))
    if (!recipes.length && missingPrices.length) {
      // Contagem de etapas apenas para uma prévia, sem imputar preço ou chance dentro do orçamento.
      const draft = solve(result.unpricedGraph, {
        objective: 'cost',
        budget: 0,
        maxStrategies: 5,
        maxPoints: 1,
      })
      statesEvaluated += draft.statesEvaluated
      const methods = new Set<string>()
      const addPreview = (recipe: Recipe) => {
        const key = methodKey(recipe)
        if (!recipe.shopping.some((row) => row.additional === null) || methods.has(key)) return
        methods.add(key)
        recipes.push(recipe)
      }
      for (const s of draft.strategies) {
        addPreview(recipeFrom(result, s, request, version.patch, false))
        if (recipes.length === 3) break
      }
      // O solver primeiro varia a compra. Quando isso repete o método,
      // procure também políticas sem o primeiro sorteio de cada opção exibida.
      const tried = new Set<string>()
      for (let i = 0; i < 2 && recipes.length < 3; i++) {
        for (const r of recipes) {
          const first = r.steps.find((s) => s.roll)
          const method = first && rollMethod(first.actionId)
          if (method) tried.add(method)
        }
        if (!tried.size) break
        const graph: Graph = { start: result.unpricedGraph.start, states: {} }
        for (const [id, state] of Object.entries(result.unpricedGraph.states)) {
          graph.states[id] = {
            ...state,
            actions: state.actions.filter(
              (a) => !result.details[id]?.[a.id]?.roll || !tried.has(rollMethod(a.id) ?? ''),
            ),
          }
        }
        const next = solve(graph, { objective: 'cost', budget: 0, maxStrategies: 1, maxPoints: 1 })
        statesEvaluated += next.statesEvaluated
        const best = next.strategies[0]
        if (!best) break
        const count = recipes.length
        addPreview(recipeFrom(result, best, request, version.patch, false))
        if (recipes.length === count) break
      }
      if (objective === 'chance') {
        recipes.sort((a, b) => Number(a.knownMinimum > budget) - Number(b.knownMinimum > budget))
        if (recipes[0] && recipes[0].knownMinimum > budget)
          explanation.push(
            'Os insumos iniciais com preço já excedem o orçamento nas prévias encontradas.',
          )
      }
      if (recipes.length)
        explanation.push(
          'Faltam preços. A prévia ordena as rotas pelo número médio de ações. Preencha as cotações para comparar custo e chance no orçamento.',
        )
      else explanation.push(...draft.warnings)
    }
    if (!recipes.length || recipes[0]?.priced) explanation.push(...priced.warnings)
  }
  // Desempate conservador entre as políticas encontradas. Uma preferência precisa
  // ser satisfeita em cada estado final de sucesso conhecido da política.
  const optional = request.goals.filter((g) => g.mode === 'optional')
  if (optional.length && recipes.length) {
    for (const recipe of recipes) {
      const ends = recipe.steps.length
        ? recipe.steps.flatMap((s) => s.outcomes.filter((o) => o.complete).map((o) => o.after))
        : [recipe.initial]
      const contexts = ends.map((item) => {
        const base = item && catalog.bases.find((b) => b.id === item.baseId)
        return base && item ? { item, context: contextFor(base, catalog, request) } : null
      })
      recipe.optionalTotal = optional.length
      recipe.optionalHits = optional.filter(
        (g) => contexts.length > 0 && contexts.every((x) => x && matches(x.item, g, x.context) === true),
      ).length
    }
    const first = recipes[0]!
    const same = recipes.filter(
      (r) =>
        first.metrics &&
        r.metrics &&
        r.metrics.expectedCost === first.metrics.expectedCost &&
        r.metrics.probability === first.metrics.probability &&
        r.metrics.effectiveBudget === first.metrics.effectiveBudget,
    )
    const best = same.sort((a, b) => b.optionalHits - a.optionalHits)[0]
    if (best && best !== first) {
      best.metrics!.optimal = first.metrics!.optimal
      recipes.splice(recipes.indexOf(best), 1)
      recipes.unshift(best)
      explanation.push(
        'As condições desejáveis desempataram alternativas de mesma chance e custo entre as políticas encontradas.',
      )
    }
  }
  const names = new Set<string>()
  const distinct = recipes.filter((r) => {
    const signature = r.steps.some((s) => s.roll)
      ? methodKey(r)
      : r.steps
          .map((s) => s.name + ' ' + s.resources.map((a) => a.id + ' ' + a.quantity).join(','))
          .sort()
          .join('|')
    if (names.has(signature)) return false
    names.add(signature)
    return true
  })
  if (result.audit.some((a) => a.status === 'limit')) {
    for (const recipe of distinct) if (recipe.metrics) recipe.metrics.optimal = false
  }
  if (result.guided?.length && !errors.length) {
    if (result.guided.some((p) => !p.at(-1)!.detail.pause))
      explanation.push(
        'Well of Souls disponível como alternativa guiada. A distribuição das ofertas é desconhecida e fica fora da comparação econômica.',
      )
    if (result.guided.some((p) => p.at(-1)!.detail.pause))
      explanation.push(
        'Rolagens com pesos incompletos exigem observação e ficam fora da comparação econômica.',
      )
    for (const path of result.guided) {
      const recipe = guidedRecipe(path, request, version.patch)
      distinct.push(recipe)
      for (const r of recipe.shopping) {
        resources.set(r.id, { id: r.id, name: r.name })
        if (r.additional == null && !missingPrices.includes(r.id)) missingPrices.push(r.id)
      }
    }
  }
  const contexts = new Map<string, ReturnType<typeof contextFor>>()
  for (const r of distinct)
    for (const step of r.steps)
      for (const outcome of step.outcomes) {
        const item = outcome.after
        if (!item || item.recovered || item.reshaped) continue
        let ctx = contexts.get(item.baseId)
        if (!ctx) {
          const base = catalog.bases.find((b) => b.id === item.baseId)!
          ctx = contextFor(base, catalog, request)
          contexts.set(item.baseId, ctx)
        }
        outcome.matches = request.goals.map((g) => matches(item, g, ctx))
      }
  const baseIds = new Set([
    request.baseId,
    ...distinct.flatMap((r) => r.steps.flatMap((s) => s.outcomes.map((o) => o.after?.baseId))),
  ])
  return {
    patch: version.patch,
    league: version.league,
    recipes: distinct,
    ...(baseQuotes && { baseQuotes }),
    missingPrices,
    priceInputs: [...resources.values()],
    minimumLevel,
    recommendedLevel: distinct[0]?.steps[0]?.outcomes[0]?.after?.ilvl ?? recommendedLevel,
    bases: catalog.bases.filter((b) => baseIds.has(b.id)),
    audit,
    statesEvaluated,
    states: Object.keys(result.graph.states).length,
    errors,
    warnings: [...new Set(explanation)],
  }
}
export type PlanResult = ReturnType<typeof optimize>

export function service(operation: string, input: unknown): unknown {
  switch (operation) {
    case 'version':
      return version
    case 'coverage':
      return getCoverage()
    case 'classes':
    case 'bases':
    case 'actions':
    case 'modifiers':
      return lookup(operation, input)
    case 'parse':
      return parseItem(
        z.object({ text: z.string().trim().min(1).max(65536) }).parse(input).text,
        getCatalog(),
      )
    case 'validate': {
      const { item } = z.object({ item: itemSchema }).parse(input)
      const c = getCatalog()
      return { errors: [...validateItem(item, c), ...validateWell(item, c)] }
    }
    case 'wellEstimate':
      return measureWell(input, getCatalog(), version.patch)
    case 'purchaseCandidates':
      return purchaseCandidates(planSchema.parse(input), getCatalog())
    case 'well':
      return observeWell(input, getCatalog())
    case 'baseSearch':
      return baseSearch(baseSearchSchema.parse(input))
    case 'optimize': {
      const { baseQuotes, ...request } = jobSchema.parse(input)
      const now = Date.now()
      for (const [id, quote] of Object.entries(baseQuotes ?? {})) {
        if (request.prices[id] != null || quote.status !== 'estimated' || quote.ex == null) continue
        if (
          !quote.expiresAt ||
          Date.parse(quote.expiresAt) <= now ||
          !quote.updatedAt ||
          Date.parse(quote.updatedAt) > now
        ) {
          quote.ex = null
          quote.status = 'unavailable'
          quote.warnings.push('Cotação fora da validade no início do cálculo. Recalcule para atualizar.')
        } else request.prices[id] = quote.ex
      }
      return optimize(request, baseQuotes)
    }
    case 'advance': {
      const { recipe, stepId, outcomeId, budget } = z
        .object({
          recipe: z.custom<Recipe>((r) => !!r && typeof r === 'object' && 'steps' in r),
          stepId: z.string(),
          outcomeId: z.string(),
          budget: z.number().nonnegative().optional(),
        })
        .parse(input)
      if (recipe.objective === 'chance' && budget === undefined)
        throw new Error('Informe o saldo atual para avançar uma estratégia com orçamento limitado.')
      return advance(recipe, stepId, outcomeId, budget)
    }
    case 'validateAction':
    case 'simulate': {
      const { request, stateId, actionId, seed } = actionSchema.parse(input)
      const result = buildGraph(request, getCatalog())
      const id = stateId ?? result.graph.start
      const detail =
        Object.hasOwn(result.details, id) && Object.hasOwn(result.details[id]!, actionId)
          ? result.details[id]![actionId]
          : null
      if (!detail && !result.errors.length) {
        for (const path of result.guided ?? []) {
          const index = path.findIndex((s) => s.stateId === id && s.detail.id === actionId)
          if (index < 0) continue
          const step = path[index]!
          const next = path[index + 1]
          return operation === 'simulate'
            ? {
                item: step.after,
                label: step.detail.labels[0],
                p: next ? 1 : null,
                observation: !next,
                stateId: next?.stateId ?? 'observation',
              }
            : { valid: true, action: step.detail, errors: [], observation: !next }
        }
      }
      if (!detail || result.errors.length) {
        const errors = result.errors.length
          ? result.errors
          : ['Ação não encontrada entre as transições legais deste plano.']
        if (operation === 'simulate') throw new Error(errors.join(' '))
        return { valid: false, errors }
      }
      return operation === 'simulate'
        ? simulateAction(result, id, actionId, seed)
        : { valid: true, action: detail, errors: [] }
    }
    default:
      throw new Error('Operação desconhecida.')
  }
}
