import rows from '../../data/reference/actions.json' with { type: 'json' }
import type { Report, Transition } from './types.js'

const available = new Set<string>()
const classes = new Map<string, Set<string>>()
const denied = new Map<string, string>()
for (const row of rows) {
  if (row.family === 'reforge') continue
  if (row.availability === 'available') {
    available.add(row.name)
    const set = classes.get(row.name) ?? new Set<string>()
    for (const id of row.classIds) set.add(id)
    classes.set(row.name, set)
  } else denied.set(row.name, row.reason)
}
export function orbVariants(basic: string, classId: string) {
  return rows.flatMap((row) => {
    if (
      row.family !== 'affixes' ||
      row.availability !== 'available' ||
      !row.classIds.includes(classId) ||
      row.minimumModifierLevel == null ||
      !['Greater ' + basic, 'Perfect ' + basic].includes(row.name)
    )
      return []
    return [{ name: row.name, threshold: row.minimumModifierLevel }]
  })
}
export function estimateFor(name: string) {
  const estimate = rows.find(
    (row) => row.name === name && row.availability === 'available' && row.distribution === 'estimated',
  )?.estimate
  return estimate?.status === 'ESTIMATED' ? estimate : undefined
}
export function knownResource(name: string, classId?: string) {
  return available.has(name) && (!classId || classes.get(name)?.has(classId) === true)
}
export function permitted(action: Transition, classId: string, supplies: Set<string>, report: Report) {
  if (action.family === 'Aquisição') return true
  if (action.family === 'Reshape Gems')
    return (
      knownResource('Reshape Gems', classId) &&
      supplies.has('Gold') &&
      action.ingredients.length === 1 &&
      action.ingredients[0]?.name === 'Gold'
    )
  if (action.family === 'Well of Souls')
    return (
      action.ingredients.length === 0 ||
      (action.ingredients.length === 1 &&
        action.ingredients[0]?.id === 'well-confirmation' &&
        Number.isFinite(action.ingredients[0].price) &&
        action.ingredients[0].price! >= 0)
    )
  for (const ingredient of action.ingredients) {
    const name = ingredient.name
    if (
      !supplies.has(name) ||
      (!available.has(name) && !['Reforja', 'Combinação'].includes(action.family))
    ) {
      const reason = denied.get(name) ?? 'Recurso ausente do inventário validado.'
      report(action.family, 'missing-data', reason, name)
      return false
    }
    if (
      !['Reforja', 'Instilação', 'Combinação'].includes(action.family) &&
      !action.id.startsWith('forge-') &&
      !action.id.startsWith('combine-') &&
      !classes.get(name)?.has(classId)
    ) {
      report(action.family, 'rule', 'A classe não consta no escopo verificado do recurso.', name)
      return false
    }
  }
  return true
}
export function logCoverage(classId: string, report: Report) {
  const gaps = new Map<string, Set<string>>()
  const supported = new Set([
    'augments',
    'gem-sockets',
    'augment-sockets',
    'copy',
    'reforge',
    'instilling',
    'conversion',
    'quality',
    'sagas',
  ])
  const partial = new Set([
    'Perfect Flux',
    "Gemcutter's Prism",
    'Orb of Transmutation',
    'Orb of Augmentation',
    'Exalted Orb',
    'Omen of Greater Exaltation',
    'Omen of Sinistral Exaltation',
    'Omen of Dextral Exaltation',
    'Fracturing Orb',
    'Regal Orb',
    'Orb of Alchemy',
    'Orb of Annulment',
    'Omen of Sinistral Annulment',
    'Omen of Dextral Annulment',
    'Vaal Orb',
    "Architect's Orb",
    'Crystallised Corruption',
    'Omen of Sinistral Necromancy',
    'Omen of Dextral Necromancy',
    ...rows
      .filter((r) => r.family === 'desecration' && /^(Ancient|Gnawed) /.test(r.name))
      .map((r) => r.name),
    'Preserved Rib',
    'Preserved Collarbone',
    'Preserved Cranium',
    'Preserved Jawbone',
  ])
  for (const row of rows) {
    if (
      row.availability === 'unavailable' &&
      (row.classIds.includes(classId) || row.name === 'Omen of Recombination')
    ) {
      report(row.family, 'rule', row.reason, row.name)
    } else if (
      row.classIds.includes(classId) &&
      (row.availability !== 'available' ||
        (!supported.has(row.family) &&
          !partial.has(row.name.replace(/^(Greater|Perfect) /, '')) &&
          !partial.has(row.name)))
    ) {
      const missing = gaps.get(row.family) ?? new Set<string>()
      missing.add(row.name)
      gaps.set(row.family, missing)
    }
  }
  for (const [family, missing] of gaps)
    report(
      family,
      'missing-data',
      'Validação de disponibilidade, transição ou distribuição pendente em ' +
        missing.size +
        ' ação(ões), incluindo ' +
        [...missing].slice(0, 2).join(' e ') +
        '.',
    )
}
