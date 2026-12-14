import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { exercise } from './coverage.js'

describe('Comprovação de ações por classe', () => {
  it('reconstitui as transições, otimiza e segue cada receita até o objetivo', () => {
    const snapshot = JSON.parse(
      readFileSync(new URL('./validated-engine.json', import.meta.url), 'utf8'),
    )
    expect(exercise()).toEqual(snapshot)
  }, 60000)
})
