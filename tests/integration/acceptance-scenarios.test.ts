import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildApp } from '../../apps/api/server.js'
import { dispatch } from '../../apps/api/dispatch.js'
import { localJobs } from '../../apps/worker/local.js'
import { optimize, planSchema, service, type PlanResult } from '../../packages/contracts/index.js'
import { satisfies } from '../../packages/crafting-engine/index.js'
import type { Affix, Goal, Item, PlanRequest } from '../../packages/domain/index.js'
import { getCatalog } from '../../packages/game-data/index.js'
import { createMarketClient } from '../../packages/market/index.js'
import { advance, type Recipe } from '../../packages/recipe-generator/index.js'

// Seções 4 e 21.4. Itens observados, ofertas, preços, orçamento e estoque são
// cenários de teste. Os tiers e pesos provêm exclusivamente dos arquivos ativos.
const catalog = getCatalog()
const base = (name: string) => catalog.bases.find((b) => b.name === name)!
function mod(name: string, group: string) {
  const b = base(name)
  return catalog.modifiers.find(
    (m) =>
      m.source === 'natural' &&
      m.classIds.includes(b.classId) &&
      (!m.baseIds?.length || m.baseIds.includes(b.id)) &&
      m.group === group,
  )!
}
const affix = (name: string, group: string, details: Partial<Affix> = {}): Affix => ({
  id: mod(name, group).id,
  ...details,
})
const required = (id: string, min?: number): Goal => ({ id, mode: 'required', min })
const property = (id: string, value: string): Goal => ({ id, mode: 'required', value })
function item(name: string, details: Partial<Item> = {}): Item {
  const b = base(name)
  return { baseId: b.id, classId: b.classId, rarity: 'normal', ilvl: 83, affixes: [], ...details }
}
function query(name: string, goals: Goal[], options: Partial<PlanRequest>): PlanRequest {
  const b = base(name)
  return {
    baseId: b.id,
    classId: b.classId,
    objective: 'chance',
    budget: 10,
    prices: {},
    owned: {},
    goals,
    ...options,
  }
}
function plan(q: PlanRequest) {
  const result = optimize(planSchema.parse(q))
  expect(result.errors).toEqual([])
  return result
}
function priced(q: PlanRequest) {
  const result = plan(q)
  const r = result.recipes[0]
  expect(r?.priced, result.warnings.join(' ')).toBe(true)
  return r
}
function finish(q: PlanRequest, r: Recipe) {
  let remaining = r.budget
  let next: string | null = '1'
  for (let i = 0; i < r.steps.length && next; i++) {
    const step = r.steps.find((s) => s.id === next)!
    expect(step.instructions.length).toBeGreaterThan(0)
    expect(step.source).toMatch(/https:/)
    // Siga o acerto ou a preparação indicada na receita.
    const outcome =
      step.outcomes.find((o) => o.complete) ?? step.outcomes.find((o) => o.decision === 'continue')!
    const result = advance(r, step.id, outcome.id, remaining)
    expect(result.item).toBeTruthy()
    expect(result.remaining).toBeGreaterThanOrEqual(0)
    remaining = result.remaining
    next = result.nextStepId
    if (result.decision === 'success') {
      expect(next).toBeNull()
      expect(satisfies(result.item!, q, catalog)).toBe(true)
      return result.item!
    }
    expect(satisfies(result.item!, q, catalog)).toBe(false)
  }
  throw new Error('A receita não chegou ao alvo completo.')
}
function free(q: PlanRequest) {
  const r = priced({ ...q, budget: 0 })
  expect(r.steps).toEqual([])
  expect(r.shopping).toEqual([])
  expect(r.metrics).toMatchObject({ probability: 1, expectedCost: 0 })
}

