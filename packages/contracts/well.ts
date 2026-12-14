import { z } from 'zod'
import { itemSchema, planSchema } from './schema.js'
import { desecrate, validateWell, wellCandidates } from '../crafting-engine/desecration.js'
import { achieved, contextFor, matches, properties, validateItem } from '../crafting-engine/targets.js'
import type { Catalog, Item } from '../domain/index.js'

export const wellSchema = z.strictObject({
  request: planSchema,
  options: itemSchema.shape.wellOptions,
  fee: itemSchema.shape.wellFee,
  choice: z.number().int().min(0).max(2).optional(),
})

/** Os três resultados vêm da observação. A confirmação usa a transição do motor. */
export function observeWell(input: unknown, catalog: Catalog) {
  const { request, options, fee, choice } = wellSchema.parse(input)
  const current = request.item
  if (!current || (current.desecration !== 'hidden' && current.desecration !== 'offered'))
    throw new Error('O Well exige uma linha oculta ou três ofertas já registradas.')
  const errors = [...validateItem(current, catalog), ...validateWell(current, catalog)]
  if (errors.length) throw new Error(errors.join(' '))
  const base = catalog.bases.find((b) => b.id === current.baseId)!
  const ctx = contextFor(base, catalog, request)
  if (
    current.classId !== request.classId ||
    (request.baseId && request.baseId !== current.baseId) ||
    request.goals.some((g) => !ctx.modifiers.has(g.id) && !properties.has(g.id))
  )
    throw new Error('Meta incompatível com a base.')
  if (current.desecration === 'hidden' && !options && choice == null && fee == null) {
    const candidates = wellCandidates(current, catalog)
    if (!candidates.length) throw new Error('Sem opções verificáveis para este item, nível e lado.')
    return { candidates }
  }
  if (current.desecration === 'offered' && (options || fee != null))
    throw new Error('As ofertas registradas e o custo de confirmação não podem ser substituídos.')
  const { unknownAffixes: _, ...prior } = current
  const item: Item =
    current.desecration === 'offered'
      ? current
      : {
          ...prior,
          desecration: 'offered',
          wellOptions: options,
          wellFee: fee,
        }
  const invalid = [...validateItem(item, catalog), ...validateWell(item, catalog)]
  if (invalid.length) throw new Error(invalid.join(' '))
  const moves = desecrate(item, ctx, () => {})
  if (moves.length !== 3) throw new Error('Não foi possível verificar as três ofertas.')
  const summary = moves.map((move) => {
    const after = move.outcomes[0]!.item!
    return {
      label: move.outcomes[0]!.label,
      matches: request.goals.map((g) => matches(after, g, ctx)),
      complete: achieved(after, ctx),
    }
  })
  if (choice == null) return { item, options: summary }
  const cost = item.wellFee!
  if (request.objective === 'chance' && cost > request.budget + 1e-10)
    throw new Error('O saldo não cobre a confirmação no Well of Souls.')
  return {
    ...summary[choice]!,
    item: moves[choice]!.outcomes[0]!.item!,
    remaining: Math.max(0, request.budget - cost),
    cost,
  }
}
