/**
 * Provas reproduzíveis por par. Use "pnpm exec tsx tests/crafting/coverage.ts --write"
 * após revisão do patch. Valores em ex são preços sintéticos apenas para o teste.
 */
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import rows from '../../data/reference/actions.json' with { type: 'json' }
import { buildGraph, satisfies, resourceId } from '../../packages/crafting-engine/index.js'
import { compatible, hasSkill } from '../../packages/crafting-engine/capabilities.js'
import { getCatalog, catalogVersion } from '../../packages/game-data/index.js'
import { solve } from '../../packages/optimization-engine/index.js'
import { advance, recipeFrom } from '../../packages/recipe-generator/index.js'
import type { Base, Goal, Item, PlanRequest } from '../../packages/domain/index.js'

const catalog = getCatalog()
type Action = {
  id: string
  name: string
  family: string
  classIds: string[]
  availability: string
  minimumModifierLevel?: number | null
}
const groupToFlux: Record<string, string> = {
  'Void Flux': 'ChaosResistance',
  'Blazing Flux': 'FireResistance',
  'Chilling Flux': 'ColdResistance',
  'Crackling Flux': 'LightningResistance',
}
function scenario(row: Action, classId: string): PlanRequest | undefined {
  const { name, family } = row
  let base = catalog.bases.find((b) => b.classId === classId)
  if (!base) return
  const gem = classId.endsWith('Skill Gem')
  function make(b: Base): Item {
    return {
      classId,
      baseId: b.id,
      rarity: 'normal',
      affixes: [],
      ...(gem ? { quality: 0, sockets: 2, gemLevel: 20 } : { ilvl: 82 }),
    }
  }
  let item: Item | undefined = make(base)
  let goal: Goal
  const prices: Record<string, number> = { [resourceId(name)]: 1 }
  switch (family) {
    case 'affixes':
    case 'omens':
    case 'fracture':
    case 'desecration': {
      const basic = name.replace(/^(Greater|Perfect) /, '')
      const upgrade = basic !== name && ['Orb of Transmutation', 'Regal Orb'].includes(basic)
      if (
        !upgrade &&
        !['Orb of Augmentation', 'Exalted Orb', 'Omen of Greater Exaltation', 'Fracturing Orb'].includes(
          basic,
        ) &&
        !name.startsWith('Preserved ')
      )
        return
      const mods = catalog.modifiers.filter(
        (m) => m.source === 'natural' && compatible(m, base!) && m.tiers.some((t) => t.level <= 82),
      )
      if (
        row.minimumModifierLevel &&
        !mods.some((m) => m.tiers.some((t) => t.level >= row.minimumModifierLevel! && t.level <= 82))
      )
        return
      const slots = family === 'fracture' ? 2 : 1
      const lines = ['prefix', 'suffix']
        .flatMap((side) =>
          [...new Map(mods.filter((m) => m.side === side).map((m) => [m.group, m])).values()].slice(
            0,
            slots,
          ),
        )
        .map((m) => ({ id: m.id, tierId: m.tiers.find((t) => t.level <= 82)!.id }))
      const augment = basic === 'Orb of Augmentation' || basic === 'Regal Orb'
      if (lines.length !== slots * 2) return
      item = {
        ...item,
        rarity: augment ? 'magic' : 'rare',
        affixes: augment ? lines.slice(0, 1) : lines,
        desecration: 'none',
      }
      if (upgrade) {
        if (basic === 'Orb of Transmutation') item = make(base)
        goal = { id: 'rarity', mode: 'required', value: basic === 'Regal Orb' ? 'rare' : 'magic' }
      } else if (family === 'fracture') goal = { id: 'fractured', mode: 'required', value: 'true' }
      else if (family === 'desecration') goal = { id: 'desecration', mode: 'required', value: 'hidden' }
      else {
        if (family === 'omens') {
          prices['exalted-orb'] = 1
          prices[resourceId(name)] = 0.5
        }
        goal = {
          id: 'affixCount',
          mode: 'required',
          min: item.affixes.length + (family === 'omens' ? 2 : 1),
        }
      }
      break
    }
    case 'essences': {
      const essence = catalog.essences?.find((e) => e.name === name)
      const tierId = essence?.mods[classId]
      const source = catalog.bases.find((b) => b.id === essence?.id)
      if (!tierId || !String(source?.properties?.description).startsWith('Upgrades a ')) return
      const mod = catalog.modifiers.find(
        (m) => m.classIds.includes(classId) && m.tiers.some((t) => t.id === tierId),
      )
      if (!mod) return
      base = catalog.bases.find((b) => b.classId === classId && compatible(mod, b))
      if (!base) return
      const donor = catalog.modifiers.find(
        (m) =>
          m.side !== mod.side &&
          m.side !== 'other' &&
          m.source === 'natural' &&
          compatible(m, base!) &&
          m.tiers.some((t) => t.level <= 82),
      )
      if (!donor) return
      item = {
        ...make(base),
        rarity: 'magic',
        affixes: [{ id: donor.id, tierId: donor.tiers.find((t) => t.level <= 82)!.id }],
      }
      goal = { id: mod.id, mode: 'required' }
      break
    }
    case 'conversion': {
      const group = groupToFlux[name]
      if (!group) return
      const source = group === 'FireResistance' ? 'ColdResistance' : 'FireResistance'
      const from = catalog.modifiers.find(
        (m) => m.group === source && compatible(m, base!) && m.source === 'natural',
      )
      const to = catalog.modifiers.find(
        (m) => m.group === group && compatible(m, base!) && m.source === 'natural',
      )
      const tierId = from?.tiers.find((t) => t.min === 26 && t.max === 30)?.id
      if (!from || !to || !tierId) return
      item = { ...item, rarity: 'magic', affixes: [{ id: from.id, tierId }] }
      goal = { id: to.id, mode: 'required' }
      break
    }
    case 'copy':
      goal = { id: 'mirrored', value: 'true', mode: 'required' }
      break
    case 'corruption': {
      if (classId === 'Map') return // A corrupção pode mudar a identidade da Waystone.
      if (name === 'Vaal Orb') goal = { id: 'corrupted', value: 'true', mode: 'required' }
      else if (name === "Architect's Orb" || name === 'Crystallised Corruption') {
        item.corrupted = true
        prices['corrupted-' + resourceId(base.name)] = 1
        goal = { id: 'twiceCorrupted', value: 'true', mode: 'required' }
      } else return
      break
    }
    case 'sagas':
      if (!name.endsWith("'s Saga") || name.startsWith('Aldur')) return
      goal = { id: 'encounter', value: name.replace("'s Saga", ''), mode: 'required' }
      break
    case 'gems': {
      if (name === 'Perfect Flux') {
        base = catalog.bases.find((b) => b.classId === classId && hasSkill(b))
        if (!base) return
        item = { ...make(base), grantedSkillLevel: 19 }
        goal = { id: 'grantedSkillLevel', mode: 'required', min: 20 }
      } else {
        const parts = /^Uncut (Skill|Spirit|Support) Gem \(Level (\d+)\)$/.exec(name)
        if (!parts) return
        const level = Number(parts[2])
        base = catalog.bases.find((b) => {
          if (b.classId !== classId) return false
          const min = Number(b.properties?.crafting_level)
          const tags = b.properties?.tags
          const spirit =
            b.properties?.gem_type === 'spirit' || (Array.isArray(tags) && tags.includes('persistent'))
          return (
            min > 0 &&
            (parts[1] === 'Support' ? min === level : min <= level && spirit === (parts[1] === 'Spirit'))
          )
        })
        if (!base) return
        item = undefined
        goal =
          parts[1] === 'Support'
            ? { id: 'identity', value: base.name, mode: 'required' }
            : { id: 'gemLevel', mode: 'required', min: level, max: level }
      }
      break
    }
    case 'combine': {
      if (name === 'Origin Core') {
        base = catalog.bases.find((b) => b.name === name)
        prices['origin-spark'] = prices['origin-cradle'] = 1
      } else {
        const source = catalog.bases.find((b) => b.name === name)
        base = catalog.bases.find(
          (b) => b.id === source?.properties?.full_stack_turns_into && b.classId === classId,
        )
      }
      if (!base) return
      item = undefined
      goal = { id: 'identity', value: base.name, mode: 'required' }
      break
    }
    default:
      return
  }
  return {
    baseId: base.id,
    classId,
    goals: [goal],
    prices,
    item,
    objective: 'cost',
    budget: 30,
    owned: {},
  }
}

