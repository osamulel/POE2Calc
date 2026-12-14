/**
 * Corte de um conjunto discreto equiprovável nas fronteiras de interesse.
 * A distribuição é uma hipótese explícita. Os extremos estão nas unidades
 * exibidas pelo jogo, e a quantidade de pontos vem do stat bruto.
 */
export function partitionRoll(
  low: number,
  high: number,
  count: number,
  conditions: { min?: number; max?: number }[],
) {
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    high < low ||
    !Number.isFinite(high - low) ||
    (high !== low && count === 1)
  )
    throw new RangeError('Escala de rolagem inválida.')
  if (high === low) return [{ min: low, max: high, fraction: 1 }]
  const position = (i: number) =>
    i === 0
      ? low
      : i === count - 1
        ? high
        : Number((low + (high - low) * (i / (count - 1))).toPrecision(14))
  // Busca binária evita arredondar para baixo um limite como 0,57.
  const boundary = (value: number, exclusive: boolean) => {
    let left = 0,
      right = count
    while (left < right) {
      const middle = left + Math.floor((right - left) / 2)
      const x = position(middle)
      if (x < value || (exclusive && x === value)) left = middle + 1
      else right = middle
    }
    return left
  }
  const points = new Set([0, count])
  for (const condition of conditions) {
    if (condition.min != null) points.add(boundary(condition.min, false))
    if (condition.max != null) points.add(boundary(condition.max, true))
  }
  const cuts = [...points].sort((a, b) => a - b)
  return cuts.slice(1).map((end, i) => ({
    min: position(cuts[i]!),
    max: position(end - 1),
    fraction: (end - cuts[i]!) / count,
  }))
}
