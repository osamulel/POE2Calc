import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'
import Fastify, { LogController, type FastifyRequest, type FastifyReply } from 'fastify'
import swagger from '@fastify/swagger'
import rateLimit from '@fastify/rate-limit'
import { z } from 'zod'
import { planSchema, itemSchema, actionSchema } from '../../packages/contracts/schema.js'
import { gemArt } from '../../packages/game-data/gem-art.js'
import { getBaseQuote } from '../../packages/market/listings.js'
import type { purchaseCandidates } from '../../packages/crafting-engine/graph.js'
import { wellEstimateSchema, wellSchema } from '../../packages/contracts/well.js'
import { baseSearchSchema } from '../../packages/market/search.js'
import type { Archive } from '../../packages/database/index.js'
import { closeThreads } from '../worker/thread.js'
import { Full, InvalidInput, type Jobs, type JobStatus } from '../worker/model.js'
import { body, documented, idParams, job, pageQuery, pageResponse, text } from './schemas.js'

export interface Options {
  service: (operation: string, input: unknown) => unknown
  prices: () => Promise<unknown>
  jobs: Jobs
  baseQuote?: typeof getBaseQuote
  db?: Archive
  logger?: boolean
}

class RequestError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

function message(error: unknown) {
  if (error instanceof z.ZodError) {
    return error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join(' • ')
  }
  if (error instanceof InvalidInput || (error instanceof Error && error.constructor === Error))
    return error.message.slice(0, 1000)
  throw error
}

function scope(request: FastifyRequest, reply: FastifyReply) {
  const cookie = request.headers.cookie?.match(/(?:^|;\s*)poe_session=([\da-f-]{36})(?:;|$)/)
  if (cookie) return cookie[1]!
  const id = randomUUID()
  reply.header('Set-Cookie', `poe_session=${id}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=86400`)
  return id
}

const routeId = (req: FastifyRequest) => (req.params as { id: string }).id
const missing = () => new RequestError(404, 'Resultado indisponível ou expirado. Recalcule o plano.')
const isOver = (view: JobStatus) => ['completed', 'failed', 'cancelled'].includes(view.status)

