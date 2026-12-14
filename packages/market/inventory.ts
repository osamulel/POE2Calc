import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { resourceId } from '../domain/index.js'
import version from '../../data/reference/version.json' with { type: 'json' }

export const inventory = z
  .array(
    z.object({
      patch: z.literal(version.patch),
      id: z.string(),
      name: z.string(),
      family: z.string(),
      availability: z.enum(['available', 'unavailable', 'unknown']),
      resourceIds: z.array(z.string()),
    }),
  )
  .parse(JSON.parse(readFileSync(new URL('../../data/reference/actions.json', import.meta.url), 'utf8')))

// Exclude the unavailable consumable itself, not all ingredients of an unavailable recipe.
export const unavailable = new Set(
  inventory
    .filter((action) => action.id.startsWith('use.') && action.availability === 'unavailable')
    .map((action) => resourceId(action.name)),
)
