export const text = { type: 'string', minLength: 1, maxLength: 200 }
export const idParams = {
  type: 'object',
  required: ['id'],
  properties: {
    id: {
      type: 'string',
      pattern: '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$',
    },
  },
}
export const pageQuery = {
  type: 'object',
  properties: {
    classId: text,
    baseId: text,
    q: { type: 'string', maxLength: 256 },
    offset: { type: 'string', pattern: '^[0-9]+$' },
    limit: { type: 'string', pattern: '^([1-9][0-9]{0,2}|1000)$' },
  },
}
export const pageResponse = {
  type: 'object',
  required: ['items', 'total', 'limit', 'offset'],
  properties: {
    items: { type: 'array', items: {} },
    total: { type: 'integer' },
    offset: { type: 'integer' },
    limit: { type: 'integer' },
  },
  additionalProperties: true,
}
export const job = {
  type: 'object',
  required: ['id', 'status', 'cached', 'progress'],
  properties: {
    id: { type: 'string' },
    status: { type: 'string', enum: ['queued', 'running', 'completed', 'cancelled', 'failed'] },
    progress: { type: 'integer', minimum: 0, maximum: 100 },
    cached: { type: 'boolean' },
    error: { type: 'string' },
  },
}
export function body(properties: Record<string, unknown>, ...required: string[]) {
  return { type: 'object', properties, required, additionalProperties: true }
}

// Os campos extras permanecem na resposta. Este mapa documenta as estruturas
// próprias do domínio sem aplicar coerção a valores como preços e pesos nulos.
const strings = { type: 'array', items: { type: 'string' } }
const state = { type: 'object', nullable: true }
const numbers = { type: 'object', additionalProperties: { type: 'number' } }
const objects = { type: 'array', items: { type: 'object' } }
const recipe = body(
  {
    id: text,
    patch: text,
    priced: { type: 'boolean' },
    guided: { type: 'string', enum: ['well', 'roll'] },
    attempt: state,
    objective: { type: 'string', enum: ['cost', 'chance'] },
    steps: objects,
    shopping: objects,
    initial: state,
    budget: { type: 'number' },
    economicCost: { type: 'number', nullable: true },
    firstAttempt: { type: 'number', minimum: 0, maximum: 1 },
    expectedAttempts: { type: 'number', minimum: 0 },
    restartChance: { type: 'number', minimum: 0, maximum: 1 },
    destructionChance: { type: 'number', minimum: 0, maximum: 1 },
    metrics: state,
    policy: { type: 'object' },
  },
  'id',
  'patch',
  'steps',
  'shopping',
)
const responses: Record<string, unknown> = {
  '/api/health': body({ ok: { type: 'boolean' } }, 'ok'),
  '/api/game/version': body(
    { patch: text, league: text, status: text, checkedAt: text, sources: strings },
    'patch',
    'league',
  ),
  '/api/game/coverage': body(
    {
      patch: text,
      league: text,
      incomplete: { type: 'boolean' },
      classes: { type: 'integer' },
      bases: { type: 'integer' },
      modifiers: { type: 'integer' },
      unknownWeights: { type: 'integer' },
      weightEstimates: { type: 'object' },
      actions: { type: 'integer' },
    },
    'incomplete',
  ),
  '/api/items/gem-art': body({ url: { type: 'string', nullable: true } }, 'url'),
  '/api/items/parse': body(
    { item: state, choices: objects, warnings: strings, unresolved: strings },
    'item',
    'warnings',
  ),
  '/api/items/validate': body({ errors: strings }, 'errors'),
  '/api/crafting/well': body({
    candidates: objects,
    options: objects,
    item: state,
    cost: { type: 'number' },
    remaining: { type: 'number' },
    complete: { type: 'boolean' },
  }),
  '/api/crafting/well/estimate': body(
    {
      status: { type: 'string', enum: ['estimated', 'insufficient'] },
      hits: { type: 'integer' },
      attempts: { type: 'integer' },
      excluded: { type: 'integer' },
      ...Object.fromEntries(
        ['lower', 'upper', 'probability'].map((k) => [
          k,
          { type: 'number', minimum: 0, maximum: 1, nullable: true },
        ]),
      ),
    },
    'status',
    'attempts',
    'hits',
    'probability',
    'lower',
    'upper',
    'excluded',
  ),
  '/api/crafting/validate': body(
    { valid: { type: 'boolean' }, errors: strings, action: state, observation: { type: 'boolean' } },
    'valid',
    'errors',
  ),
  '/api/crafting/simulate': body(
    {
      stateId: text,
      item: state,
      p: { type: 'number', minimum: 0, maximum: 1, nullable: true },
      label: text,
      observation: { type: 'boolean' },
    },
    'stateId',
    'p',
  ),
  '/api/market/prices': body(
    {
      league: text,
      source: text,
      prices: numbers,
      quotes: { type: 'object' },
      snapshotId: { type: 'number', nullable: true },
      updatedAt: { type: 'string', nullable: true },
      warnings: strings,
    },
    'prices',
    'warnings',
  ),
  '/api/market/base-quote': body(
    {
      source: text,
      method: text,
      warnings: strings,
      sample: { type: 'integer' },
      status: { type: 'string', enum: ['estimated', 'unavailable', 'insufficient', 'conflict'] },
      updatedAt: { type: 'string', nullable: true },
      expiresAt: { type: 'string', nullable: true },
      ...Object.fromEntries(['min', 'max', 'ex'].map((k) => [k, { type: 'number', nullable: true }])),
    },
    'source',
    'status',
    'ex',
    'sample',
    'warnings',
  ),
  '/api/market/base-search': body(
    { league: text, url: { type: 'string', nullable: true }, filters: strings, warnings: strings },
    'filters',
  ),
  '/api/planning/results/:id': body(
    {
      patch: text,
      league: text,
      recipes: { type: 'array', items: recipe },
      errors: strings,
      warnings: strings,
      missingPrices: strings,
      audit: objects,
      priceInputs: objects,
      baseQuotes: { type: 'object' },
      statesEvaluated: { type: 'integer' },
      minimumLevel: { type: 'integer', nullable: true },
      recommendedLevel: { type: 'integer', nullable: true },
    },
    'recipes',
    'warnings',
    'errors',
  ),
  '/api/recipes/:id': recipe,
  '/api/recipes/:id/advance': body(
    {
      item: state,
      remaining: { type: 'number' },
      cost: { type: 'number', nullable: true },
      nextStepId: { type: 'string', nullable: true },
      decision: { type: 'string', enum: ['success', 'continue', 'recover', 'restart', 'stop'] },
    },
    'decision',
  ),
}

export function documented(url: string, response: unknown) {
  return {
    ...(response ?? { 200: responses[url] ?? { type: 'object' } }),
    default: {
      ...body({ error: { type: 'string' } }, 'error'),
      description: 'Erro da solicitação ou do serviço',
    },
  }
}
