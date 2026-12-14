import { pgTable, text, timestamp, uuid, jsonb, index, primaryKey } from 'drizzle-orm/pg-core'

const created = () => timestamp('created_at', { withTimezone: true }).defaultNow().notNull()

// Digest inclui as regras e o catálogo. Revisões anteriores nunca servem a busca ativa.
export const versions = pgTable('game_versions', {
  digest: text('digest').primaryKey(),
  details: jsonb('details').notNull(),
  created: created(),
})

export const entries = pgTable(
  'catalog_entries',
  {
    digest: text('digest')
      .notNull()
      .references(() => versions.digest),
    kind: text('kind').notNull(),
    id: text('id').notNull(),
    details: jsonb('details').notNull(),
  },
  (t) => [primaryKey({ columns: [t.digest, t.kind, t.id] })],
)

export const quotes = pgTable(
  'market_snapshots',
  {
    id: text('id').primaryKey(),
    digest: text('digest')
      .notNull()
      .references(() => versions.digest),
    created: created(),
    details: jsonb('details').notNull(),
  },
  (t) => [index('market_by_time').on(t.digest, t.created)],
)

export const plans = pgTable(
  'planning_results',
  {
    id: uuid('id').primaryKey(),
    digest: text('digest')
      .notNull()
      .references(() => versions.digest),
    created: created(),
    expires: timestamp('expires_at', { withTimezone: true }).notNull(),
    request: jsonb('request').notNull(),
    result: jsonb('result').notNull(),
  },
  (t) => [index('plan_expiry').on(t.expires)],
)

export const recipes = pgTable(
  'recipes',
  {
    id: text('id').primaryKey(),
    plan: uuid('plan_id')
      .notNull()
      .references(() => plans.id, { onDelete: 'cascade' }),
  },
  (t) => [index('recipe_by_plan').on(t.plan)],
)
