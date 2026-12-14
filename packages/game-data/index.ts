import { existsSync, readFileSync } from 'node:fs'
import type { Catalog } from '../domain/index.js'
import { catalogSchema, weightSchema } from './schema.js'

function json(path: string): unknown {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
}

const snapshot = catalogSchema.parse(json('../../data/current/catalog.json'))
const version = json('../../data/reference/version.json') as {
  patch: string
  league: string
  status: string
}
if (
  version.status !== 'CONFIRMED' ||
  snapshot.meta.patch !== version.patch ||
  snapshot.meta.league !== version.league
) {
  throw new Error('Catálogo incompatível com a versão ou liga em uso')
}
const { classes, bases, modifiers, meta } = snapshot
const weightsPath = '../../data/reference/weights.json'
const estimates = existsSync(new URL(weightsPath, import.meta.url))
  ? weightSchema.parse(json(weightsPath))
  : undefined
const compatibleEstimates =
  estimates &&
  estimates.patch === meta.patch &&
  estimates.league === meta.league &&
  estimates.build === meta.build &&
  estimates.sourceHash === meta.sourceHash
    ? estimates
    : undefined
const catalog: Catalog & { essences: typeof snapshot.essences } = {
  classes,
  bases,
  modifiers,
  essences: snapshot.essences,
  estimates: compatibleEstimates,
}

/** Read-only, process-wide snapshot, loaded outside planning loops. */
export function getCatalog(): Catalog {
  return catalog
}
export const essences = snapshot.essences
export const catalogVersion = meta

const reference = '../../data/reference/actions.json'
const actionRows = (existsSync(new URL(reference, import.meta.url)) ? json(reference) : []) as {
  family: string
  availability: 'available' | 'unknown' | 'unavailable'
}[]
const tiers = new Map(modifiers.flatMap((m) => m.tiers.map((t) => [t.id, t] as const)))
const reportPath = '../../data/normalized/coverage.json'
const report = existsSync(new URL(reportPath, import.meta.url))
  ? (json(reportPath) as {
      patch: string
      bases: number
      actions: number
      actionsByStage: { tutorial: number; verified: number }
      pairsByStage: { verified: number }
    })
  : undefined
const coverage = {
  evidence:
    report &&
    report.patch === meta.patch &&
    report.bases === bases.length &&
    report.actions === actionRows.length
      ? {
          tutorial: report.actionsByStage.tutorial,
          verified: report.actionsByStage.verified,
          verifiedPairs: report.pairsByStage.verified,
        }
      : null,
  ...meta,
  incomplete: true,
  classes: classes.length,
  bases: bases.length,
  modifiers: modifiers.length,
  tiers: tiers.size,
  unknownWeights: [...tiers.values()].filter((t) => t.weight === null).length,
  weightEstimates: {
    bases: Object.keys(compatibleEstimates?.basePools ?? {}).length,
    pools: Object.keys(compatibleEstimates?.pools ?? {}).length,
    tiers: new Set(
      Object.values(compatibleEstimates?.pools ?? {}).flatMap((p) => Object.keys(p.weights)),
    ).size,
    collectedAt: compatibleEstimates?.collectedAt ?? null,
  },
  essences: essences.length,
  actions: actionRows.length,
  families: new Set(actionRows.map((a) => a.family)).size,
  excludedActions: actionRows.filter((a) => a.availability === 'unavailable').length,
  unknownActions: actionRows.filter((a) => a.availability === 'unknown').length,
}
export function getCoverage() {
  return { ...coverage }
}
