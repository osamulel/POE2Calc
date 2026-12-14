import { strict as assert } from 'node:assert'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import rows from '../../data/reference/actions.json' with { type: 'json' }
import { resourceId, type Item, type PlanRequest, type Goal } from '../../packages/domain/index.js'
import { getCatalog, catalogVersion } from '../../packages/game-data/index.js'
import {
  capabilities,
  compatible,
  socketLimit,
  inherentSockets,
} from '../../packages/crafting-engine/capabilities.js'
import { optimize, planSchema } from '../../packages/contracts/index.js'
import { advance } from '../../packages/recipe-generator/index.js'

// Valor unitário e tarifa do NPC são entradas controladas de teste.
const catalog = getCatalog()
function scenario(row: (typeof rows)[number], classId: string) {
  const { name, family } = row
  const list = catalog.bases.filter((b) => b.classId === classId)
  let b = list[0]!
  let item: Item | undefined = { classId, baseId: b.id, rarity: 'magic', ilvl: 82, affixes: [] }
  let goal: Goal = { id: 'identified', mode: 'required', value: 'true' }
  let starts: PlanRequest['starts']
  const owned: PlanRequest['owned'] = {}
  let prices: PlanRequest['prices'] = { [resourceId(name)]: 1 }
  let expected = 1
  if (family === 'identify') {
    item.identification = 'unidentified'
  } else if (family === 'extraction') {
    b = list.find(
      (b) => socketLimit(b) > 0 && capabilities(b, catalog).some((c) => c.id === 'recovered'),
    )!
    const part = capabilities(b, catalog).find((x) => x.id === 'recovered')!.options![0]!
    item = {
      classId,
      baseId: b.id,
      rarity: 'normal',
      ilvl: 82,
      affixes: [],
      sockets: Math.max(inherentSockets(b), 1),
      socketed: [part],
      unboundConfirmed: true,
    }
    goal = { id: 'recovered', value: part, mode: 'required' }
  } else if (row.id === 'npc.reshape') {
    b = list.find((b) => ['Ice Nova', 'Close Combat I', 'Blasphemy'].includes(b.name))!
    item = {
      classId,
      baseId: b.id,
      rarity: 'normal',
      affixes: [],
      reshapeGold: 70,
      ...(classId === 'Support Skill Gem' ? {} : { gemLevel: Number(b.properties?.crafting_level) }),
    }
    owned.gold = 70
    expected = 0
    prices = {}
    goal = { id: 'reshaped', value: 'true', mode: 'required' }
  } else if (family === 'desecration' && /^(Ancient|Gnawed) /.test(name)) {
    b = list.find((b) => (b.level ?? 1) <= 60 && !/^Rune(forged|mastered)/.test(b.name))!
    const mod = catalog.modifiers.find(
      (m) =>
        compatible(m, b) &&
        m.source === 'natural' &&
        m.side === 'prefix' &&
        m.tiers.some((t) => t.level <= 60),
    )!
    item = {
      classId,
      baseId: b.id,
      rarity: 'rare',
      ilvl: 60,
      affixes: [{ id: mod.id, tierId: mod.tiers.find((t) => t.level <= 60)!.id }],
      desecration: 'none',
    }
    goal = { id: 'desecration', value: 'hidden', mode: 'required' }
  } else if (family === 'combine' && name.endsWith(' Splinter')) {
    const source = catalog.bases.find((x) => x.name === name && x.classId === classId)!
    b = catalog.bases.find((x) => x.id === source.properties?.full_stack_turns_into)!
    item = undefined
    goal = { id: 'identity', value: b.name, mode: 'required' }
    expected = 300
  } else if (row.id === 'trade.acquire') {
    if (classId.endsWith('Skill Gem')) {
      b = list.find((b) => ['Ice Nova', 'Blasphemy'].includes(b.name))!
      item = {
        classId,
        baseId: b.id,
        rarity: 'normal',
        affixes: [],
        sockets: 3,
        gemLevel: Number(b.properties?.crafting_level),
      }
      goal = { id: 'sockets', mode: 'required', min: 3 }
    } else if (['SoulCore', 'StackableCurrency'].includes(classId)) {
      b = list.find((b) => capabilities(b, catalog).some((c) => c.id === 'identity'))!
      item = { classId, baseId: b.id, rarity: 'normal', affixes: [] }
      goal = { id: 'identity', mode: 'required', value: b.name }
    } else {
      const mod = catalog.modifiers.find(
        (m) => compatible(m, b) && m.source === 'natural' && m.tiers.some((t) => t.level <= 82),
      )
      if (!mod) return
      item.affixes = [{ id: mod.id, tierId: mod.tiers.find((t) => t.level <= 82)!.id }]
      goal = { id: 'rarity', mode: 'required', value: 'magic' }
    }
    starts = [{ item, price: 1 }]
    item = undefined
    prices = {}
  } else return
  assert(
    capabilities(b, catalog).some((c) => c.id === goal.id),
    name + ' ' + classId,
  )
  return {
    q: planSchema.parse({
      item,
      classId: b.classId,
      baseId: b.id,
      starts,
      goals: [goal],
      budget: expected,
      objective: 'chance',
      prices,
      owned,
    }),
    expected,
  }
}
export function serviceEvidence() {
  const out = []
  for (const row of rows) {
    if (
      row.availability !== 'available' ||
      (!['identify', 'extraction', 'combine', 'desecration'].includes(row.family) &&
        !['trade.acquire', 'npc.reshape'].includes(row.id))
    )
      continue
    for (const classId of row.classIds) {
      const scenarioForClass = scenario(row, classId)
      if (!scenarioForClass) continue
      const { q, expected } = scenarioForClass
      const result = optimize(q)
      const recipe = result.recipes[0]
      const label =
        row.id +
        ' ' +
        classId +
        ' ' +
        result.errors.join(',') +
        ' ' +
        result.warnings.slice(0, 2).join(',')
      assert(recipe?.priced, label)
      assert.equal(recipe.metrics?.expectedCost, expected, label)
      assert.equal(recipe.metrics?.probability, 1, label)
      assert.equal(recipe.steps.length, 1, label)
      const step = recipe.steps[0]!
      assert(step.instructions.length && step.source, label)
      const use = recipe.shopping[0]!
      if (row.id === 'npc.reshape')
        assert(use.owned === 70 && use.id === 'gold' && recipe.economicCost === null, label)
      else if (row.id === 'trade.acquire') assert(step.actionId.startsWith('buy-offer-'), label)
      else assert(use.name === row.name && use.quantity === expected, label)
      const end = advance(recipe, step.id, step.outcomes[0]!.id)
      assert(end.decision === 'success' && end.remaining === 0, label)
      if (row.family === 'extraction')
        assert(end.item?.recovered?.includes(q.goals[0]!.value!) && step.warnings.length, label)
      if (row.family === 'identify') assert(end.item?.identification === 'inspect', label)
      if (row.id === 'npc.reshape') assert(end.item?.reshaped?.startsWith('Uncut '), label)
      if (row.family === 'desecration') assert(end.item?.desecration === 'hidden', label)
      if (row.family === 'combine') assert(end.item?.baseId === q.baseId, label)
      out.push({
        actionId: row.id,
        classId,
        baseId: row.family === 'combine' ? row.resourceIds[0]! : q.baseId!,
        outputId: end.item?.baseId,
        patch: catalogVersion.patch,
        engine: true,
        planner: true,
        tutorial: true,
        verified: true,
        test: 'tests/crafting/services.test.ts',
      })
    }
  }
  return out
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const evidence = serviceEvidence()
  console.log(evidence.length, new Set(evidence.map((x) => x.actionId)).size)
  if (process.argv.includes('--write'))
    writeFileSync(
      new URL('./validated-services.json', import.meta.url),
      '[\n' + evidence.map((x) => JSON.stringify(x)).join(',\n') + '\n]\n',
    )
}
