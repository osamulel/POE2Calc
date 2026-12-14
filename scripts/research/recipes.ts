/** Auditoria dos ingredientes das receitas geradas. O estoque de teste dispensa cotações. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildGraph, satisfies } from '../../packages/crafting-engine/index.js'
import {
  resourceId,
  type Catalog,
  type Goal,
  type Item,
  type PlanRequest,
} from '../../packages/domain/index.js'
import { solve } from '../../packages/optimization-engine/index.js'
import { advance, recipeFrom } from '../../packages/recipe-generator/index.js'
import bench from '../../data/reference/bench.json' with { type: 'json' }
import version from '../../data/reference/version.json' with { type: 'json' }
import passives from '../../packages/crafting-engine/passives.json' with { type: 'json' }

const catalog: Catalog = JSON.parse(
  readFileSync(new URL('../../data/current/catalog.json', import.meta.url), 'utf8'),
)

function test(name: string, goals: Goal[], inputs: string[], initial?: Partial<Item>) {
  const base = catalog.bases.find((b) => b.name === name)
  assert(base, name)
  const units: Record<string, number> = {}
  for (const material of inputs) {
    const id = resourceId(material)
    units[id] = (units[id] ?? 0) + 1
  }
  const request: PlanRequest = {
    classId: base.classId,
    baseId: base.id,
    goals,
    objective: 'cost',
    budget: 1,
    prices: {},
    owned: units,
    item: initial
      ? { classId: base.classId, baseId: base.id, rarity: 'normal', affixes: [], ...initial }
      : undefined,
  }
  const result = buildGraph(request, catalog)
  assert.deepEqual(result.errors, [], name)
  const plan = solve(result.graph, request).strategies[0]
  assert(plan, `Sem plano para ${name} · ${JSON.stringify(goals)}`)
  assert.equal(plan.expectedCost, 0, name)
  assert.equal(plan.probability, 1, name)
  const recipe = recipeFrom(result, plan, request, version.patch, true)
  assert.deepEqual(Object.fromEntries(recipe.shopping.map((r) => [r.id, r.quantity])), units, name)
  assert(
    recipe.shopping.every((r) => r.owned === r.quantity && r.initial === 0 && r.additional === 0),
    name,
  )
  let step = recipe.steps.find((s) => s.stateId === recipe.start)
  assert(step, name)
  let count = 0
  while (step) {
    assert(step.instructions.length && step.source, name)
    assert.equal(step.outcomes.length, 1, name)
    const next = advance(recipe, step.id, step.outcomes[0].id)
    if (next.decision === 'success') {
      assert(next.item && satisfies(next.item, request, catalog), name)
      return
    }
    assert(++count < 10, name)
    step = recipe.steps.find((s) => s.id === next.nextStepId)
  }
  assert.fail(`Sem conclusão em ${name}`)
}

for (const row of bench)
  test(row.output, [{ id: 'identity', mode: 'required', value: row.output }], row.inputs)
console.log('Reforjas completas conferidas', bench.length)
for (const [name, parts] of Object.entries(passives)) {
  test('Jade Amulet', [{ id: 'allocation', mode: 'required', value: name }], parts, { ilvl: 80 })
}
console.log('Instilações completas conferidas', Object.keys(passives).length)
for (const [count, name] of ['Lesser', 'Greater', 'Perfect'].entries()) {
  test(
    'Spark',
    [{ id: 'sockets', mode: 'required', min: 3 + count, max: 3 + count }],
    [name + " Jeweller's Orb"],
    { sockets: 2, quality: 0, gemLevel: 1 },
  )
}
test('Spark', [{ id: 'quality', mode: 'required', min: 20 }], Array(4).fill("Gemcutter's Prism"), {
  sockets: 2,
  quality: 0,
  gemLevel: 1,
})
console.log('Três saltos diretos e uma aplicação de qualidade em gema conferidos')