describe('§4. Alvos determinísticos e controle do estado observado', () => {
  it('substitui a passiva uma vez, desconta o estoque, preserva a nova alocação e rejeita amuletos incompatíveis', () => {
    const name = 'Gold Amulet'
    const q = query(name, [property('allocation', 'Insulated Treads')], {
      item: item(name, { allocation: 'Deep Chalice' }),
      prices: { 'diluted-liquid-ire': 2 },
      owned: { 'diluted-liquid-ire': 1 },
    })
    const r = priced(q)
    expect(r.shopping).toMatchObject([{ quantity: 3, owned: 1, initial: 2, expected: 3, additional: 4 }])
    expect(r.steps[0].warnings.join(' ')).toContain('Deep Chalice')
    expect(r.steps[0].instructions.join(' ')).toMatch(/prévia.*Insulated Treads/)
    const after = finish(q, r)
    expect(after.allocation).toBe('Insulated Treads')
    free({ ...q, item: after })
    for (const excluded of ['Distorted Amulet', 'Twisted Amulet']) {
      const block = plan({ ...q, baseId: base(excluded).id, item: item(excluded) })
      expect(block.recipes).toEqual([])
    }
  })
  it('respeita a quantidade exata de suportes, mantém a gema e evita trocar quatro por cinco mesmo se a moeda for mais barata', () => {
    const name = 'Ice Nova'
    const gem = item(name, { ilvl: undefined, gemLevel: 3, sockets: 3, quality: 10 })
    const q = query(name, [{ ...required('sockets', 4), max: 4 }], {
      item: gem,
      prices: { 'greater-jewellers-orb': 2, 'perfect-jewellers-orb': 1 },
    })
    const r = priced(q)
    expect(r.steps).toHaveLength(1)
    expect(r.shopping).toMatchObject([{ id: 'greater-jewellers-orb', additional: 2 }])
    const after = finish(q, r)
    expect(after).toMatchObject({ ...gem, sockets: 4 })
    free({ ...q, item: after })
    const lowered = plan({ ...q, item: after, goals: [{ ...required('sockets', 3), max: 3 }] })
    expect(lowered.recipes.some((r) => r.priced)).toBe(false)
    expect(lowered.recipes.length).toBeGreaterThan(0)
    for (const preview of lowered.recipes) {
      expect(preview.steps[0].warnings.join(' ')).toContain('outro item')
      expect(preview.steps.at(-1)?.before?.sockets).toBe(2)
      expect(preview.steps.at(-1)?.actionId).toBe('lesser-jewellers-orb')
    }
  })
  it('combina dano fixo, percentual, híbrido e qualidade sem duplicar nenhum componente', () => {
    const name = 'Gemini Bow'
    const bow = item(name, {
      quality: 0,
      rarity: 'rare',
      affixes: [
        affix(name, 'PhysicalDamage', { tierId: 'LocalAddedPhysicalDamage9' }),
        affix(name, 'LocalPhysicalDamagePercent', { value: 170 }),
        affix(name, 'LocalIncreasedPhysicalDamagePercentAndAccuracyRating', {
          tierId: 'LocalIncreasedPhysicalDamagePercentAndAccuracyRating8',
        }),
      ],
    })
    const q = query(name, [required('physicalMinimum', 240), required('physicalMaximum', 432)], {
      item: bow,
      budget: 8,
      qualityPerUse: 1,
      prices: { 'blacksmiths-whetstone': 1 },
    })
    // Cálculo independente com as extremidades inferiores dos tiers desta revisão.
    const result = (base: number, added: number, quality: number) =>
      Math.floor(((base + added) * (100 + 170 + 75) * (100 + quality)) / 10000)
    expect(result(39, 26, 7)).toBe(239)
    expect(result(39, 26, 8)).toBe(242)
    expect(result(72, 44, 8)).toBe(432)
    const r = priced(q)
    expect(r.shopping).toMatchObject([{ id: 'blacksmiths-whetstone', initial: 8, additional: 8 }])
    expect(r.steps[0].outcomes[0].label).toMatch(/242–294.*432–520/)
    expect(finish(q, r)).toMatchObject({ quality: 8, affixes: bow.affixes })
    expect(plan({ ...q, budget: 7 }).recipes.some((r) => r.priced)).toBe(false)
    expect(
      plan({ ...q, qualityPerUse: undefined }).audit.some(
        (a) => a.family === 'Qualidade' && a.status === 'missing-data',
      ),
    ).toBe(true)
  })
})

