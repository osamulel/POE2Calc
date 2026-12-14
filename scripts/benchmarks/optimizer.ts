import { strict as assert } from 'node:assert'
import { cpus, availableParallelism, totalmem } from 'node:os'
import { performance } from 'node:perf_hooks'
import { solve, type Graph } from '../../packages/optimization-engine/index.js'
import { weighted } from '../../packages/probability-engine/index.js'
import { simulate } from '../../packages/simulation-engine/index.js'

// Dados sintéticos, sem qualquer ligação com a economia ou os pesos do jogo.
const reference: Graph = {
  start: '0',
  states: {
    '0': {
      actions: [
        {
          id: 'A',
          cost: 6,
          outcomes: [
            { to: 'goal', p: 0.6 },
            { to: '0', p: 0.4 },
          ],
        },
        {
          id: 'B',
          cost: 4,
          outcomes: [
            { to: 'goal', p: 0.45 },
            { to: '0', p: 0.55 },
          ],
        },
      ],
    },
    goal: { goal: true, actions: [] },
  },
}

function layers(count: number): Graph {
  const states: Graph['states'] = { goal: { goal: true, actions: [] } }
  for (let i = 0; i < count; i++) {
    const next = i + 1 < count ? String(i + 1) : 'goal'
    states[String(i)] = {
      actions: [
        {
          id: 'op1',
          cost: 1,
          outcomes: [
            { to: next, p: 0.8 },
            { to: String(i), p: 0.2 },
          ],
        },
        { id: 'op2', cost: 3, outcomes: [{ to: next, p: 1 }] },
        { id: 'op3', cost: 5, outcomes: [{ to: next, p: 1 }] },
      ],
    }
  }
  return { start: '0', states }
}

function bench(name: string, n: number, task: () => number) {
  const count = task()
  const times = Array.from({ length: n }, () => {
    const start = performance.now()
    task()
    return performance.now() - start
  }).sort((a, b) => a - b)
  const q = (p: number) => Number(times[Math.ceil(p * n) - 1]!.toFixed(3))
  console.log(JSON.stringify({ name, n, count, p50ms: q(0.5), p95ms: q(0.95), maxMs: q(1) }))
}

const weights = Array.from({ length: 50_000 }, (_, value) => ({ value, weight: value + 1 }))
const chain = layers(119)
const large = layers(499)
const known = layers(499)
for (const state of Object.values(known.states)) state.actions = state.actions.slice(1)
console.log(
  JSON.stringify({
    data: 'synthetic',
    date: new Date().toISOString(),
    node: process.version,
    os: process.platform,
    arch: process.arch,
    cpu: cpus()[0]?.model,
    parallelism: availableParallelism(),
    systemGiB: Math.round(totalmem() / 2 ** 30),
    limitGiB: process.constrainedMemory() / 2 ** 30,
  }),
)
bench('weighted-50k', 20, () => weighted(weights).length)
for (const objective of ['cost', 'chance'] as const) {
  for (const [name, graph, budget, n] of [
    ['A-B', reference, 200, 30],
    ['deterministic-500', known, 1500, 12],
    ['chain-120', chain, 160, 8],
    ['chain-500', large, 600, 3],
  ] as const) {
    bench(name + '-' + objective, n, () => {
      const result = solve(graph, { objective, budget, maxStrategies: 1 })
      assert(result.strategies[0]?.optimal, result.warnings.join(' '))
      assert(result.strategies[0].probability > 0)
      return result.statesEvaluated
    })
  }
}
const policy = solve(reference, { objective: 'chance', budget: 12 }).strategies[0]!
bench('monte-carlo-50k', 8, () => simulate(reference, policy, { seed: 13, trials: 50_000 }).completed)

await import('./crafting.js')
