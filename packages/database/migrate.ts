import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import postgres from 'postgres'

export async function migrate(url = process.env.DATABASE_URL) {
  if (!url) throw new Error('Defina DATABASE_URL para aplicar as migrações.')
  const sql = postgres(url, { max: 1, connect_timeout: 5 })
  try {
    const root = new URL('./migrations/', import.meta.url)
    const filenames = (await readdir(root)).filter((file) => /^\d+.*\.sql$/.test(file)).sort()
    await sql.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(hashtext('poe2calc:migrate'))`
      await tx`CREATE TABLE IF NOT EXISTS migrations (
        name text PRIMARY KEY, digest text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
      )`
      for (const filename of filenames) {
        const source = await readFile(new URL(filename, root), 'utf8')
        const digest = createHash('sha256').update(source).digest('hex')
        const [existing] = await tx`SELECT digest FROM migrations WHERE name=${filename}`
        if (existing) {
          if (existing.digest !== digest)
            throw new Error(`Migração já aplicada foi alterada: ${filename}`)
          continue
        }
        // Somente arquivos SQL locais versionados, nunca dados de uma requisição.
        await tx.unsafe(source).simple()
        await tx`INSERT INTO migrations (name,digest) VALUES(${filename},${digest})`
      }
    })
  } finally {
    await sql.end()
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await migrate()
