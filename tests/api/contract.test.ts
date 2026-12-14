import { expect, it } from 'vitest'
import { buildApp } from '../../apps/api/server.js'
import { localJobs } from '../../apps/worker/local.js'
import { dispatch } from '../../apps/api/dispatch.js'
import { type PlanResult } from '../../packages/contracts/index.js'
import { createMarketClient } from '../../packages/market/index.js'

it('integra o catálogo ativo, threads, SSE, simulação e conclusão de Ice Nova', async ({
  onTestFinished,
}) => {
  const app = await buildApp({
    service: dispatch,
    prices: createMarketClient({ enabled: false }),
    jobs: localJobs(undefined),
  })
  onTestFinished(() => app.close())
  function send(url: string, payload: object) {
    return app.inject({ method: 'POST', url: '/api/' + url, payload })
  }
  const item = (
    await send('items/parse', {
      text: 'Item Class: Skill Gems\nRarity: Gem\nIce Nova\n--------\nLevel: 1\nSockets: 2',
    })
  ).json().item
  expect(item).toMatchObject({ classId: 'Active Skill Gem', sockets: 2, gemLevel: 1 })
  expect((await send('items/validate', { item })).json().errors).toEqual([])
  const request = {
    classId: item.classId,
    baseId: item.baseId,
    item,
    goals: [{ id: 'sockets', mode: 'required', min: 3, max: 3 }],
    owned: { 'lesser-jewellers-orb': 1 },
    objective: 'cost',
    budget: 10,
  }
  const first = await send('planning/optimize', request)
  expect(first.statusCode).toBe(202)
  const id = first.json().id
  const events = await app.inject('/api/planning/jobs/' + id + '/progress')
  expect(events.body).toContain('"status":"completed"')
  const plan = (await app.inject('/api/planning/results/' + id)).json<PlanResult>()
  expect(plan.errors).toEqual([])
  const recipe = plan.recipes[0]!
  expect(recipe.steps).toHaveLength(1)
  const step = recipe.steps[0]!
  expect(step.actionId).toBe('lesser-jewellers-orb')
  const action = { request, actionId: step.actionId, seed: 45 }
  expect((await send('crafting/validate', action)).json().valid).toBe(true)
  const sim = (await send('crafting/simulate', action)).json()
  expect(sim).toMatchObject({ item: { sockets: 3 }, p: 1 })
  const response = await send('recipes/' + recipe.id + '/advance', {
    stepId: step.id,
    outcomeId: step.outcomes[0]!.id,
  })
  expect(response.json()).toMatchObject({ item: sim.item, decision: 'success', cost: 0, remaining: 10 })
}, 20000)
