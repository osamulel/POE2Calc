import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { service, type PlanResult } from '../../packages/contracts/index.js'
import type { Catalog, Modifier, PlanRequest, WeightSnapshot } from '../../packages/domain/index.js'
import { advance } from '../../packages/recipe-generator/index.js'

// A referência só compartilha os dados de entrada. Não importa o enumerador
// de candidatos, a distribuição, o gerador aleatório ou o solver da aplicação.
function load<T>(path: string): T {
  return JSON.parse(readFileSync(new URL('../../data/' + path + '.json', import.meta.url), 'utf8'))
}
const data = load<Catalog>('current/catalog')
const weights = load<WeightSnapshot>('reference/weights')
const regal = 'perfect-regal-orb'
const exalt = 'perfect-exalted-orb'
const scenarios = [
  {
    name: 'Rattling Sceptre',
    base: 'magic-rattling-sceptre-globalminionspellskillgemlevelweaponprefix3-ilvl-55',
    omen: 'omen-of-sinistral-exaltation',
    occupied: 'IncreaseSocketedGemLevel',
    value: 3,
    target: 'LocalIncreasedSpiritPercent',
    min: 40,
    seed: 27439,
  },
  {
    name: 'Rawhide Boots',
    base: 'magic-rawhide-boots-fireresist5-ilvl-55',
    omen: 'omen-of-dextral-exaltation',
    occupied: 'FireResistance',
    value: 26,
    target: 'ColdResistance',
    min: 28,
    seed: 61807,
  },
] as const
type Line = { mod: Modifier; weight: number; values: boolean[] }
const mass = (rows: Line[]) => rows.reduce((v, r) => v + r.weight, 0)
const hits = (row: Line) => (row.weight * row.values.filter(Boolean).length) / row.values.length
function deck(rows: Line[], cost: number) {
  const total = mass(rows)
  const accepted = rows.reduce((sum, row) => sum + hits(row), 0)
  return { rows, total, accepted, q: total ? accepted / total : 0, cost }
}
const groups = (m: Modifier) => [m.group, ...(m.groups ?? [])]
const conflict = (a: Modifier, b: Modifier) => groups(a).some((g) => groups(b).includes(g))

function fixture(s: (typeof scenarios)[number]) {
  const base = data.bases.find((b) => b.name === s.name)!
  const pool = weights.pools[weights.basePools[base.id]!]!.weights
  const scope = data.modifiers.filter(
    (m) =>
      m.source === 'natural' &&
      m.side !== 'other' &&
      m.classIds.includes(base.classId) &&
      (!m.baseIds || m.baseIds.includes(base.id)),
  )
  const initial = scope.find((m) => m.group === s.occupied)!
  const target = scope.find((m) => m.group === s.target)!
  const query: PlanRequest = {
    classId: base.classId,
    baseId: base.id,
    baseLevel: 55,
    recoverRegal: true,
    goals: [
      { id: initial.id, min: s.value, mode: 'required' },
      { id: target.id, min: s.min, mode: 'required' },
    ],
    objective: 'cost',
    budget: 20,
    owned: {},
    // Preços sintéticos para isolar os dois sorteios e a recompra.
    prices: { [s.base]: 1, [regal]: 1, [exalt]: 1, [s.omen]: 1 },
  }

  // Estas duas bases têm um único tier por tipo no corte Perfect em iLvl 55.
  // Para as linhas de interesse, enumere cada inteiro do tier separadamente.
  const rows = scope
    .filter((m) => !conflict(initial, m))
    .map((mod) => {
      const levels = mod.tiers.filter((t) => t.level <= 55)
      const lower = Math.min(50, Math.max(...levels.map((t) => t.level)))
      const chosen = levels.filter((t) => t.level >= lower)
      if (chosen.length !== 1) throw new Error('Rever controle de nível ' + mod.id)
      const t = chosen[0]!
      const weight = pool[t.id]
      if (!weight || !Number.isInteger(weight)) throw new Error('Rever peso ' + t.id)
      const values =
        mod === target
          ? Array.from({ length: t.max! - t.min! + 1 }, (_, i) => t.min! + i >= s.min)
          : [false]
      return { mod, weight, values }
    })
  const first = deck(rows, 2)
  const branches = rows.map((row) => {
    const remaining = rows.filter((r) => !conflict(row.mod, r.mod))
    const options = [deck([], 0)] // Reservar a peça e voltar à compra.
    if (!conflict(row.mod, target)) {
      options.push(
        deck(remaining, 1),
        deck(
          remaining.filter((r) => r.mod.side === target.side),
          2,
        ),
      )
    }
    return { row, miss: (row.weight - hits(row)) / first.total, options }
  })
  return { query, first, branches }
}
type Fixture = ReturnType<typeof fixture>

