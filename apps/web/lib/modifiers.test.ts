import { expect, test } from 'vitest'
import { lineLabel, searchRows, searchTargets } from './modifiers'
import { readFileSync } from 'node:fs'
import type { Modifier } from './types'
const catalog = JSON.parse(
  readFileSync(new URL('../../../data/current/catalog.json', import.meta.url), 'utf8'),
) as { modifiers: Modifier[] }
const rows = catalog.modifiers
  .filter((m) => m.classIds.includes('Sceptre'))
  .map((mod) => ({ name: mod.name, id: mod.id, mod }))
const find = (q: string) => searchTargets(rows, q).map((t) => t.name)
test.each(['min lev', 'lev min', 'ion skil', '+3 minion'])('Minion Skills por %s', (q) => {
  expect(find(q)).toContain('+# to Level of all Minion Skills')
})
test('todos os fragmentos na mesma linha', () => {
  expect(find('dam pres all')).toContain('Allies in your Presence deal #% increased Damage')
  expect(find('spir inc')).toContain('#% increased Spirit')
  expect(find('SpÍr,   mana')).toEqual(['#% increased Spirit · +# to maximum Mana'])
  expect(find('spir xyz')).toEqual([])
  expect(find('spir %')).toContain('#% increased Spirit')
  expect(find('  ')).toEqual(rows.map((r) => r.name))
})
test('ordena exato, frase e fragmentos com empate estável', () => {
  const rows = ['céu e mar', 'mar céu', 'o céu mar', 'céu mar']
  expect(searchRows(rows, 'ceu mar', (r) => [r])).toEqual([rows[3], rows[2], rows[0], rows[1]])
  expect(searchRows(['+3', '3%', '3'], '+3', (r) => [r])).toEqual(['+3'])
  expect(searchRows(rows, '[.*](céu)', (r) => [r])).toEqual(rows)
})
test('origem, lado e fratura independentes', () => {
  expect(lineLabel({ id: 'old', fractured: true }, 'prefix')).toBe(
    'Explícito · Prefixo · Origem desconhecida · Fraturado',
  )
  expect(lineLabel({ id: 'well', origin: 'desecration' }, 'suffix')).toBe(
    'Explícito · Sufixo · Desecration',
  )
})
