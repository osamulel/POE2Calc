import { createHash } from 'node:crypto'
import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { entries, plans, quotes, recipes, versions } from './schema.js'

export type StoredResult = { recipes: { id: string }[] }
export type CatalogRecord = { kind: string; id: string; details: unknown }

// O backend continua autônomo durante desenvolvimento sem banco configurado.
// Com URL configurada, falhas são propagadas e a prontidão fica negativa.
export function archive(url: string | undefined, digest: string) {
  if (!url) return undefined
  const pool = postgres(url, {
    max: 4,
    connect_timeout: 5,
    idle_timeout: 30,
    connection: { statement_timeout: 15000 },
  })
  const db = drizzle(pool)
  let lastQuote: string | undefined

  async function sweep() {
    await db.delete(plans).where(lt(plans.expires, sql`now()`))
  }
  return {
    async catalog(details: unknown, list: () => Iterable<CatalogRecord>) {
      await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(versions)
          .values({ digest, details })
          .onConflictDoNothing()
          .returning()
        if (!inserted.length) return
        const batch = []
        for (const row of list()) {
          batch.push({ digest, ...row })
          if (batch.length === 300) {
            await tx.insert(entries).values(batch)
            batch.length = 0
          }
        }
        if (batch.length) await tx.insert(entries).values(batch)
      })
      await sweep()
    },
    async prices(details: unknown) {
      const { patch, league, updatedAt, snapshotId } = details as Record<string, unknown>
      if (!updatedAt || snapshotId == null) return
      const id = createHash('sha256')
        .update(digest)
        .update(JSON.stringify([patch, league, updatedAt, snapshotId]))
        .digest('hex')
      if (id === lastQuote) return
      await db.insert(quotes).values({ id, digest, details }).onConflictDoNothing()
      lastQuote = id
    },
    async save(id: string, request: unknown, result: StoredResult, ttl: number) {
      await db.transaction(async (tx) => {
        const expires = new Date(Date.now() + ttl * 1000)
        // Reprocessamento idempotente após perda da conexão com o Redis.
        await tx
          .insert(plans)
          .values({ id, digest, expires, request, result })
          .onConflictDoUpdate({ target: plans.id, set: { result, expires } })
        await tx.delete(recipes).where(eq(recipes.plan, id))
        if (result.recipes.length)
          await tx.insert(recipes).values(result.recipes.map((r) => ({ id: r.id, plan: id })))
      })
    },
    async load(id: string, byRecipe = false) {
      const lookup = byRecipe
        ? eq(plans.id, db.select({ plan: recipes.plan }).from(recipes).where(eq(recipes.id, id)))
        : eq(plans.id, id)
      const [row] = await db
        .select({ result: plans.result })
        .from(plans)
        .where(and(lookup, eq(plans.digest, digest), gt(plans.expires, sql`now()`)))
      return row?.result as StoredResult | undefined
    },
    sweep,
    async ping() {
      await db.execute(sql`select 1 from game_versions limit 1`)
    },
    close: () => pool.end(),
  }
}
export type Archive = ReturnType<typeof archive>
