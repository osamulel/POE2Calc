// Probabilidades em [0, 1]. Uma distribuição parcial nunca é um sorteio válido.
export type Event<T> = { value: T; p: number }
export type Weighted<T> = { value: T; weight: number }
export const MASS_TOLERANCE = 1e-12

export function sum(values: Iterable<number>): number {
  let total = 0
  let correction = 0
  for (const value of values) {
    const x = value - correction
    const next = total + x
    correction = next - total - x
    total = next
  }
  return total
}

function probability(p: number) {
  if (!Number.isFinite(p) || p < 0 || p > 1)
    throw new RangeError('Probabilidade inválida. Informe um número entre 0 e 1.')
}

export function assertDistribution(events: readonly { p: number }[]): void {
  const mass = sum(
    events.map(({ p }) => {
      probability(p)
      return p
    }),
  )
  if (Math.abs(mass - 1) > MASS_TOLERANCE) throw new RangeError('A soma das probabilidades deve ser 1.')
}

export function weighted<T>(pool: readonly Weighted<T>[]): Event<T>[] {
  let scale = 0
  for (const { weight } of pool) {
    if (!Number.isFinite(weight) || weight < 0)
      throw new RangeError('Peso desconhecido, negativo ou inválido.')
    scale = Math.max(scale, weight)
  }
  if (!scale) throw new RangeError('Nenhum peso positivo no conjunto elegível.')
  const denominator = sum(pool.map(({ weight }) => weight / scale))
  return pool.map(({ value, weight }) => {
    const p = weight / scale / denominator
    if (!p && weight > 0) throw new RangeError('Peso menor que a precisão numérica disponível.')
    return { value, p }
  })
}

// O segundo sorteio recebe o primeiro resultado. A escolha do jogador fica no MDP.
export function branch<T, U>(
  first: readonly Event<T>[],
  next: (value: T) => readonly Event<U>[],
): Event<U>[] {
  assertDistribution(first)
  return first.flatMap(({ value, p }) => {
    if (!p) return []
    const outcomes = next(value)
    assertDistribution(outcomes)
    return outcomes.map((outcome) => ({ value: outcome.value, p: p * outcome.p }))
  })
}

export function condition<T>(events: readonly Event<T>[], accept: (value: T) => boolean): Event<T>[] {
  assertDistribution(events)
  const selected = events.filter(({ value }) => accept(value))
  return weighted(selected.map(({ value, p }) => ({ value, weight: p })))
}

// Enumeração ordenada. Itens de valor igual em posições distintas são entradas distintas.
export function draws<T>(
  pool: readonly Weighted<T>[],
  count: number,
  replacement = false,
  limit = 50_000,
): Event<T[]>[] {
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    count > 64 ||
    !Number.isSafeInteger(limit) ||
    limit < 1
  )
    throw new RangeError('Quantidade ou limite de sorteios inválido.')
  if (!count) return [{ value: [], p: 1 }]
  weighted(pool)
  const active = pool.filter(({ weight }) => weight > 0)
  if (!replacement && count > active.length) throw new RangeError('Poucas opções com peso positivo.')
  let size = 1
  for (let i = 0; i < count; i++) {
    size *= replacement ? active.length : active.length - i
    if (size > limit) throw new RangeError('Enumeração de sorteios excede o limite.')
  }
  const result: Event<T[]>[] = []
  function visit(remaining: Weighted<T>[], selected: T[], mass: number): void {
    if (selected.length === count) {
      result.push({ value: selected, p: mass })
      return
    }
    weighted(remaining).forEach(({ value, p }, index) => {
      const next = replacement ? remaining : remaining.filter((_, i) => i !== index)
      visit(next, [...selected, value], mass * p)
    })
  }
  visit(active, [], 1)
  assertDistribution(result)
  return result
}

// A fórmula pressupõe tentativas independentes com reinício integral.
export function successBy(p: number, attempts: number): number {
  probability(p)
  if (!Number.isSafeInteger(attempts) || attempts < 0)
    throw new RangeError('Número de tentativas inválido.')
  return attempts && p ? -Math.expm1(attempts * Math.log1p(-p)) : 0
}

// Mulberry32, domínio de 32 bits, para simulações reproduzíveis.
export function seededRandom(seed: number): () => number {
  if (!Number.isSafeInteger(seed)) throw new RangeError('Semente inválida.')
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let x = Math.imul(state ^ (state >>> 15), state | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 0x1_0000_0000
  }
}

export function sample<T extends { p: number }>(events: readonly T[], random: () => number): T {
  assertDistribution(events)
  let threshold = random()
  if (!Number.isFinite(threshold) || threshold < 0 || threshold >= 1)
    throw new RangeError('O sorteio deve pertencer ao intervalo [0, 1).')
  let last = events[0]!
  for (const event of events) {
    if (event.p > 0) {
      if (threshold < event.p) return event
      threshold -= event.p
      last = event
    }
  }
  return last // erro de arredondamento dentro da tolerância da massa
}