// Se V é o custo desde a compra, o ganho de recuperar é q*V - custo.
// O máximo por linha inclui a opção de não investir. A equação é crescente.
function untilSuccess({ first, branches }: Fixture) {
  let low = 0
  let high = 2 / first.q
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2
    const gains = branches.reduce(
      (sum, b) => sum + b.miss * Math.max(...b.options.map((o) => o.q * mid - o.cost)),
      0,
    )
    if (mid * first.q + gains < 2) low = mid
    else high = mid
  }
  const actions = branches.map((b) =>
    b.options.reduce((a, o) => (o.q * high - o.cost > a.q * high - a.cost ? o : a)),
  )
  const use = (cost: number) =>
    branches.reduce((v, b, i) => v + (actions[i]!.cost >= cost ? b.miss : 0), 0)
  const success = branches.reduce((p, b, i) => p + b.miss * actions[i]!.q, first.q)
  return { mean: high, success, actions, exalts: use(1) / success, omens: use(2) / success }
}

// Enumeração por tentativa completa, com decisão após observar cada linha.
function byBudget(
  { first, branches }: Fixture,
  budget: number,
  fixed?: ReturnType<typeof untilSuccess>,
) {
  const zero = { p: 0, spend: 0, firstPiece: 0 }
  const values = [zero, zero]
  for (let b = 2; b <= budget; b++) {
    const row = { p: first.q, spend: 2, firstPiece: first.q }
    branches.forEach(({ miss, options }, i) => {
      let best = zero
      for (const o of fixed ? [fixed.actions[i]!] : options) {
        if (o.cost > b - 2) continue
        const after = values[b - 2 - o.cost]!
        const p = o.q + (1 - o.q) * after.p
        const spend = o.cost + (1 - o.q) * after.spend
        if (p > best.p || (best.p === p && spend < best.spend)) best = { p, spend, firstPiece: o.q }
      }
      row.p += miss * best.p
      row.spend += miss * best.spend
      row.firstPiece += miss * best.firstPiece
    })
    values.push(row)
  }
  return values[budget]!
}

function run(query: PlanRequest) {
  const result = service('optimize', query) as PlanResult
  expect(result.errors).toEqual([])
  const recipe = result.recipes[0]!
  expect(recipe.priced).toBe(true)
  return recipe
}

// Sorteie bilhetes inteiros e depois o valor observado. A simulação ignora
// tanto as chances projetadas nas receitas quanto as somas de massa aceita.
function simulate(f: Fixture, ref: ReturnType<typeof untilSuccess>, seed: number) {
  let state = seed
  const draw = (n: number) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return Math.floor((state / 2 ** 32) * n)
  }
  function pick(bag: ReturnType<typeof deck>) {
    let ticket = draw(bag.total)
    let index = 0
    while (ticket >= bag.rows[index]!.weight) ticket -= bag.rows[index++]!.weight
    return index
  }
  const accepted = (row: Line) => row.values[draw(row.values.length)]!
  let immediate = 0,
    total = 0,
    within = 0
  const n = 100_000
  for (let i = 0; i < n; i++) {
    let spent = 0
    let attempt = 0
    while (true) {
      if (++attempt > 10_000) throw new Error('Controle de simulação sem convergência')
      spent += 2
      const index = pick(f.first)
      if (accepted(f.first.rows[index]!)) break
      const next = ref.actions[index]!
      spent += next.cost
      if (next.cost && accepted(next.rows[pick(next)]!)) break
    }
    immediate += Number(attempt === 1)
    total += spent
    within += Number(spent <= f.query.budget)
  }
  return { p: immediate / n, mean: total / n, within: within / n }
}

