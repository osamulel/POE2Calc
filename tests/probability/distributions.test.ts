import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import {
  assertDistribution,
  branch,
  condition,
  draws,
  sample,
  seededRandom,
  successBy,
  sum,
  weighted,
} from '../../packages/probability-engine/index.js'

describe('medidas discretas', () => {
  it('normaliza pesos sem transbordar e preserva probabilidade nula', () => {
    const pool = [0, 1, 1].map((x, i) => ({ value: i, weight: x * Number.MAX_VALUE }))
    const events = weighted(pool)
    expect(events.map((e) => e.p)).toEqual([0, 0.5, 0.5])
    expect(sample(events, () => 0).value).toBe(1)
    expect(sample(events, () => 0.5).value).toBe(2)
    expect(() => sample(events, () => 1)).toThrow()
  })
  it('rejeita desconhecidos e distribuição truncada', () => {
    for (const weight of [-1, Infinity, NaN, 0, null, undefined]) {
      expect(() => weighted([{ value: 0, weight: weight as number }])).toThrow()
    }
    for (const list of [[], [0.4], [1.1, -0.1], [0.6, 0.401], [NaN], [null]]) {
      expect(() => assertDistribution(list.map((p) => ({ p: p as number })))).toThrow()
    }
  })
  it('distingue distribuições condicionais, independentes e dependentes', () => {
    const first = [
      { value: 'A', p: 0.25 },
      { value: 'B', p: 0.75 },
      { value: 'C', p: 0 },
    ]
    const conditional = condition(first, (x) => x === 'A')
    expect(conditional).toEqual([{ value: 'A', p: 1 }])
    expect(() => condition(first, (x) => x === 'C')).toThrow()
    const second = branch(first, (x) =>
      x === 'A'
        ? [{ value: 'ok', p: 1 }]
        : [
            { value: 'ok', p: 0.2 },
            { value: 'retry', p: 0.8 },
          ],
    )
    expect(sum(second.filter((x) => x.value === 'ok').map((x) => x.p))).toBeCloseTo(0.4)
    expect(successBy(0.2, 4)).toBeCloseTo(1 - 0.8 ** 4)
    expect(successBy(1, 0)).toBe(0)
    expect(successBy(1, 1)).toBe(1)
    expect(successBy(1e-17, 2)).toBeGreaterThan(0)
  })
  it('enumera sequências ponderadas sem reposição ou com reposição', () => {
    const pool = [2, 1, 1].map((weight, value) => ({ weight, value }))
    const unique = draws(pool, 2)
    expect(unique).toHaveLength(6)
    expect(unique.every((x) => x.value[0] !== x.value[1])).toBe(true)
    expect(unique.find((x) => x.value.join('') === '10')!.p).toBeCloseTo((0.25 * 2) / 3)
    expect(draws(pool, 2, true)[0]!.p).toBe(0.25)
    expect(draws(pool, 0)).toEqual([{ value: [], p: 1 }])
    expect(() => draws(pool, 4)).toThrow()
    expect(() => draws(pool, 40, true)).toThrow()
  })
  it('reproduz a sequência de sorteios da semente', () => {
    const gen = () => {
      const random = seededRandom(9301)
      return Array.from({ length: 128 }, () => random())
    }
    expect(gen()).toEqual(gen())
    expect(gen().every((x) => x >= 0 && x < 1)).toBe(true)
  })
  it('mantém a massa e as probabilidades acumuladas nos limites', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 1, max: 1000 }), { minLength: 1, maxLength: 30 }),
        fc.nat({ max: 1000 }),
        (ws, n) => {
          const events = weighted(ws.map((weight, value) => ({ weight, value })))
          assertDistribution(events)
          const p = successBy(events[0]!.p, n)
          expect(p).toBeGreaterThanOrEqual(0)
          expect(p).toBeLessThanOrEqual(1)
          expect(successBy(events[0]!.p, n + 1)).toBeGreaterThanOrEqual(p)
        },
      ),
      { seed: 17 },
    )
  })
})
