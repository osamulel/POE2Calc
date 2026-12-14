import { z } from 'zod'
import { validGoalFields } from '../domain/index.js'
import type { PlanRequest, Item } from '../domain/index.js'

const key = z
  .string()
  .trim()
  .min(1)
  .max(600)
  .refine((s) => !Object.hasOwn(Object.prototype, s), 'Chave reservada')
const count = z.number().int().nonnegative().max(1e7)
const price = z.number().nonnegative().max(1e9)
const level = z.number().int().min(1).max(100)
const origin = z.enum(['natural', 'essence', 'desecration', 'unknown']).optional()
const rawText = z.string().max(65536).optional()
const lines = z.array(z.string().min(1).max(1024)).max(400).optional()
const affix = z.strictObject({
  origin,
  rawText,
  values: z.array(z.number()).min(1).max(128).optional(),
  id: key,
  tier: level.optional(),
  tierId: key.optional(),
  value: z.number().optional(),
  fractured: z.boolean().optional(),
  rolls: z
    .array(
      z.strictObject({
        tierId: key,
        min: z.number().nullable(),
        max: z.number().nullable(),
      }),
    )
    .min(1)
    .max(100)
    .optional(),
})
export const itemSchema = z.strictObject({
  baseId: key,
  classId: key,
  rarity: z.enum(['normal', 'magic', 'rare', 'unique']),
  ilvl: level.optional(),
  quality: count.max(100).optional(),
  sockets: count.max(20).optional(),
  gemLevel: level.optional(),
  identification: z.enum(['identified', 'unidentified', 'inspect']).optional(),
  reshapeGold: count.min(1).optional(),
  unboundConfirmed: z.boolean().optional(),
  affixes: z.array(affix).max(24),
  corrupted: z.boolean().optional(),
  mirrored: z.boolean().optional(),
  twiceCorrupted: z.boolean().optional(),
  fractured: z.boolean().optional(),
  desecration: z.enum(['none', 'hidden', 'offered', 'revealed']).optional(),
  rawText,
  unresolved: lines,
  displayedProperties: lines,
  enchantments: lines,
  desecrationSide: z.enum(['prefix', 'suffix']).optional(),
  desecrationMinLevel: count.max(100).optional(),
  wellOptions: z.array(affix).length(3).optional(),
  wellFee: price.optional(),
  sanctified: z.boolean().optional(),
  grantedSkillLevel: level.optional(),
  encounter: key.optional(),
  allocation: key.optional(),
  qualityType: key.optional(),
  name: key.optional(),
  unknownAffixes: count.max(24).optional(),
  implicits: z.array(key).max(16).optional(),
  socketed: z.array(key).max(20).optional(),
}) satisfies z.ZodType<Item>
const goal = z
  .strictObject({
    id: key,
    origin,
    fractured: z.boolean().optional(),
    mode: z.enum(['required', 'optional', 'forbidden']),
    min: z.number().optional(),
    max: z.number().optional(),
    tier: level.optional(),
    exactTier: z.boolean().optional(),
    value: key.optional(),
    group: key.optional(),
  })
  .refine((g) => g.min == null || g.max == null || g.min <= g.max, 'O mínimo ultrapassa o máximo.')
  .refine((g) => !g.exactTier || g.tier !== undefined, 'Escolha um tier exato.')
  .refine(
    validGoalFields,
    'Use um intervalo para propriedades numéricas, uma opção para categorias e tiers apenas para modificadores.',
  )
export const planSchema = z
  .strictObject({
    classId: key,
    baseId: key.optional(),
    maxStates: count.min(2).max(440).optional(),
    baseLevel: level.optional(),
    naturalRolls: z.boolean().optional(),
    recoverRegal: z.boolean().optional(),
    weightOverrides: z
      .record(key, z.number().positive().min(0.000001).max(1e9))
      .refine((entries) => Object.keys(entries).length <= 500, 'Máximo de 500 pesos por base.')
      .optional(),
    item: itemSchema.optional(),
    goals: z.array(goal).min(1).max(24),
    groups: z.record(key, count.min(1).max(24)).optional(),
    objective: z.enum(['cost', 'chance']),
    budget: price,
    prices: z.record(key, price).default({}),
    owned: z.record(key, count).default({}),
    qualityPerUse: count.min(1).max(20).optional(),
    starts: z
      .array(
        z.strictObject({
          item: itemSchema.refine(
            (i) => i.desecration !== 'offered' && !i.wellFee && !i.wellOptions,
            'Uma oferta de compra não pode incluir uma escolha pendente no Well.',
          ),
          price,
        }),
      )
      .max(24)
      .optional(),
  })
  .refine(
    (r) => !r.weightOverrides || !!r.baseId,
    'Selecione uma base específica para usar pesos manuais.',
  )
  .refine(
    (r) => !r.item || (r.item.classId === r.classId && (!r.baseId || r.item.baseId === r.baseId)),
    'O item importado pertence a outra classe ou base.',
  )
  .refine(
    (r) =>
      Object.entries(r.groups ?? {}).every(
        ([group, need]) =>
          r.goals.filter((g) => g.group === group && g.mode === 'required').length >= need,
      ),
    'O grupo exige mais condições do que as selecionadas.',
  )
  .refine(
    (r) => r.goals.every((g) => !g.group || (g.mode === 'required' && r.groups?.[g.group])),
    'O grupo precisa de um mínimo e aceita só condições obrigatórias.',
  ) satisfies z.ZodType<PlanRequest>
export const listSchema = z.object({
  q: z.string().max(300).optional(),
  classId: key.optional(),
  baseId: key.optional(),
  offset: z.coerce.number().int().nonnegative().default(0),
  limit: z.coerce.number().int().min(1).max(1000).default(100),
})
export const actionSchema = z.object({
  request: planSchema,
  stateId: key.optional(),
  actionId: key,
  seed: z.number().int().default(1),
})
