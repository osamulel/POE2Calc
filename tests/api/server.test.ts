import { randomUUID } from 'node:crypto'
import { setImmediate as tick } from 'node:timers/promises'
import { describe, expect, it, vi } from 'vitest'
import { buildApp } from '../../apps/api/server.js'
import { localJobs } from '../../apps/worker/local.js'
import { Cancelled, InvalidInput, limits, requestKey, type Planner } from '../../apps/worker/model.js'
import { baseSearch, baseSearchSchema, createMarketClient } from '../../packages/market/index.js'

// Transporte isolado. Todos os identificadores de itens deste arquivo são sintéticos.
const request = {
  classId: 'test-class',
  goals: [{ id: 'test-goal', mode: 'required' }],
  budget: 8,
  objective: 'chance',
}
const planUrl = '/api/planning/optimize'
const id = randomUUID()
const output = { recipes: [{ id, steps: [{ id: '1' }] }] }
const fixture: Planner = async () => output
const waiting: Planner = async (_input, signal) =>
  new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Cancelled()))
  })
async function api(compute = fixture) {
  const jobs = localJobs(undefined, compute, { ...limits, capacity: 2, concurrency: 1 })
  const service = (op: string, input: unknown) => {
    if (op === 'classes') return { items: [request.classId], offset: 0, limit: 1, total: 1 }
    if (op === 'parse') throw new Error('Item inválido')
    if (op === 'baseSearch') return baseSearch(baseSearchSchema.parse(input))
    return { op, input }
  }
  return buildApp({ service, prices: createMarketClient({ enabled: false }), jobs })
}

describe('API Fastify e fila local', () => {
  it('publica contratos, paginação, saúde, mercado sem rede e filtros', async ({ onTestFinished }) => {
    const app = await api()
    onTestFinished(() => app.close())
    expect((await app.inject('/readyz')).statusCode).toBe(200)
    expect(
      (await app.inject('/api/openapi.json')).json().paths[planUrl].post.responses[202],
    ).toBeTruthy()
    expect((await app.inject('/api/items/classes?limit=1')).json().items).toEqual([request.classId])
    expect((await app.inject('/api/items/bases?limit=1001')).statusCode).toBe(400)
    expect((await app.inject('/api/market/prices')).json().warnings.length).toBeGreaterThan(0)
    const search = await app.inject({
      url: '/api/market/base-search',
      method: 'POST',
      payload: { ilvl: 25, freePrefixes: 2 },
    })
    expect(search.json().filters.join(' ')).toContain('25')
    expect((await app.inject('/metrics')).body).toContain('poe2_requests_total')
  })
  it('preserva validação do domínio, rejeita valores ausentes e chaves reservadas', async ({
    onTestFinished,
  }) => {
    const app = await api()
    onTestFinished(() => app.close())
    for (const changes of [
      { budget: null },
      { budget: -1 },
      { prices: { constructor: 4 } },
      { objective: 'other' },
      { goals: [] },
      { junk: true },
    ]) {
      const res = await app.inject({ url: planUrl, method: 'POST', payload: { ...request, ...changes } })
      expect(res.statusCode).toBe(400)
      expect(res.json().error).toBeTruthy()
    }
    const result = await app.inject({ url: '/api/items/parse', method: 'POST', payload: { text: 'x' } })
    expect(result.json()).toEqual({ error: 'Item inválido' })
    expect((await app.inject('/api/planning/jobs/' + randomUUID())).statusCode).toBe(404)
    expect((await app.inject('/api/planning/jobs/x')).statusCode).toBe(400)
  })
  it('submete, deduplica por navegador, transmite SSE e avança com receita armazenada', async ({
    onTestFinished,
  }) => {
    const app = await api()
    onTestFinished(() => app.close())
    const first = await app.inject({ url: planUrl, method: 'POST', payload: request })
    expect(first.statusCode).toBe(202)
    expect(first.headers['cache-control']).toContain('no-store')
    const job = first.json().id
    const stream = await app.inject('/api/planning/jobs/' + job + '/progress')
    expect(stream.headers['content-type']).toContain('text/event-stream')
    expect(stream.body).toContain('"status":"completed"')
    const cookie = 'poe_session=' + first.cookies[0]!.value
    const second = await app.inject({
      url: '/api/planning/recalculate',
      method: 'POST',
      payload: request,
      headers: { cookie },
    })
    expect(second.json()).toMatchObject({ cached: true, id: job })
    expect((await app.inject({ url: planUrl, method: 'POST', payload: request })).json().id).not.toBe(
      job,
    )
    expect((await app.inject('/api/planning/results/' + job)).json()).toEqual(output)
    const path = '/api/recipes/' + id
    expect((await app.inject(path)).json()).toEqual(output.recipes[0])
    const res = await app.inject({
      url: path + '/advance',
      method: 'POST',
      payload: { recipe: { id: 'x' }, stepId: '1', outcomeId: '2' },
    })
    expect(res.json().input.recipe.id).toBe(id)
  })
  it('sinaliza capacidade e cancela um job em fila e outro em execução', async ({ onTestFinished }) => {
    const app = await api(waiting)
    onTestFinished(() => app.close())
    const send = () => app.inject({ url: planUrl, method: 'POST', payload: request })
    const first = (await send()).json(),
      second = (await send()).json()
    expect(first.status).toBe('running')
    expect(second.status).toBe('queued')
    expect((await send()).statusCode).toBe(503)
    for (const entry of [second, first]) {
      const url = '/api/planning/results/' + entry.id
      expect((await app.inject(url)).statusCode).toBe(409)
      expect(
        (await app.inject({ method: 'DELETE', url: '/api/planning/jobs/' + entry.id })).json().status,
      ).toBe('cancelled')
      expect((await app.inject(url)).statusCode).toBe(410)
    }
  })
  it('falha de cálculo não vira sucesso nem cache válido', async ({ onTestFinished }) => {
    const app = await api(async () => {
      throw new InvalidInput('Sem caminho')
    })
    onTestFinished(() => app.close())
    const first = await app.inject({ url: planUrl, method: 'POST', payload: request })
    const result = await app.inject('/api/planning/results/' + first.json().id)
    expect(result.statusCode).toBe(422)
    expect(result.json().error).toBe('Sem caminho')
  })
  it('expira entradas, ordena chaves e discrimina preço, objetivo, orçamento e sessão', async () => {
    const base = requestKey(request, 'scope')
    expect(requestKey(Object.fromEntries(Object.entries(request).reverse()), 'scope')).toBe(base)
    expect(requestKey(request, 'other')).not.toBe(base)
    for (const changes of [{ prices: { test: 4 } }, { objective: 'cost' }, { budget: 6 }]) {
      expect(requestKey({ ...request, ...changes }, 'scope')).not.toBe(base)
    }
    vi.useFakeTimers({ toFake: ['Date'] })
    const jobs = localJobs(undefined, fixture, { ...limits, ttl: 10 })
    const { id } = await jobs.submit(request, 'scope')
    await tick()
    expect((await jobs.status(id))?.status).toBe('completed')
    vi.setSystemTime(Date.now() + 11_000)
    expect(await jobs.status(id)).toBeUndefined()
    vi.useRealTimers()
    await jobs.close()
  })
})
