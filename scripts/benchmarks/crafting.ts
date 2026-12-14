import { strict as assert } from 'node:assert'
import { performance } from 'node:perf_hooks'
import { setImmediate } from 'node:timers/promises'
import { localJobs } from '../../apps/worker/local.js'
import { closeThreads, run } from '../../apps/worker/thread.js'
import { service, type PlanResult } from '../../packages/contracts/index.js'
import type { ActionDetail } from '../../packages/crafting-engine/types.js'
import type { Goal, Item, PlanRequest } from '../../packages/domain/index.js'
import { catalogVersion, getCatalog } from '../../packages/game-data/index.js'

// Catálogo ativo e pesos estimados. Todas as cotações neste arquivo são artificiais.
const catalog = getCatalog()
console.log(
  JSON.stringify({
    data: 'catalog',
    prices: 'synthetic',
    date: new Date().toISOString(),
    patch: catalogVersion.patch,
    league: catalogVersion.league,
    build: catalogVersion.build,
    sourceHash: catalogVersion.sourceHash,
    weightsCollected: catalog.estimates?.collectedAt,
    bases: catalog.bases.length,
    modifiers: catalog.modifiers.length,
  }),
)

function base(name: string) {
  const b = catalog.bases.find((b) => b.name === name)
  assert(b, name)
  return { classId: b.classId, baseId: b.id }
}
function required(b: ReturnType<typeof base>, group: string, min: number): Goal {
  const mod = catalog.modifiers.find(
    (m) =>
      m.group === group &&
      m.source === 'natural' &&
      m.classIds.includes(b.classId) &&
      (!m.baseIds?.length || m.baseIds.includes(b.baseId)),
  )
  assert(mod, group)
  return { id: mod.id, min, mode: 'required' }
}

async function measure<T>(
  name: string,
  n: number,
  task: () => T | Promise<T>,
  inspect: (value: T) => Record<string, unknown>,
) {
  const detail = inspect(await task())
  const times: number[] = []
  for (let i = 0; i < n; i++) {
    const start = performance.now()
    const value = await task()
    times.push(performance.now() - start)
    assert.deepEqual(inspect(value), detail, name)
  }
  times.sort((a, b) => a - b)
  const q = (p: number) => Number(times[Math.ceil(n * p) - 1]!.toFixed(3))
  console.log(JSON.stringify({ name, n, p50ms: q(0.5), p95ms: q(0.95), maxMs: q(1), ...detail }))
}

const rattling = base('Rattling Sceptre')
const minion = required(rattling, 'IncreaseSocketedGemLevel', 3)
const spirit = required(rattling, 'LocalIncreasedSpiritPercent', 40)
const target: PlanRequest = {
  classId: rattling.classId,
  goals: [minion, spirit],
  budget: 200,
  objective: 'cost',
  owned: {},
  prices: {},
}
const prepared: Item = { ...rattling, ilvl: 55, rarity: 'magic', affixes: [{ id: minion.id, value: 3 }] }
const magic = (level: number) =>
  'magic-rattling-sceptre-globalminionspellskillgemlevelweaponprefix3-ilvl-' + level
function fixed(baseLevel: number): PlanRequest {
  return { ...target, ...rattling, baseLevel, prices: { [magic(baseLevel)]: 2, 'perfect-regal-orb': 1 } }
}
const recovery: PlanRequest = {
  ...fixed(55),
  recoverRegal: true,
  prices: {
    [magic(55)]: 3,
    'perfect-regal-orb': 1,
    'perfect-exalted-orb': 1,
    'omen-of-sinistral-exaltation': 1,
  },
}
const boots = base('Ornate Greaves')
const gem = base('Ice Nova')

await measure(
  'search-spirit',
  50,
  () =>
    service('modifiers', { ...rattling, q: 'spirit', limit: 100 }) as {
      items: { id: string }[]
      total: number
    },
  ({ items, total }) => {
    assert(items.some((m) => m.id === spirit.id))
    return { total }
  },
)
await measure(
  'validate-magic',
  50,
  () => service('validate', { item: prepared }) as { errors: string[] },
  ({ errors }) => {
    assert.deepEqual(errors, [])
    return { valid: true }
  },
)
const regal = {
  request: { ...target, ...rattling, item: prepared, budget: 1, prices: { 'regal-orb': 1 } },
  actionId: 'roll-regal-orb',
}
await measure(
  'roll-regal-55',
  20,
  () => service('validateAction', regal) as { valid: boolean; action?: ActionDetail },
  ({ valid, action }) => {
    assert(valid && action?.roll?.status === 'ESTIMATED')
    const { eligible, totalWeight, acceptedWeight } = action.roll
    assert(acceptedWeight > 0 && acceptedWeight < totalWeight)
    return { eligible, acceptedWeight, totalWeight, probability: acceptedWeight / totalWeight }
  },
)

