import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { evidence, verifyGroup, vocabulary } from './qa-matrix.js'
const active: { id: string; family: string }[] = JSON.parse(
  readFileSync(new URL('../../data/reference/actions.json', import.meta.url), 'utf8'),
)
const cases = evidence()
it.each(vocabulary)(
  'disponibilidade, estado, ação, compra e alvo final — %s',
  (family) => {
    const { rows } = verifyGroup(family)
    const ids = new Set(active.filter((row) => row.family === family).map((row) => row.id))
    expect(rows.length).toBeGreaterThan(0)
    expect(rows).toEqual(cases.filter((row) => ids.has(row.actionId)))
  },
  60_000,
)

it('todos os casos estão ligados às famílias examinadas', () => {
  const ids = new Set(active.filter((row) => vocabulary.includes(row.family)).map((row) => row.id))
  expect(cases.filter((row) => !ids.has(row.actionId))).toEqual([])
})
