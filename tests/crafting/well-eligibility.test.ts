import { it, expect } from 'vitest'
import { measureWell } from '../../packages/contracts/well.js'
import { getCatalog, catalogVersion } from '../../packages/game-data/index.js'
import type { Item, PlanRequest, Modifier } from '../../packages/domain/index.js'
import { desecrate, wellCandidates, validateWell } from '../../packages/crafting-engine/desecration.js'
import { contextFor, achieved, affixCount, sideCount } from '../../packages/crafting-engine/targets.js'
import { permitted } from '../../packages/crafting-engine/evidence.js'

const catalog = getCatalog()
const supplies = new Set(catalog.bases.map((b) => b.name))
const base = catalog.bases.find((b) => b.name === 'Rattling Sceptre')!
const mods = catalog.modifiers.filter((m) => m.classIds.includes(base.classId))
const spirit = mods.find((m) => m.name === '#% increased Spirit')!
const minions = mods.find((m) => m.name.includes('Minion Skills'))!
const allies = mods.find((m) => m.name === 'Allies in your Presence deal #% increased Damage')!
function line(m: Modifier, tier: number, value?: number) {
  const t = m.tiers.find((t) => t.tier === tier)!
  return { id: m.id, tierId: t.id, tier, value: value ?? t.min ?? undefined }
}
const rare: Item = {
  classId: base.classId,
  baseId: base.id,
  rarity: 'rare',
  ilvl: 60,
  affixes: [line(minions, 2), line(allies, 3)],
}
const request: PlanRequest = {
  classId: base.classId,
  prices: {},
  owned: {},
  objective: 'chance',
  budget: 40,
  goals: [
    { id: minions.id, mode: 'required', min: 3 },
    { id: allies.id, mode: 'required', min: 75 },
    { id: spirit.id, mode: 'required', min: 40 },
  ],
}
const ctx = contextFor(base, catalog, request)
const apply = (item: Item, goals = request.goals) =>
  desecrate(item, { ...ctx, request: { ...request, goals } }, () => {})
const hidden = apply(rare).find((a) => a.id.startsWith('preserved-'))!.outcomes[0]!.item!
const candidates = wellCandidates(hidden, catalog)
const hybrid = candidates.find((m) => m.name.includes('Spirit ·'))!
const mana = candidates.find((m) => m.name === '+# to maximum Mana')!
const offered: Item = {
  ...hidden,
  desecration: 'offered',
  unknownAffixes: undefined,
  wellFee: 0,
  wellOptions: [line(spirit, 5, 40), line(hybrid, 2), line(mana, mana.tiers[0]!.tier!)],
}

it('verifica os cortes, o lado reservado e os recursos sem inferir a oferta', () => {
  const actions = apply(rare)
  expect(actions.map((a) => a.ingredients[1]?.name).sort()).toEqual([
    'Ancient Jawbone',
    'Gnawed Jawbone',
    'Preserved Jawbone',
  ])
  for (const a of actions) {
    expect(permitted(a, base.classId, supplies, () => {})).toBe(true)
    expect(a.ingredients[0]?.name).toBe('Omen of Sinistral Necromancy')
    const h = a.outcomes[0]!.item!
    expect(sideCount(h, ctx, 'prefix')).toBe(3)
    expect(affixCount(h)).toBe(3)
    const pool = wellCandidates(h, catalog)
    expect(pool.every((m) => m.side === 'prefix' && m.tiers.every((t) => t.weight === null))).toBe(true)
    expect(pool.find((m) => m.id === spirit.id)?.tiers.map((t) => t.tier)).toEqual(
      a.id.startsWith('ancient') ? [3, 4] : [3, 4, 5, 6, 7, 8],
    )
  }
  expect(apply({ ...rare, ilvl: 65 }).length).toBe(2)
  expect(apply({ ...rare, ilvl: undefined })).toEqual([])
  expect(apply({ ...rare, affixes: rare.affixes.slice(0, 1) })).toEqual([])
  expect(apply(rare, [{ id: spirit.id, mode: 'required', origin: 'natural' }])).toEqual([])
  expect(apply({ ...rare, affixes: [...rare.affixes, line(hybrid, 2)] })).toEqual([])
  expect(apply({ ...rare, corrupted: true })).toEqual([])
  expect(apply(hidden)).toEqual([])
})