describe('§4 e §21.4. Resistência, velocidade, aquisição e prioridade das ações', () => {
  const name = 'Ornate Greaves'
  const speed = affix(name, 'MovementVelocity', { value: 30 })
  const cold = affix(name, 'ColdResistance', { value: 27 })
  const donor = item(name, { rarity: 'magic', affixes: [speed, cold] })
  const direct = item('Rough Greaves', { rarity: 'magic', affixes: [speed] })
  const goals = [required(mod(name, 'FireResistance').id, 26), required(speed.id, 30)]
  const q = query(name, goals, {
    baseId: undefined,
    baseLevel: 83,
    budget: 44,
    starts: [
      { item: donor, price: 4 },
      { item: direct, price: 1 },
    ],
    prices: { 'blazing-flux': 40, 'orb-of-augmentation': 1 },
  })
  it.each(['cost', 'chance'] as const)(
    'compara geração e conversão em duas bases e preserva o ótimo ao permutar as ofertas em %s',
    (objective) => {
      const hit = 4000 / 69550
      const result = plan({ ...q, objective })
      expect(result.recipes.length).toBeGreaterThanOrEqual(2)
      const best = result.recipes[0]
      const reversed = priced({ ...q, objective, starts: q.starts!.toReversed() })
      for (const r of [best, reversed]) {
        expect(r.metrics?.expectedCost).toBeCloseTo(objective === 'cost' ? 2 / hit : 44, 9)
        expect(r.metrics?.probability).toBeCloseTo(objective === 'cost' ? 1 - (1 - hit) ** 22 : 1, 12)
        expect(r.steps[1].actionId).toBe(
          objective === 'cost' ? 'roll-orb-of-augmentation' : 'blazing-flux',
        )
        expect(r.shopping.map((row) => row.name).join(' ')).not.toMatch(/Essence|Omen|Desecrat/i)
        const after = finish(q, r)
        expect(after.baseId).toBe(objective === 'cost' ? direct.baseId : donor.baseId)
        expect(after.affixes).toContainEqual(speed)
        expect(after.affixes.some((a) => a.id === cold.id)).toBe(false)
      }
      if (objective === 'cost') {
        const cheap = priced({ ...q, objective, prices: { ...q.prices, 'blazing-flux': 1 } })
        expect(cheap.metrics?.expectedCost).toBe(5)
        expect(cheap.shopping.map((s) => s.id)).toEqual([
          expect.stringMatching(/^offer-ornate-greaves-[a-f0-9]{64}$/),
          'blazing-flux',
        ])
        expect(cheap.steps[1].instructions.join(' ')).toMatch(
          /Cold Resistance.*Blazing Flux.*Fire Resistance/,
        )
        expect(best.steps[1].instructions.join(' ')).toContain('Orb of Augmentation')
        expect(finish(q, cheap).baseId).toBe(donor.baseId)
      }
    },
    15000,
  )
  it('converte antes de espelhar e impede novas alterações na cópia', () => {
    const copy = query(name, [...goals, property('mirrored', 'true')], {
      item: donor,
      budget: 3,
      prices: { 'blazing-flux': 1, 'mirror-of-kalandra': 2 },
    })
    const r = priced(copy)
    expect(r.steps.map((s) => s.actionId)).toEqual(['blazing-flux', 'mirror-of-kalandra'])
    expect(finish(copy, r).mirrored).toBe(true)
    const blocked = { ...copy, item: { ...donor, mirrored: true } }
    expect(service('validateAction', { request: blocked, actionId: 'blazing-flux' })).toMatchObject({
      valid: false,
    })
    expect(plan(blocked).recipes.some((r) => r.priced)).toBe(false)
  })
})

