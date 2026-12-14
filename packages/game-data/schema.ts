import { z } from 'zod'

const id = z.string().min(1)
const texts = z.array(id)
const level = z.int().nonnegative()
const tier = z.looseObject({
  id,
  tier: z.int().positive().nullable(),
  level,
  min: z.number().nullable(),
  max: z.number().nullable(),
  // Current release exposes eligibility flags, not selection weights.
  weight: z.null(),
  stats: z.array(z.looseObject({ id, min: z.number(), max: z.number() })),
  text: id,
})
export const catalogSchema = z.object({
  meta: z.object({
    patch: id,
    league: id,
    build: id,
    updatedAt: z.iso.datetime(),
    sourceHash: z.string().length(64),
  }),
  classes: z.array(z.object({ id, name: id })).nonempty(),
  bases: z
    .array(
      z.looseObject({
        id,
        classId: id,
        name: id,
        tags: texts,
        level: level.nullable(),
        implicits: texts,
        properties: z.record(id, z.unknown()),
        requirements: z.record(id, z.number()),
      }),
    )
    .nonempty(),
  modifiers: z
    .array(
      z.object({
        id,
        name: id,
        group: id,
        groups: texts,
        tags: texts,
        side: z.enum(['prefix', 'suffix', 'other']),
        source: z.enum(['natural', 'essence']),
        classIds: texts.nonempty(),
        baseIds: texts.nonempty().optional(),
        tiers: z.array(tier).nonempty(),
      }),
    )
    .nonempty(),
  essences: z.array(z.object({ id, name: id, tierLevel: level, mods: z.record(id, id) })),
})
