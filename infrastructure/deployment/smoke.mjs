import assert from 'node:assert/strict'

// Verificação da implantação através da mesma origem usada pelo navegador.
// O item e o insumo já estão em posse do jogador, sem preço de teste no catálogo.
const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:3000')
async function request(path, payload) {
  const response = await fetch(new URL(path, origin), {
    ...(payload
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      : {}),
    signal: AbortSignal.timeout(30_000),
  })
  assert(response.ok, `${path} respondeu HTTP ${response.status}`)
  return response
}
async function json(path, payload) {
  return (await request('/api/' + path, payload)).json()
}
assert((await request('/')).headers.get('content-type')?.includes('text/html'))
assert.equal((await json('health')).ok, true)
const version = await json('game/version')
const coverage = await json('game/coverage')
assert.equal(coverage.patch, version.patch)
assert(coverage.classes > 0 && coverage.bases > 0)
const { item } = await json('items/parse', {
  text: 'Item Class: Skill Gems\nRarity: Gem\nIce Nova\n--------\nLevel: 1\nSockets: 2',
})
assert.equal(item.sockets, 2)
const plan = await json('planning/optimize', {
  classId: item.classId,
  baseId: item.baseId,
  item,
  goals: [{ id: 'sockets', mode: 'required', min: 3, max: 3 }],
  owned: { 'lesser-jewellers-orb': 1 },
  objective: 'cost',
  budget: 10,
})
const events = await request('/api/planning/jobs/' + plan.id + '/progress')
assert.match(events.headers.get('content-type') ?? '', /text\/event-stream/)
assert.match(await events.text(), /"status":"completed"/)
const result = await json('planning/results/' + plan.id)
assert.deepEqual(result.errors, [])
const recipe = await json('recipes/' + result.recipes[0].id)
const step = recipe.steps[0]
assert.equal(step.actionId, 'lesser-jewellers-orb')
const observation = await json('recipes/' + recipe.id + '/advance', {
  stepId: step.id,
  outcomeId: step.outcomes[0].id,
})
assert.equal(observation.decision, 'success')
assert.equal(observation.item.sockets, 3)
assert.equal(observation.cost, 0)
console.log('Fluxo concluído em', version.patch, version.league)
