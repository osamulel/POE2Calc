import type { Affix, Modifier, Tier, Origin } from '../domain/index.js'
import { headerLabels, label, phrase } from './language.js'

type Span = { low: number; high: number }
type Pattern = { shape: string; numbers: Span[] }
type Observed = { shape: string; numbers: { value: number; range?: Span }[] }
type Candidate = { mod: Modifier; tier: Tier; lines: Pattern[] }
type Block = { header?: string; lines: string[] }

function words(line: string) {
  return label(line)
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/(\d),(?=\d)/g, '$1.')
    .replace(/\s+%/g, '%')
}

// Reduções podem ser apresentadas em ordem decrescente, por exemplo (25-23)%.
function bounds(a: number, b: number): Span {
  return { low: Math.min(a, b), high: Math.max(a, b) }
}

// Lê a faixa publicada, separando-a dos números fixos que fazem parte do texto.
function pattern(text: string): Pattern {
  const numbers: Span[] = []
  const shape = words(text).replace(
    /([+-]?)\((-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)\)|([+-]?\d+(?:\.\d+)?)/g,
    (_, sign, low, high, fixed) => {
      const factor = sign === '-' ? -1 : 1
      numbers.push(bounds(factor * Number(low ?? fixed), factor * Number(high ?? fixed)))
      return '#'
    },
  )
  return { shape, numbers }
}

const fractureMark = /\((?:fractured|fraturad[oa])\)/g
const implicitMark = /\((?:implicit[oa]?)\)/g
const marked = /\((?:desecrated|profanad[oa]|essence|essencia|natural)\)/g
function evidence(lines: string[], info = ''): Origin | null {
  const markers = [info, ...lines.flatMap((l) => label(l).match(marked) ?? [])].join(' ')
  const found: Origin[] = []
  if (/\b(?:desecrated|desecration|profanad[oa]|profanacao)\b/.test(markers)) found.push('desecration')
  if (/\b(?:essence|essencia)\b/.test(markers)) found.push('essence')
  if (/\bnatural\b/.test(markers)) found.push('natural')
  return found.length > 1 ? null : (found[0] ?? 'unknown')
}
function compatible(p: Candidate, origin: Origin | null, essences: Set<string>) {
  return (
    origin !== null &&
    (origin === 'unknown' ||
      (origin === 'essence' && essences.has(p.tier.id)) ||
      p.mod.source === (origin === 'desecration' ? 'natural' : origin))
  )
}
export function validValues(tier: Tier, values: number[]) {
  if (!tier.text) return false
  const ranges = pattern(tier.text).numbers
  return (
    ranges.length === values.length &&
    ranges.every(({ low, high }, i) => values[i] >= low && values[i] <= high)
  )
}
function observe(text: string, implicitOnly = false): Observed {
  const numbers: Observed['numbers'] = []
  const clean = words(text)
  const shape = (implicitOnly ? clean : clean.replace(fractureMark, '').replace(marked, ''))
    .replace(implicitMark, '')
    .trim()
    .replace(
      /([+-]?\d+(?:\.\d+)?)(?:\s*\(([+-]?\d+(?:\.\d+)?)\s*-\s*([+-]?\d+(?:\.\d+)?)\))?/g,
      (_, rolled, low, high) => {
        numbers.push({
          value: Number(rolled),
          range: low == null ? undefined : bounds(Number(low), Number(high)),
        })
        return '#'
      },
    )
  return { shape: phrase(shape), numbers }
}

function fits(actual: Observed, expected: Pattern, decimal = false) {
  if (actual.shape !== expected.shape || actual.numbers.length !== expected.numbers.length) return false
  return actual.numbers.every(({ value, range }, i) => {
    const { low, high } = expected.numbers[i]
    if (range && (range.low !== low || range.high !== high)) return false
    if (!decimal && Number.isInteger(low) && Number.isInteger(high) && !Number.isInteger(value))
      return false
    return value >= low && value <= high
  })
}

export function matchesImplicit(text: string, implicit: string) {
  return fits(observe(text, true), pattern(implicit))
}

function scalar(candidate: Candidate, observed: Observed) {
  const value = observed.numbers[0].value
  // Em "-#% maximum Player Resistances", o sinal já faz parte do nome.
  // Conferimos o sinal no texto antes de obter a magnitude aceita pelo catálogo.
  return value < 0 && candidate.mod.name.includes('-#') && (candidate.tier.min ?? -1) >= 0
    ? -value
    : value
}

function accepts(observed: Observed, candidate: Candidate, line: number) {
  const { tier, lines } = candidate
  const stat = tier.stats?.[0]
  const width = stat ? stat.max - stat.min : 0
  const decimal = !!stat && tier.min != null && tier.max != null && width > tier.max - tier.min
  if (!fits(observed, lines[line], decimal)) return false
  if (tier.min == null || tier.max == null || observed.numbers.length !== 1) return true
  const value = scalar(candidate, observed)
  if (value < tier.min || value > tier.max) return false
  if (!decimal || tier.max === tier.min) return true
  // O sistema usa unidades internas inteiras, por exemplo vida por minuto.
  const index = ((value - tier.min) * width) / (tier.max - tier.min)
  return Math.abs(index - Math.round(index)) < 1e-8
}