describe.each(scenarios)('$name com recuperação após Regal', (scenario) => {
  const f = fixture(scenario)
  const ref = untilSuccess(f)
  const { query, first, branches } = f
  it('confere os denominadores e a decisão após observar cada família do Regal', () => {
    expect(weights.quality).toBe('ESTIMATED')
    const r = run(query)
    const [buy, roll] = r.steps
    expect(buy!.resources[0]!.id).toBe(scenario.base)
    expect(roll!.roll).toMatchObject({
      status: 'ESTIMATED',
      totalWeight: first.total,
      acceptedWeight: first.accepted,
    })
    expect(roll!.outcomes.find((o) => o.complete)!.p).toBeCloseTo(first.q, 13)
    for (const [i, branch] of branches.entries()) {
      if (!branch.miss) continue
      const o = roll!.outcomes.find(
        (o) =>
          !o.complete &&
          (o.after === null
            ? branch.options.length === 1
            : o.after.affixes.at(-1)?.id === branch.row.mod.id),
      )!
      expect(o.p).toBeCloseTo(branch.miss, 13)
      const step = advance(r, roll!.id, o.id, 19)
      if (!o.after) {
        expect(step.decision).toBe('restart')
        continue
      }
      const chosen = ref.actions[i]!
      const next = r.steps.find((s) => s.id === step.nextStepId)!
      expect(next.cost).toBe(chosen.cost)
      expect(next.roll!.totalWeight).toBe(chosen.total)
      expect(next.outcomes.find((b) => b.complete)!.p).toBeCloseTo(chosen.q, 13)
      const reset = advance(r, next.id, next.outcomes.find((b) => !b.complete)!.id, step.remaining)
      expect(reset).toMatchObject({
        decision: 'restart',
        nextStepId: buy!.id,
        remaining: 18 - chosen.cost,
      })
    }
    expect(r.firstAttempt).toBeCloseTo(ref.success, 13)
    expect(r.metrics!.probability).toBeCloseTo(byBudget(f, 20, ref).p, 12)
    expect(r.metrics!.expectedCost).toBeCloseTo(ref.mean, 11)
    const usage = (id: string) => r.shopping.find((row) => row.id === id)!.expected
    expect(usage(scenario.base)).toBeCloseTo(1 / ref.success, 12)
    expect(usage(regal)).toBeCloseTo(1 / ref.success, 12)
    expect(usage(exalt)).toBeCloseTo(ref.exalts, 12)
    expect(usage(scenario.omen)).toBeCloseTo(ref.omens, 12)
  })

  it.each([2, 3, 4, 20, 200])('adapta a recuperação ao orçamento de %i ex', (budget) => {
    const expected = byBudget(f, budget)
    const r = run({ ...query, objective: 'chance', budget })
    expect(r.firstAttempt).toBeCloseTo(expected.firstPiece, 12)
    expect(r.metrics!.probability).toBeCloseTo(expected.p, 12)
    expect(r.metrics!.expectedCost).toBeCloseTo(expected.spend, 11)
    expect(r.shopping.reduce((v, row) => v + row.additional!, 0)).toBeCloseTo(expected.spend, 11)
  })

  it('desconta apenas a primeira base e a primeira moeda do estoque', () => {
    const r = run({ ...query, owned: { [scenario.base]: 1, [regal]: 1 } })
    expect(r.firstAttempt).toBeCloseTo(ref.success, 12)
    expect(r.metrics!.expectedCost).toBeCloseTo(ref.mean - 2, 11)
    expect(r.economicCost).toBeCloseTo(ref.mean, 11)
    expect(r.metrics!.probability).toBeCloseTo(byBudget(f, 22, ref).p, 12)
  })

  it('compara a enumeração com cem mil simulações independentes com semente', () => {
    const mc = simulate(f, ref, scenario.seed)
    if (process.env.AUDIT_ROLLS === '1')
      console.info({ base: scenario.name, seed: scenario.seed, mc, adaptive: byBudget(f, 20) })
    expect(Math.abs(mc.p - ref.success)).toBeLessThan(0.005)
    expect(Math.abs(mc.mean / ref.mean - 1)).toBeLessThan(0.018)
    expect(Math.abs(mc.within - byBudget(f, 20, ref).p)).toBeLessThan(0.008)
  })
})

