import { LimitError, type Policy, type Meter } from './model.js'
import { sum } from '../probability-engine/index.js'

// Resolve (I - P) X = B. O fluxo de visitas usa a transposta da mesma decomposição.
// A eliminação acumula só termos não negativos. Reconstituir o pivô pelas saídas
// evita a perda de precisão de 1 - p em ciclos com probabilidade de saída muito baixa.
export function linear(
  policy: Policy,
  inputs: number[][],
  meter: Meter,
  zeroOnly = false,
  transpose = false,
): number[][] {
  const n = policy.length
  const rhs = inputs.map((col) => col.slice())
  const rows = Array.from({ length: n }, () => new Map<number, number>())
  const columns = Array.from({ length: n }, () => new Set<number>())
  const factors = Array.from({ length: n }, () => new Map<number, number>())
  const diag = Array(n).fill(1) as number[]
  const escape = Array(n).fill(1) as number[]
  meter.spend(n * inputs.length)
  policy.forEach((move, i) => {
    if (!move) return
    escape[i] = 0
    for (const e of move.edges) {
      if (zeroOnly && e.ticks) {
        escape[i] = escape[i]! + e.p
        continue
      }
      if (i === e.to) continue
      const row = rows[i]!
      row.set(e.to, (row.get(e.to) ?? 0) + e.p)
      if (i > e.to) columns[e.to]!.add(i)
    }
  })
  for (let k = 0; k < n; k++) {
    const row = rows[k]!
    const pivot = escape[k]! + sum(row.values())
    diag[k] = pivot
    if (!(pivot > 0)) throw new LimitError('Ciclo sem saída ou precisão numérica insuficiente.')
    if (transpose) {
      // Uᵀy = b, propagando as contribuições já conhecidas.
      for (const col of rhs) {
        col[k] = col[k]! / pivot
        for (const [j, p] of row) col[j] = col[j]! + p * col[k]!
      }
    }
    for (const i of columns[k]!) {
      const current = rows[i]!
      const ratio = current.get(k)! / pivot
      current.delete(k)
      meter.spend(row.size + rhs.length)
      escape[i] = escape[i]! + ratio * escape[k]!
      for (const [j, value] of row) {
        if (i === j) continue
        current.set(j, (current.get(j) ?? 0) + ratio * value)
        if (i > j) columns[j]!.add(i)
      }
      if (transpose) factors[k]!.set(i, ratio)
      else for (const col of rhs) col[i] = col[i]! + ratio * col[k]!
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    for (const col of rhs) {
      let value = col[i]!
      for (const [j, p] of transpose ? factors[i]! : rows[i]!) value += p * col[j]!
      if (!transpose) value /= diag[i]!
      if (!Number.isFinite(value) || value < 0)
        throw new LimitError('Precisão numérica insuficiente na avaliação da política.')
      col[i] = value
    }
  }
  return rhs
}