export async function buildApp({ service, prices, jobs, db, baseQuote, logger = false }: Options) {
  const feed =
    baseQuote ??
    (process.env.BASE_LISTINGS_URL && process.env.MARKET_DISABLED !== '1' ? getBaseQuote : undefined)
  const app = Fastify({
    logger,
    logController: new LogController({ disableRequestLogging: true }),
    bodyLimit: 262144,
    requestTimeout: 15_000,
    schemaErrorFormatter([issue]) {
      if (!issue) return new Error('Confira os dados da solicitação.')
      const field = String(
        issue.params.missingProperty ??
          issue.params.additionalProperty ??
          issue.instancePath.slice(1).replaceAll('/', '.'),
      ).slice(0, 128)
      if (issue.keyword === 'required') return new Error(`O campo “${field}” é obrigatório.`)
      if (issue.keyword === 'additionalProperties') return new Error(`O campo “${field}” não é aceito.`)
      const bound = issue.params.limit
      const hint = typeof bound === 'number' ? ` Limite ${bound}.` : ''
      return new Error(
        (field ? `Confira o valor de “${field}”.` : 'Confira os dados da solicitação.') + hint,
      )
    },
    ajv: { customOptions: { removeAdditional: false, allowUnionTypes: true, coerceTypes: false } },
  })
  const stats = { requests: 0, errors: 0, plans: 0, hits: 0, cancelled: 0 }
  const sweeper =
    db &&
    setInterval(() => {
      void db.sweep().catch(() => app.log.error('Falha ao limpar resultados expirados.'))
    }, 60_000)
  sweeper?.unref()
  app.addHook('onClose', async () => {
    clearInterval(sweeper)
    await jobs.close()
    await closeThreads()
    await db?.close()
  })
  app.addHook('onRequest', async (request, reply) => {
    if (request.method !== 'GET' || /^\/api\/(planning|recipes)\//.test(request.url)) {
      reply.header('Cache-Control', 'private, no-store')
    }
  })
  app.addHook('onResponse', async (request, reply) => {
    stats.requests++
    if (reply.statusCode >= 500) stats.errors++
    app.log.info({
      id: request.id,
      method: request.method,
      route: request.routeOptions.url,
      status: reply.statusCode,
      ms: reply.elapsedTime,
    })
  })
  await app.register(rateLimit, { max: 360, timeWindow: 60_000 })
  await app.register(swagger, {
    transform: ({ schema, url }) => ({
      url,
      schema: { ...schema, response: documented(url, schema.response) },
    }),
    openapi: {
      info: {
        title: 'POE2Calc',
        version: '1.0.0',
        description: 'Planejamento em Exalted Orbs no catálogo ativo.',
      },
    },
  })
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'Rota desconhecida.' }))
  app.setErrorHandler((err, req, reply) => {
    const error = err as Error & { statusCode?: number }
    if (error instanceof RequestError) return reply.code(error.status).send({ error: error.message })
    if (error instanceof Full)
      return reply
        .header('Retry-After', 5)
        .code(503)
        .send({ error: 'Fila cheia. Tente novamente em instantes.' })
    if (error instanceof z.ZodError) return reply.code(400).send({ error: message(error) })
    if (error.statusCode && error.statusCode >= 400 && error.statusCode < 500) {
      const messages: Record<number, string> = {
        413: 'A solicitação ultrapassa o limite de 256 KiB.',
        415: 'Envie os dados no formato JSON.',
        429: 'Muitas solicitações. Aguarde e tente novamente.',
      }
      return reply.code(error.statusCode).send({ error: messages[error.statusCode] ?? error.message })
    }
    req.log.error({ id: req.id, type: error.name, route: req.routeOptions.url }, 'Falha interna')
    return reply.code(500).send({ error: 'Falha interna ao processar a solicitação.' })
  })

  app.get('/healthz', { schema: { hide: true } }, async () => ({ ok: true }))
  async function ready() {
    try {
      await Promise.all([jobs.ping(), db?.ping()])
      return { ok: true }
    } catch {
      throw new RequestError(503, 'Dependência indisponível.')
    }
  }
  app.get('/readyz', { schema: { hide: true } }, ready)
  app.get('/api/health', { schema: { summary: 'Prontidão dos serviços' } }, ready)
  app.get('/metrics', { schema: { hide: true } }, async (_req, reply) => {
    const counters = Object.entries(stats).map(([k, v]) => `poe2_${k}_total ${v}`)
    return reply
      .type('text/plain')
      .send([...counters, `poe2_heap_bytes ${process.memoryUsage().heapUsed}`, ''].join('\n'))
  })
  app.get('/api/openapi.json', { schema: { hide: true } }, async () => app.swagger())

  const invoke = async (op: string, input: unknown) => {
    try {
      return await service(op, input)
    } catch (error) {
      throw new RequestError(400, message(error))
    }
  }
  for (const [path, operation, summary, paged] of [
    ['game/version', 'version', 'Versão ativa e liga', false],
    ['game/coverage', 'coverage', 'Abrangência do catálogo', false],
    ['items/classes', 'classes', 'Classes de itens', true],
    ['items/bases', 'bases', 'Bases por classe', true],
    ['items/modifiers', 'modifiers', 'Modificadores por classe e base', true],
    ['crafting/actions', 'actions', 'Ações ou propriedades aplicáveis à base', true],
  ] as const) {
    const schema = paged
      ? { summary, querystring: pageQuery, response: { 200: pageResponse } }
      : { summary }
    app.get('/api/' + path, { schema }, (req) => invoke(operation, req.query))
  }

  const schemaOf = (schema: z.ZodType) =>
    z.toJSONSchema(schema, { target: 'draft-7', io: 'input', unrepresentable: 'any' })
  const plan = schemaOf(planSchema)
  const action = schemaOf(actionSchema)
  for (const [path, operation, summary, payload] of [
    [
      'items/parse',
      'parse',
      'Ler texto copiado',
      body({ text: { type: 'string', minLength: 1, maxLength: 65536 } }, 'text'),
    ],
    ['items/validate', 'validate', 'Verificar o item', body({ item: schemaOf(itemSchema) }, 'item')],
    [
      'crafting/well',
      'well',
      'Verificar opções e confirmar uma escolha no Well of Souls',
      schemaOf(wellSchema),
    ],
    [
      'crafting/well/estimate',
      'wellEstimate',
      'Medir primeiras ofertas comparáveis do Well',
      schemaOf(wellEstimateSchema),
    ],
    ['crafting/validate', 'validateAction', 'Verificar a ação', action],
    ['crafting/simulate', 'simulate', 'Simular uma ação', action],
    ['market/base-search', 'baseSearch', 'Preparar busca no Trade', schemaOf(baseSearchSchema)],
  ] as const) {
    app.post('/api/' + path, { schema: { summary, body: payload } }, (req) =>
      invoke(operation, req.body),
    )
  }

  const gemInput = z.strictObject({ id: z.string().min(1).max(250) })
  app.post(
    '/api/items/gem-art',
    {
      schema: { summary: 'Conferir a imagem da gema selecionada', body: schemaOf(gemInput) },
      config: { rateLimit: { max: 20, timeWindow: 60_000 } },
    },
    async (req) => {
      const { id } = gemInput.parse(req.body)
      return process.env.NEXT_PUBLIC_ITEM_ART === 'off' ? { url: null } : gemArt(id)
    },
  )

  const quoteInput = z.strictObject({ item: itemSchema, imported: z.unknown().optional() })
  app.post(
    '/api/market/base-quote',
    {
      schema: { summary: 'Cotar uma base por anúncios comparáveis', body: schemaOf(quoteInput) },
      config: { rateLimit: { max: 24, timeWindow: 60_000 } },
    },
    async (req) => {
      const { item, imported } = quoteInput.parse(req.body)
      return (feed ?? getBaseQuote)(item, imported)
    },
  )
  app.get('/api/market/prices', { schema: { summary: 'Cotações na liga atual' } }, async () => {
    const snapshot = await prices()
    await db?.prices(snapshot)
    return snapshot
  })
  for (const path of ['optimize', 'recalculate']) {
    app.post(
      '/api/planning/' + path,
      {
        schema: {
          summary: path === 'optimize' ? 'Iniciar planejamento' : 'Replanejar a partir do estado atual',
          body: plan,
          response: { 202: job },
        },
        config: { rateLimit: { max: 24, timeWindow: 60_000 } },
      },
      async (req, reply) => {
        const input = planSchema.parse(req.body)
        let jobInput: unknown = input
        if (feed) {
          const candidates = (await invoke('purchaseCandidates', input)) as ReturnType<
            typeof purchaseCandidates
          >
          if (candidates.length) {
            // One cached capture, never propagate offers or seller identifiers to the worker.
            const quotes = await Promise.all(
              candidates.map(async ({ id, item }) => [id, await feed(item)] as const),
            )
            jobInput = { ...input, baseQuotes: Object.fromEntries(quotes) }
          }
        }
        const state = await jobs.submit(jobInput, scope(req, reply))
        stats.plans++
        if (state.cached) stats.hits++
        return reply
          .header('Location', '/api/planning/jobs/' + state.id)
          .code(202)
          .send(state)
      },
    )
  }
  const status = async (id: string) => {
    const state = await jobs.status(id)
    if (!state) throw missing()
    return state
  }
  const jobUrl = '/api/planning/jobs/:id'
  app.get(
    jobUrl,
    { schema: { summary: 'Estado do processamento', params: idParams, response: { 200: job } } },
    (req) => status(routeId(req)),
  )
  app.delete(
    jobUrl,
    { schema: { summary: 'Cancelar cálculo pendente', params: idParams, response: { 200: job } } },
    async (req) => {
      const view = await jobs.cancel(routeId(req))
      if (!view) throw missing()
      if (view.status === 'cancelled') stats.cancelled++
      return view
    },
  )
  app.get(
    jobUrl + '/progress',
    {
      schema: {
        summary: 'Acompanhar o processamento por SSE',
        params: idParams,
        response: {
          200: {
            description: 'Eventos message com o estado do job',
            content: { 'text/event-stream': { schema: { type: 'string' } } },
          },
        },
      },
    },
    async (req, reply) => {
      const id = routeId(req)
      let view = await status(id)
      reply.hijack()
      const raw = reply.raw
      raw.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'private, no-store, no-transform',
        'X-Accel-Buffering': 'no',
      })
      let last = ''
      const end = Date.now() + 30_000
      try {
        // EventSource reconecta após 30 s. Não há registro global de listeners.
        while (!raw.destroyed && Date.now() < end) {
          const data = JSON.stringify(view)
          if (data !== last) raw.write(`data: ${data}\n\n`)
          last = data
          if (isOver(view)) break
          await delay(250)
          if (raw.destroyed) break
          view = await status(id)
        }
      } catch {
        req.log.warn({ id: req.id }, 'Fluxo SSE interrompido')
      } finally {
        raw.end()
      }
    },
  )
  app.get(
    '/api/planning/results/:id',
    { schema: { summary: 'Obter o resultado de planejamento', params: idParams } },
    async (req) => {
      const id = routeId(req)
      const result = await jobs.result(id)
      if (result) return result
      const view = await status(id)
      if (view.status === 'failed') throw new RequestError(422, view.error || 'Falha no cálculo.')
      if (view.status === 'cancelled') throw new RequestError(410, 'Cálculo cancelado.')
      throw new RequestError(409, 'Cálculo em andamento.')
    },
  )
  const recipe = async (id: string) => {
    const plan = await jobs.result(id, true)
    const found = plan?.recipes.find((row) => row.id === id)
    if (!found) throw missing()
    return found
  }
  app.get('/api/recipes/:id', { schema: { summary: 'Obter uma receita', params: idParams } }, (req) =>
    recipe(routeId(req)),
  )
  app.post(
    '/api/recipes/:id/advance',
    {
      schema: {
        summary: 'Registrar um resultado observado',
        params: idParams,
        body: body(
          { stepId: text, outcomeId: text, budget: { type: 'number', minimum: 0 } },
          'stepId',
          'outcomeId',
        ),
      },
    },
    async (req) => {
      const data = await recipe(routeId(req))
      return invoke('advance', { ...(req.body as object), recipe: data })
    },
  )
  return app
}