it('soma os valores aceitos de dois sufixos alternativos sem exigir os dois', () => {
  const { query } = fixture(scenarios[1])
  const [prepared, cold] = query.goals
  const r = run({
    ...query,
    objective: 'chance',
    budget: 2,
    groups: { res: 1 },
    goals: [
      prepared!,
      { ...cold!, group: 'res' },
      { ...cold!, group: 'res', id: 'LightningResistance.natural.5f383bb14c5e' },
    ],
  })
  expect(r.firstAttempt).toBeCloseTo((2 * 1000 * (3 / 5)) / 15300, 13)
  expect(r.steps[1]!.outcomes.filter((o) => o.complete)).toHaveLength(2)
})

it('mantém o acerto quando duas condições alternativas cobrem faixas distintas do mesmo afixo', () => {
  const { query } = fixture(scenarios[1])
  const [prepared, cold] = query.goals
  const r = run({
    ...query,
    objective: 'chance',
    budget: 2,
    groups: { res: 1 },
    goals: [
      prepared!,
      { ...cold!, group: 'res' },
      { id: cold!.id, mode: 'required', group: 'res', max: 27 },
    ],
  })
  expect(r.firstAttempt).toBeCloseTo(1000 / 15300, 13)
  expect(r.steps[1]!.outcomes.filter((o) => o.complete)).toHaveLength(2)
})

it('conserva a opção paga após esgotar base, Regal, Exalt e Omen', () => {
  const f = fixture(scenarios[0])
  const ref = untilSuccess(f)
  const r = run({ ...f.query, owned: { ...f.query.prices } })
  // Acertando no Regal a primeira peça já satisfaz a meta e poupa os dois
  // recursos de recuperação. Em todos os demais ramos usa-se o estoque inteiro.
  expect(r.firstAttempt).toBeCloseTo(ref.success, 12)
  expect(r.metrics!.expectedCost).toBeCloseTo(ref.mean - 2 - 2 * (1 - f.first.q), 11)
  expect(r.economicCost).toBeCloseTo(ref.mean, 11)
  expect(r.metrics!.probability).toBeCloseTo(byBudget(f, 24, ref).p, 12)
})

it('cobra pela troca do cetro importado somente depois de esgotar a primeira peça', () => {
  const f = fixture(scenarios[0])
  const ref = untilSuccess(f)
  const r = run({
    ...f.query,
    item: {
      classId: f.query.classId,
      baseId: f.query.baseId!,
      ilvl: 55,
      rarity: 'magic',
      affixes: [
        { id: f.query.goals[0]!.id, tierId: 'GlobalMinionSpellSkillGemLevelWeaponPrefix3', value: 3 },
      ],
    },
  })
  expect(r.steps[0]!.actionId).toBe('roll-perfect-regal-orb')
  expect(r.firstAttempt).toBeCloseTo(ref.success, 12)
  expect(r.metrics!.expectedCost).toBeCloseTo(ref.mean - 1, 11)
  const purchases = r.shopping.find((x) => x.id === scenarios[0].base)!
  expect(purchases.initial).toBe(0)
  expect(purchases.expected).toBeCloseTo(1 / ref.success - 1, 12)
})

it('reserva a peça ao observar um afixo proibido sem retirá-lo do denominador', () => {
  const f = fixture(scenarios[0])
  const forbidden = f.branches.find((b) => b.row.mod.group === 'IncreasedMana')!
  forbidden.options = forbidden.options.slice(0, 1)
  const ref = untilSuccess(f)
  const r = run({
    ...f.query,
    goals: [...f.query.goals, { id: forbidden.row.mod.id, mode: 'forbidden' }],
  })
  const roll = r.steps[1]!
  expect(roll.roll!.totalWeight).toBe(f.first.total)
  expect(roll.outcomes.find((o) => !o.after)!.p).toBeCloseTo(forbidden.miss, 12)
  expect(r.firstAttempt).toBeCloseTo(ref.success, 12)
  expect(r.metrics!.expectedCost).toBeCloseTo(ref.mean, 11)
})

it('contabiliza uma nova compra por erro se a recuperação estiver desligada', () => {
  const f = fixture(scenarios[0])
  const r = run({ ...f.query, recoverRegal: false })
  expect(r.firstAttempt).toBeCloseTo(f.first.q, 13)
  expect(r.metrics!.expectedCost).toBeCloseTo(2 / f.first.q, 11)
  expect(r.metrics!.probability).toBeCloseTo(1 - (1 - f.first.q) ** 10, 12)
  expect(r.steps).toHaveLength(2)
})