const families = [
  'affixes',
  'omens',
  'fracture',
  'desecration',
  'essences',
  'copy',
  'conversion',
  'gems',
  'sagas',
  'combine',
  'corruption',
]
export function exercise() {
  const records = []
  for (const row of rows) {
    if (row.availability !== 'available' || !families.includes(row.family)) continue
    for (const classId of row.classIds) {
      const request = scenario(row, classId)
      if (!request) continue
      const label = row.name + ' · ' + classId
      const result = buildGraph(request, catalog)
      assert.deepEqual(result.errors, [], label)
      const strategy = solve(result.graph, request).strategies[0]
      assert(strategy, 'Sem estratégia para ' + label)
      const recipe = recipeFrom(result, strategy, request, catalogVersion.patch, true)
      assert(recipe.steps.length > 0, label)
      const step = recipe.steps[0]!
      assert(step.instructions.length > 0 && step.source, label)
      if (row.name === 'Origin Core') {
        assert.deepEqual(
          step.resources.map((i) => i.name),
          ['Origin Cradle', 'Origin Spark'],
        )
      } else
        assert(
          step.resources.some((i) => i.name === row.name),
          label,
        )
      assert(
        recipe.shopping.every((i) => i.expected > 0 && i.price !== null),
        label,
      )
      const branch = step.outcomes.find((o) => o.complete)
      assert(branch, label)
      const end = advance(recipe, step.id, branch.id)
      assert(end.item && satisfies(end.item, request, catalog), label)
      assert.equal(end.decision, 'success', label)
      const estimated = request.goals[0]!.id === 'twiceCorrupted'
      if (estimated) {
        assert(step.name.includes('ESTIMATIVA') && step.warnings.length > 0, label)
        const failure = step.outcomes.find((o) => o.after === null)
        assert(failure && failure.p === 0.5, label)
        const restart = advance(recipe, step.id, failure.id)
        assert(restart.nextStepId && restart.item === null, label)
        assert.equal(strategy.expectedCost, 3, label)
      } else {
        assert.equal(strategy.probability, 1, label)
        assert.equal(
          end.cost,
          recipe.shopping.reduce((sum, r) => sum + r.quantity * r.price!, 0),
          label,
        )
      }
      records.push({
        actionId: row.id,
        classId,
        baseId: request.baseId!,
        patch: catalogVersion.patch,
        engine: true,
        planner: true,
        tutorial: true,
        verified: !estimated,
        test: 'tests/crafting/coverage.test.ts',
      })
    }
  }
  return records
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const records = exercise()
  console.log(
    records.length,
    'pares',
    new Set(records.map((r) => r.actionId)).size,
    'ações',
    records.filter((r) => !r.verified).length,
    'estimativas',
  )
  if (process.argv.includes('--write')) {
    writeFileSync(
      new URL('./validated-engine.json', import.meta.url),
      '[\n' + records.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n',
    )
  }
}