function asAffix(
  candidate: Candidate,
  observations: Observed[],
  fractured: boolean,
  origin: Origin,
  rawText: string,
): Affix {
  const { mod, tier } = candidate
  const [first] = observations
  const values = observations.flatMap((o) => o.numbers.map((n) => n.value))
  const result: Affix = {
    origin,
    rawText,
    ...(values.length > 1 ? { values } : {}),
    id: mod.id,
    tierId: tier.id,
    tier: tier.tier ?? undefined,
    fractured,
  }
  // O modelo compartilhado só representa um valor escalar. Um intervalo de
  // dano ou um híbrido retém seu tier sem promover o primeiro número a valor.
  if (tier.min != null && tier.max != null && first.numbers.length === 1)
    result.value = scalar(candidate, first)
  return result
}

export function matcher(pool: Modifier[], ilvl?: number, essences = new Set<string>()) {
  const patterns: Candidate[] = []
  for (const mod of pool) {
    for (const tier of mod.tiers) {
      if (mod.source === 'natural' && ilvl != null && ilvl < tier.level) continue
      let text = tier.text
      if (!text && tier.min != null && tier.max != null && mod.name.split('#').length === 2) {
        text = mod.name.replace('#', '(' + tier.min + '-' + tier.max + ')')
      }
      if (!text || text.includes('[]')) continue
      patterns.push({ mod, tier, lines: text.split('\n').map(pattern) })
    }
  }
  const multi = patterns.filter((p) => p.lines.length > 1)
  return function read(block: Block): { affixes: Affix[]; unresolved: string[]; unknown: number } {
    const { lines, header } = block
    const observations = lines.map((line) => observe(line))
    const affixes: Affix[] = []
    const unresolved: string[] = []
    if (header) {
      const info = headerLabels(header)
      const prefix = /\b(?:prefix|prefixo)\b/.test(info)
      const suffix = /\b(?:suffix|sufixo)\b/.test(info)
      const tier = /\b(?:tier|nivel|grau|categoria)\s*:?\s*(\d+)\b|\bt(\d+)\b/.exec(info)
      const name = label(header).match(/["“]([^"”]+)["”]/)?.[1]
      const english = /\b(?:prefix|suffix) modifier\b/.test(info)
      const unknown = prefix || suffix ? 1 : 0
      const special =
        /\b(?:enchant\w*|encantamento|crafted|fabricad[oa]|corrupted|corrompid[oa]|unique|unic[oa])\b/.test(
          info,
        )
      const origin = evidence(lines, info)
      const id = /\b(?:id|tierid)\s*:\s*([^\s,;}]+)/.exec(info)?.[1]
      const options = patterns.filter((p) => {
        if (
          !compatible(p, origin, essences) ||
          (id && label(p.tier.id) !== id && label(p.mod.id) !== id)
        )
          return false
        if (
          special ||
          (!prefix && !suffix && !tier && !id && origin === 'unknown') ||
          p.lines.length !== lines.length
        )
          return false
        if ((prefix && p.mod.side !== 'prefix') || (suffix && p.mod.side !== 'suffix')) return false
        if (tier && p.tier.tier !== Number(tier[1] ?? tier[2])) return false
        if (
          english &&
          name &&
          'affix' in p.tier &&
          typeof p.tier.affix === 'string' &&
          label(p.tier.affix) !== name
        )
          return false
        return observations.every((o, i) => accepts(o, p, i))
      })
      if (options.length !== 1) return { affixes, unresolved: [header, ...lines], unknown }
      const fractured = /\b(?:fractured|fraturad[oa])\b/.test(info) || lines.some(isFractured)
      affixes.push(asAffix(options[0], observations, fractured, origin!, [header, ...lines].join('\n')))
    } else {
      // Sem cabeçalhos, duas linhas podem representar um só afixo híbrido.
      // A ordem visual das estatísticas pode ser diferente da ordem no catálogo.
      const ambiguous = new Set<number>()
      for (const p of multi) {
        const matches = p.lines.map((_, n) =>
          observations.flatMap((o, i) => (accepts(o, p, n) ? [i] : [])),
        )
        if (matches.every((indices) => indices.length > 0))
          for (const i of matches.flat()) ambiguous.add(i)
      }
      for (const [i, observed] of observations.entries()) {
        const origin = evidence([lines[i]])
        const options = patterns.filter(
          (p) => compatible(p, origin, essences) && p.lines.length === 1 && accepts(observed, p, 0),
        )
        if (ambiguous.has(i) || options.length !== 1) unresolved.push(lines[i])
        else affixes.push(asAffix(options[0], [observed], isFractured(lines[i]), origin!, lines[i]))
      }
    }
    return { affixes, unresolved, unknown: 0 }
  }
}

export function isFractured(text: string) {
  return /\((?:fractured|fraturad[oa])\)/.test(label(text))
}