describe('§4. Propriedades de classe e limites de obtenção', () => {
  it('confere nome e passiva na oferta observada do único e exclui uma transformação de resultado desconhecido', () => {
    const name = 'Stellar Amulet'
    const observed = item(name, {
      rarity: 'unique',
      name: 'Astramentis',
      allocation: 'Insulated Treads',
    })
    const other = { ...observed, allocation: undefined }
    const q = query(
      name,
      [
        property('identity', 'Astramentis'),
        property('rarity', 'unique'),
        property('allocation', 'Insulated Treads'),
      ],
      {
        starts: [
          { item: other, price: 1 },
          { item: observed, price: 7 },
        ],
        prices: { 'orb-of-chance': 1, 'diluted-liquid-ire': 1 },
      },
    )
    const r = priced(q)
    expect(r.metrics?.expectedCost).toBe(7)
    expect(r.shopping).toHaveLength(1)
    for (const text of [r.shopping[0].name, r.steps[0].instructions.join(' ')]) {
      expect(text).toContain('Astramentis')
      expect(text).toContain('Insulated Treads')
    }
    const bought = finish(q, r)
    free({ ...q, item: bought, starts: undefined })
    const missing = plan({ ...q, item: other, starts: undefined })
    expect(missing.recipes.some((r) => r.priced)).toBe(false)
    expect(
      missing.audit.some(
        (a) =>
          a.family === 'unique' && a.status === 'missing-data' && a.reason.includes('Orb of Chance'),
      ),
    ).toBe(true)
    expect(missing.warnings.join(' ')).toMatch(/único/i)
  })
  it.each([
    ['Breach Tablet', 'MapDroppedGoldIncrease', 'MapDroppedMapsIncrease'],
    ['Waystone (Tier 1)', 'MapMonsterLife', 'MapPlayerTemporalChains'],
  ])(
    '%s mantém a linha exigida, remove a proibida e exige nova leitura quando há afixo oculto',
    (name, wanted, blocked) => {
      const good = affix(name, wanted),
        bad = affix(name, blocked)
      const q = query(name, [required(good.id), { id: bad.id, mode: 'forbidden' }], {
        item: item(name, { rarity: 'magic', affixes: [good, bad] }),
        prices: { 'omen-of-dextral-annulment': 1, 'orb-of-annulment': 1 },
        budget: 2,
      })
      const r = priced(q)
      expect(r.steps).toHaveLength(1)
      expect(r.steps[0].instructions.join(' ')).toMatch(/Omen of Dextral Annulment.*Orb of Annulment/)
      expect(r.metrics?.expectedCost).toBe(2)
      const clean = finish(q, r)
      expect(clean.affixes).toEqual([good])
      free({ ...q, item: clean })
      const incomplete = { ...clean, unknownAffixes: 1 }
      expect(satisfies(incomplete, q, catalog)).toBe(false)
      expect(plan({ ...q, item: incomplete }).recipes.some((r) => r.priced)).toBe(false)
      expect(plan({ ...q, prices: { 'orb-of-annulment': 1 } }).recipes.some((r) => r.priced)).toBe(false)
    },
  )
})

