import { strict as assert } from 'node:assert'
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { optimize } from '../../packages/contracts/index.js'
import { getCatalog, catalogVersion } from '../../packages/game-data/index.js'
import { resourceId, type Affix, type Item, type PlanRequest } from '../../packages/domain/index.js'
import { advance } from '../../packages/recipe-generator/index.js'
import { satisfies, validateItem } from '../../packages/crafting-engine/index.js'

interface Origin {
  id: string
  name: string
  family: string
  classIds: string[]
  availability: string
}
const origins: Origin[] = JSON.parse(
  readFileSync(new URL('../../data/reference/actions.json', import.meta.url), 'utf8'),
)
const catalog = getCatalog()
const supported = new Set([
  "Armourer's Scrap",
  "Blacksmith's Whetstone",
  "Arcanist's Etcher",
  "Glassblower's Bauble",
  "Gemcutter's Prism",
  'Orb of Transmutation',
  'Regal Orb',
  'Orb of Alchemy',
  'Orb of Annulment',
  'Omen of Dextral Annulment',
  'Omen of Sinistral Annulment',
])
const families = ['augments', 'affixes', 'quality', 'omens']
export const vocabulary = families
const file = new URL('./qa-cases.json', import.meta.url)
export const evidence = () =>
  JSON.parse(readFileSync(file, 'utf8')) as {
    actionId: string
    classId: string
    baseId: string
    patch: string
  }[]

function scenario(origin: Origin, classId: string) {
  const base = catalog.bases.find((b) => b.classId === classId)
  if (!base) return
  const gem = classId.endsWith('Skill Gem')
  const item: Item = {
    baseId: base.id,
    classId,
    rarity: 'normal',
    affixes: [],
    ...(gem ? { gemLevel: 20 } : { ilvl: 82 }),
  }
  const action = resourceId(origin.name)
  const request: PlanRequest = {
    item,
    classId,
    baseId: base.id,
    objective: 'cost',
    budget: 50,
    goals: [],
    prices: { [action]: 1 },
    owned: {},
  }
  const affix = (side: 'prefix' | 'suffix'): Affix | undefined => {
    const pool = catalog.modifiers.filter(
      (m) =>
        m.classIds.includes(classId) &&
        (!m.baseIds || m.baseIds.includes(base.id)) &&
        m.source === 'natural',
    )
    const mod = pool.find((m) => m.side === side && m.tiers.some((t) => t.level <= 82))
    const tier = mod?.tiers.find((t) => t.level <= 82)
    if (mod && tier) return { id: mod.id, tierId: tier.id, tier: tier.tier ?? undefined }
  }
  switch (origin.family) {
    case 'augments':
      item.sockets = 1
      item.socketed = []
      request.goals = [{ id: 'socketed', value: origin.name, mode: 'required' }]
      break
    case 'quality':
      // Vale apenas como observação fornecida pelo jogador neste cenário.
      item.quality = 0
      if (!gem) request.qualityPerUse = 1
      request.goals = [{ id: 'quality', min: 5, mode: 'required' }]
      break
    case 'omens':
    case 'affixes': {
      const prefix = affix('prefix')
      const suffix = affix('suffix')
      if (action === 'orb-of-transmutation' || action === 'orb-of-alchemy') {
        request.goals = [
          {
            id: 'rarity',
            value: action === 'orb-of-transmutation' ? 'magic' : 'rare',
            mode: 'required',
          },
        ]
        break
      }
      if (!prefix && !suffix) return
      item.rarity = 'magic'
      item.affixes = [(prefix ?? suffix)!]
      if (action === 'regal-orb') {
        request.goals = [{ id: 'rarity', value: 'rare', mode: 'required' }]
      } else {
        if (origin.family === 'omens') {
          if (!prefix || !suffix) return
          item.affixes = [prefix, suffix]
          request.prices['orb-of-annulment'] = 1
        }
        const forbidden = action === 'omen-of-dextral-annulment' ? suffix! : item.affixes[0]!
        request.goals = [{ id: forbidden.id, mode: 'forbidden' }]
        const keep = item.affixes.find((a) => a.id !== forbidden.id)
        if (keep) request.goals.push({ id: keep.id, mode: 'required' })
      }
      break
    }
    default:
      return
  }
  return request
}

export function verifyGroup(family: string) {
  const rows = []
  const unresolved: string[] = []
  for (const origin of origins) {
    if (origin.availability !== 'available' || origin.family !== family) continue
    if (family !== 'augments' && !supported.has(origin.name)) continue
    if (family === 'augments' && !origin.id.startsWith('use.SoulCores/')) continue
    for (const classId of origin.classIds) {
      const label = origin.name + ' — ' + classId
      const request = scenario(origin, classId)
      if (!request || validateItem(request.item!, catalog).length) {
        unresolved.push(label)
        continue
      }
      const response = optimize(request)
      const recipe = response.recipes[0]
      if (!recipe?.priced) {
        unresolved.push(label)
        continue
      }
      const step = recipe.steps[0]!
      assert.equal(recipe.steps.length, 1, label)
      assert.equal(step.outcomes.length, 1, label)
      assert.equal(step.outcomes[0]!.p, 1, label)
      assert.ok(
        step.instructions.some((text) => text.includes(origin.name)),
        label,
      )
      assert.ok(step.source, label)
      const row = recipe.shopping.find((r) => r.name === origin.name)
      assert.ok(row, label)
      assert.equal(row.quantity, family === 'quality' && !classId.endsWith('Skill Gem') ? 5 : 1, label)
      assert.equal(row.additional, row.quantity, label)
      const end = advance(recipe, step.id, step.outcomes[0]!.id)
      assert.equal(end.decision, 'success', label)
      assert.equal(end.nextStepId, null, label)
      assert.equal(
        end.cost,
        recipe.shopping.reduce((sum, r) => sum + r.quantity, 0),
        label,
      )
      assert.equal(end.cost, recipe.metrics?.expectedCost, label)
      assert.equal(recipe.metrics?.probability, 1, label)
      assert.ok(end.item && satisfies(end.item, request, catalog), label)
      if (family === 'augments') assert.deepEqual(end.item.socketed, [origin.name], label)
      if (family === 'quality') assert.equal(end.item.quality, 5, label)
      if (family === 'omens') {
        assert.equal(end.item.affixes.length, 1, label)
        assert.equal(recipe.shopping.length, 2, label)
        assert.equal(end.item.affixes[0]?.id, request.goals[1]?.id, label)
      }
      rows.push({
        actionId: origin.id,
        classId,
        baseId: request.baseId!,
        patch: catalogVersion.patch,
        engine: true,
        planner: true,
        tutorial: true,
        verified: true,
        test: 'tests/integration/qa-matrix.test.ts',
      })
    }
  }
  return { rows, unresolved }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const records = vocabulary.flatMap((family) => {
    const { rows, unresolved } = verifyGroup(family)
    console.log(
      family,
      'pares verificados',
      rows.length,
      'variantes',
      new Set(rows.map((r) => r.actionId)).size,
      'pendências',
      unresolved.length,
      unresolved.slice(0, 20),
    )
    return rows
  })
  if (process.argv.includes('--write'))
    writeFileSync(file, '[\n' + records.map((row) => JSON.stringify(row)).join(',\n') + '\n]\n')
}