function plan(name: string, request: PlanRequest, n = 20) {
  return measure(
    name,
    n,
    () => {
      const result = service('optimize', request) as PlanResult
      return { result, responseBytes: Buffer.byteLength(JSON.stringify(result)) }
    },
    ({ result, responseBytes }) => {
      const { errors, recipes, states, statesEvaluated, minimumLevel, recommendedLevel, audit } = result
      assert.deepEqual(errors, [])
      const first = recipes[0]
      assert(first?.steps.length, name)
      if (first.steps.some((s) => s.roll)) assert(first.firstAttempt, name)
      assert.equal(first.priced, Object.keys(request.prices).length > 0, name)
      if (request.baseLevel !== undefined) {
        assert.equal(recommendedLevel, request.baseLevel)
        assert(first.shopping.some((r) => r.id.endsWith('-ilvl-' + request.baseLevel)))
      }
      if (request.recoverRegal) assert(first.steps.some((s) => s.roll?.recovery))
      return {
        states,
        statesEvaluated,
        recipes: recipes.length,
        responseBytes,
        firstSteps: first.steps.length,
        limited: audit.some((a) => a.status === 'limit'),
        minimumLevel,
        recommendedLevel,
        levelComparison: first.steps[0].levels?.filter((p) => p.name === 'Perfect Regal Orb'),
        firstAttempt: first.firstAttempt ?? null,
        expectedCost: first.metrics?.expectedCost ?? null,
        probability: first.metrics?.probability ?? null,
      }
    },
  )
}

await plan('ice-nova', {
  ...gem,
  item: { ...gem, rarity: 'normal', gemLevel: 1, sockets: 2, affixes: [] },
  goals: [{ id: 'sockets', mode: 'required', min: 3, max: 3 }],
  budget: 1,
  objective: 'cost',
  owned: {},
  prices: { 'lesser-jewellers-orb': 1 },
})
await plan('sceptre-preview', target)
await plan('sceptre-levels', {
  ...target,
  ...rattling,
  prices: { [magic(55)]: 2, [magic(59)]: 2, 'perfect-regal-orb': 1 },
})
for (const baseLevel of [55, 59]) await plan('sceptre-' + baseLevel, fixed(baseLevel))
for (const objective of ['cost', 'chance'] as const) {
  await plan('recover-55-' + objective, { ...recovery, objective })
}
await plan('boots-count-6', {
  ...boots,
  goals: [{ id: 'affixCount', min: 6, mode: 'required' }],
  budget: 10,
  objective: 'cost',
  owned: {},
  prices: {
    'ornate-greaves': 1,
    'orb-of-alchemy': 1,
    'exalted-orb': 1,
    'omen-of-greater-exaltation': 0.5,
  },
})
const six: PlanRequest = {
  ...boots,
  baseLevel: 83,
  budget: 200,
  objective: 'cost',
  owned: {},
  goals: [
    required(boots, 'MovementVelocity', 30),
    required(boots, 'IncreasedLife', 100),
    required(boots, 'DefencesPercent', 50),
    required(boots, 'FireResistance', 26),
    required(boots, 'ColdResistance', 26),
    required(boots, 'LightningResistance', 26),
  ],
  prices: {
    'ornate-greaves-ilvl-83': 1,
    'orb-of-transmutation': 1,
    'regal-orb': 1,
    'orb-of-augmentation': 1,
    'exalted-orb': 1,
  },
}
await plan('boots-targets-6', six, 5)

// A criação da primeira thread inclui a leitura e a validação do catálogo.
try {
  for (const [name, request] of [
    ['worker-cold-boots', six],
    ['worker-warm-recovery', recovery],
  ] as const) {
    const start = performance.now()
    const elapsed = () => Number((performance.now() - start).toFixed(3))
    const progress: { percent: number; ms: number }[] = []
    const result = (await run(request, new AbortController().signal, (percent) => {
      progress.push({ percent, ms: elapsed() })
    })) as PlanResult
    const ms = elapsed()
    assert.deepEqual(result.errors, [])
    assert(result.recipes[0]?.priced)
    console.log(
      JSON.stringify({
        name,
        n: 1,
        ms,
        progress,
        states: result.states,
        statesEvaluated: result.statesEvaluated,
      }),
    )
  }
} finally {
  await closeThreads()
}

// Mede a reutilização pelo cache local, incluindo a chave e o JSON da resposta.
let computations = 0
const jobs = localJobs(undefined, async (input) => {
  computations++
  return service('optimize', input) as PlanResult
})
try {
  const warm = await jobs.submit(recovery, 'benchmark')
  await setImmediate()
  assert.equal((await jobs.status(warm.id))?.status, 'completed')
  await measure(
    'cache-recover-55',
    100,
    async () => {
      const hit = await jobs.submit(recovery, 'benchmark')
      assert(hit.cached && hit.id === warm.id)
      const value = await jobs.result(hit.id)
      assert(value?.recipes.length)
      return Buffer.byteLength(JSON.stringify(value))
    },
    (responseBytes) => ({ responseBytes, computations }),
  )
  assert.equal(computations, 1)
} finally {
  await jobs.close()
}
console.log(
  JSON.stringify({ processPeakMiB: Number((process.resourceUsage().maxRSS / 1024).toFixed(1)) }),
)