describe('§4. Cetro de lacaios, Spirit e dano de aliados na presença', () => {
  const name = 'Rattling Sceptre',
    other = 'Stoic Sceptre'
  const minions = affix(name, 'IncreaseSocketedGemLevel', {
    value: 3,
    tierId: 'GlobalMinionSpellSkillGemLevelWeaponPrefix3',
  })
  const spirit = affix(name, 'LocalIncreasedSpiritPercent', {
    value: 45,
    tierId: 'LocalIncreasedSpiritPercent5',
  })
  const allies = mod(name, 'AllDamage')
  const magic = item(name, { rarity: 'magic', ilvl: 55, affixes: [minions] })
  const rare = item(other, { rarity: 'rare', ilvl: 55, affixes: [minions, spirit] })
  const goals = [required(minions.id, 3), required(spirit.id, 40), required(allies.id, 65)]
  const q = query(name, goals, {
    baseId: undefined,
    baseLevel: 55,
    budget: 6,
    starts: [
      { item: magic, price: 1 },
      { item: rare, price: 4 },
    ],
    prices: { 'regal-orb': 1, 'exalted-orb': 1, 'omen-of-sinistral-exaltation': 1 },
  })
  it('distingue o mínimo de ilvl da ausência de pesos e impede a adição de dois prefixos em Magic', () => {
    for (const group of ['IncreaseSocketedGemLevel', 'LocalIncreasedSpiritPercent', 'AllDamage']) {
      expect(mod(name, group)).toMatchObject({
        side: 'prefix',
        source: 'natural',
        id: mod(other, group).id,
      })
    }
    expect(allies.name).toMatch(/Allies in your Presence.*increased Damage/)
    const normal = {
      ...q,
      baseId: magic.baseId,
      starts: undefined,
      prices: { ...q.prices, 'rattling-sceptre-ilvl-55': 1, 'orb-of-transmutation': 1 },
    }
    const low = optimize(planSchema.parse({ ...normal, baseLevel: 54 }))
    expect(low.errors.length).toBeGreaterThan(0)
    expect(low.recipes).toEqual([])
    const adequate = plan(normal)
    expect(adequate.minimumLevel).toBe(55)
    expect(
      adequate.audit.some(
        (a) =>
          a.action === 'Orb of Transmutation' && a.status === 'missing-data' && /pesos/i.test(a.reason),
      ),
    ).toBe(true)
    expect(adequate.recipes.every((r) => !r.priced && r.metrics === null)).toBe(true)
    const invalid = { ...magic, affixes: [minions, spirit] }
    expect((service('validate', { item: invalid }) as { errors: string[] }).errors.join(' ')).toMatch(
      /prefix/i,
    )
    const prepared = {
      ...normal,
      item: magic,
      goals: goals.slice(0, 2),
      prices: { 'orb-of-augmentation': 1, 'regal-orb': 1 },
      budget: 1,
    }
    const r = priced(prepared)
    expect(r.steps[0].actionId).toBe('roll-regal-orb')
    expect(r.steps[0].roll).toMatchObject({
      eligible: 103,
      acceptedWeight: 900,
      totalWeight: 79200,
      status: 'ESTIMATED',
    })
    expect(r.metrics?.probability).toBeCloseTo(((600 * 5) / 6 + 400) / 79200, 12)
    expect(finish(prepared, r).rarity).toBe('rare')
  })
  it('compara duas bases e distingue custo até o êxito de gasto em uma tentativa', () => {
    const r = priced({ ...q, objective: 'cost' })
    // O Omen restringe a escolha a prefixos. O único tier de dano de aliados >= 65
    // elegível no ilvl 55 pesa 400, de 28.000 após os grupos ocupados.
    expect(r.firstAttempt).toBeCloseTo(400 / 28000, 12)
    expect(r.metrics?.expectedCost).toBeCloseTo(6 * 70, 8)
    expect(r.shopping.find((row) => row.id === 'exalted-orb')).toMatchObject({ initial: 1 })
    expect(r.shopping.find((row) => row.id === 'exalted-orb')?.expected).toBeCloseTo(70, 8)
    expect(finish(q, r).baseId).toBe(rare.baseId)
  })
  it('percorre as duas continuações de Regal a partir da oferta mágica sem antecipar o segundo afixo', () => {
    const result = plan(q)
    const route = result.recipes.find((r) => r.steps[0].outcomes[0].after?.baseId === magic.baseId)!
    expect(route.firstAttempt).toBeCloseTo((900 * 400 + 400 * 900) / (79200 * 28000), 12)
    const [buy, regal] = route.steps
    const bought = advance(route, buy.id, buy.outcomes[0].id)
    expect(bought.nextStepId).toBe(regal.id)
    expect(regal.roll?.acceptedWeight).toBe(1300)
    const options = regal.outcomes.filter((o) => o.after)
    expect(options).toHaveLength(2)
    for (const outcome of options) {
      const next = advance(route, regal.id, outcome.id, bought.remaining)
      expect(next.decision).toBe('continue')
      expect(next.item?.affixes).toHaveLength(2)
      const last = route.steps.find((s) => s.id === next.nextStepId)!
      const hasSpirit = next.item!.affixes.some((a) => a.id === spirit.id)
      expect(last.roll?.acceptedWeight).toBe(hasSpirit ? 400 : 900)
      const end = advance(route, last.id, last.outcomes.find((o) => o.complete)!.id, next.remaining)
      expect(end.decision).toBe('success')
      expect(satisfies(end.item!, q, catalog)).toBe(true)
      expect(end.item?.affixes.map((a) => a.id).sort()).toEqual(
        [minions.id, spirit.id, allies.id].sort(),
      )
    }
  })
  it('executa o plano pela API com mercado indisponível, fila local e avanço dos dois resultados', async ({
    onTestFinished,
  }) => {
    const app = await buildApp({
      service: dispatch,
      prices: createMarketClient({ enabled: false }),
      jobs: localJobs(undefined),
    })
    onTestFinished(() => app.close())
    const post = (url: string, payload: object) =>
      app.inject({ method: 'POST', url: '/api/' + url, payload })
    const snapshot = await app.inject('/api/market/prices')
    expect(snapshot.json().prices).toEqual({ 'exalted-orb': 1 })
    const filters = await post('market/base-search', {
      base: other,
      itemClass: rare.classId,
      rarity: rare.rarity,
      ilvl: 55,
      maxIlvl: 55,
      modifiers: [
        { name: mod(name, 'IncreaseSocketedGemLevel').name, min: 3 },
        { name: mod(name, 'LocalIncreasedSpiritPercent').name, min: 40 },
      ],
    })
    expect(filters.json().filters.join(' ')).toMatch(
      /Stoic Sceptre.*Item Level ≥ 55.*Minion Skills.*Spirit/,
    )
    const start = await post('planning/optimize', q)
    expect(start.statusCode).toBe(202)
    const id = start.json().id
    expect((await app.inject('/api/planning/jobs/' + id + '/progress')).body).toContain(
      '"status":"completed"',
    )
    const result = (await app.inject('/api/planning/results/' + id)).json<PlanResult>()
    expect(result.errors).toEqual([])
    const r = result.recipes[0]
    expect(r.metrics?.probability).toBeCloseTo(1 / 70, 12)
    expect(r.metrics?.expectedCost).toBeCloseTo(6, 12)
    expect(r.shopping.map((row) => row.id)).toEqual([
      expect.stringMatching(/^offer-stoic-sceptre-[a-f0-9]{64}$/),
      'omen-of-sinistral-exaltation',
      'exalted-orb',
    ])
    const [buy, last] = r.steps
    expect(last.instructions.join(' ')).toMatch(/Omen of Sinistral Exaltation.*Exalted Orb/)
    expect(last.roll).toMatchObject({ status: 'ESTIMATED', totalWeight: 28000, acceptedWeight: 400 })
    const submit = (stepId: string, outcomeId: string, budget: number) =>
      post('recipes/' + r.id + '/advance', { stepId, outcomeId, budget })
    const bought = (await submit(buy.id, buy.outcomes[0].id, 6)).json()
    expect(bought).toMatchObject({ cost: 4, remaining: 2, nextStepId: last.id })
    const withoutBalance = await post('recipes/' + r.id + '/advance', {
      stepId: last.id,
      outcomeId: last.outcomes[0].id,
    })
    expect(withoutBalance.statusCode).toBe(400)
    expect(withoutBalance.json().error).toMatch(/saldo atual/)
    for (const o of last.outcomes) {
      const branch = (await submit(last.id, o.id, bought.remaining)).json()
      expect(branch).toMatchObject({
        cost: 2,
        remaining: 0,
        decision: o.complete ? 'success' : 'stop',
        nextStepId: null,
      })
      if (o.complete) expect(satisfies(branch.item, q, catalog)).toBe(true)
    }
  }, 20000)
})