it('só 40% puro completa as três metas e cada escolha substitui uma única vaga', () => {
  expect(validateWell(offered, catalog)).toEqual([])
  const options = apply(offered)
  expect(options.length).toBe(3)
  for (const [i, a] of options.entries()) {
    const r = a.outcomes[0]!.item!
    expect(achieved(r, ctx)).toBe(i === 0)
    expect(r.affixes.slice(0, 2)).toEqual(rare.affixes)
    expect(r.affixes[2]?.origin).toBe('desecration')
    expect(sideCount(r, ctx, 'prefix')).toBe(3)
    expect(affixCount(r)).toBe(3)
    expect(apply(r)).toEqual([])
  }
  const low = { ...offered, wellOptions: [line(spirit, 5, 39), ...offered.wellOptions!.slice(1)] }
  expect(apply(low).map((a) => achieved(a.outcomes[0]!.item!, ctx))).toEqual([false, false, false])
  const none = {
    ...offered,
    wellOptions: candidates
      .filter((m) => !m.name.includes('Spirit'))
      .slice(0, 3)
      .map((m) => line(m, m.tiers[0]!.tier!)),
  }
  expect(apply(none).map((a) => achieved(a.outcomes[0]!.item!, ctx))).toEqual([false, false, false])
  for (const patch of [
    { desecrationSide: 'suffix' as const },
    { desecrationMinLevel: 40 },
    { wellOptions: [line(spirit, 1), ...offered.wellOptions!.slice(1)] },
    { wellOptions: [line(allies, 3), ...offered.wellOptions!.slice(1)] },
  ]) {
    expect(validateWell({ ...offered, ...patch }, catalog).length).toBeGreaterThan(0)
    expect(apply({ ...offered, ...patch })).toEqual([])
  }
})
it.each([
  ['Crude Bow', 'Jawbone'],
  ['Rough Greaves', 'Rib'],
] as const)('só precisa de vaga no lado de Dextral em %s', (name, material) => {
  const base = catalog.bases.find((b) => b.name === name)!
  const local = contextFor(base, catalog, { ...request, classId: base.classId, goals: [] })
  function lines(side: string) {
    return [...local.modifiers.values()]
      .filter((m) => m.source === 'natural' && m.side === side && !m.baseIds)
      .flatMap((m) => {
        const t = m.tiers.find((t) => t.level <= 60 && t.min != null && t.tier != null)
        return t ? [line(m, t.tier!)] : []
      })
  }
  const affixes = lines('prefix').slice(0, 3)
  const options = lines('suffix')
  expect(affixes).toHaveLength(3)
  const item: Item = { ...rare, baseId: base.id, classId: base.classId, affixes }
  local.request.goals = [{ id: options[0]!.id, mode: 'required' }]
  const actions = desecrate(item, local, () => {})
  expect(actions.map((a) => a.name).sort()).toEqual(
    ['Ancient', 'Gnawed', 'Preserved'].map((s) => 'Omen of Dextral Necromancy + ' + s + ' ' + material),
  )
  const h = actions.find((a) => a.name.includes('Preserved'))!.outcomes[0]!.item!
  expect(h.desecrationSide).toBe('suffix')
  const offer: Item = {
    ...h,
    desecration: 'offered',
    unknownAffixes: undefined,
    wellFee: 0,
    wellOptions: options.slice(0, 3),
  }
  const actionId = actions.find((a) => a.name.includes('Preserved'))!.id
  const { patch } = catalogVersion
  const observations = Array.from({ length: 30 }, (_, i) => ({
    id: String(i),
    patch,
    actionId,
    firstReveal: true,
    item: { ...offer, wellOptions: i < 9 ? offer.wellOptions : options.slice(1, 4) },
  }))
  expect(
    measureWell(
      { request: { ...local.request, baseId: base.id, item: h }, actionId, observations },
      catalog,
      patch,
    ),
  ).toMatchObject({ hits: 9, attempts: 30, probability: 0.3 })
  expect(desecrate(offer, local, () => {}).map((a) => achieved(a.outcomes[0]!.item!, local))).toEqual([
    true,
    false,
    false,
  ])
  expect(
    desecrate({ ...item, affixes: [...affixes.slice(0, 1), ...options.slice(1, 4)] }, local, () => {}),
  ).toEqual([])
})