it('§21.4.1 e 6. Concilia famílias disponíveis, exclusões e lacunas da API com o relatório de cobertura', () => {
  const report: {
    actions: number
    missingCases: string[]
    byClass: Record<string, { conditional?: number; verified?: number }>
    byFamily: Record<string, { verified?: number }>
    incomplete: boolean
  } = JSON.parse(readFileSync(new URL('../../data/normalized/coverage.json', import.meta.url), 'utf8'))
  type Action = { id: string; family: string; classIds: string[]; availability: string; reason: string }
  const actions: Action[] = []
  for (let offset = 0; offset < report.actions; offset += 1000) {
    const page = service('actions', { offset, limit: 1000 }) as { items: Action[]; total: number }
    expect(page.total).toBe(report.actions)
    actions.push(...page.items)
  }
  expect(new Set(actions.map((a) => a.id)).size).toBe(report.actions)
  expect(new Set(actions.map((a) => a.family))).toEqual(new Set(Object.keys(report.byFamily)))
  const pending = new Set(report.missingCases)
  expect(new Set(actions.filter((a) => pending.has(a.id)).map((a) => a.id))).toEqual(pending)
  const active = actions.filter((a) => a.availability === 'available')
  for (const a of actions) {
    if (a.availability === 'unavailable') expect(pending.has(a.id), a.id).toBe(false)
    if (a.availability === 'unknown') expect(pending.has(a.id), a.id).toBe(true)
  }
  for (const family of new Set(active.map((a) => a.family))) {
    const rows = active.filter((a) => a.family === family)
    expect(
      rows.some((a) => !pending.has(a.id)),
      family,
    ).toBe(!!report.byFamily[family].verified)
    if (!report.byFamily[family].verified) {
      expect(
        rows.every((a) => a.reason.trim() && pending.has(a.id)),
        family,
      ).toBe(true)
      expect(report.incomplete).toBe(true)
    }
  }
  for (const { id } of catalog.classes) {
    const relevant = active.filter((a) => a.classIds.includes(id))
    expect(report.byClass[id].conditional ?? 0, id).toBe(relevant.length)
    if (relevant.length && !report.byClass[id].verified) expect(report.incomplete, id).toBe(true)
  }
})
