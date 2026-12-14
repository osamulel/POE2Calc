import { catalystCapabilities } from './catalysts.js'
import type { Base, Catalog, Item, Modifier } from '../domain/index.js'
import passives from './passives.json' with { type: 'json' }
import bench from '../../data/reference/bench.json' with { type: 'json' }
import { canDesecrate } from './desecration.js'
import { physicalBase } from './physical.js'
import { knownResource } from './evidence.js'
import type { Capability } from './types.js'

export const allocations: Record<string, string[]> = passives
const passivesByName = Object.keys(allocations)
const armourClasses = [
  'Helmet',
  'Body Armour',
  'Gloves',
  'Boots',
  'Focus',
  'Buckler',
  'TowerShield',
  'CrestShield',
  'Targe',
]
const martialClasses = [
  'One Hand Mace',
  'One Hand Axe',
  'One Hand Sword',
  'Two Hand Mace',
  'Two Hand Axe',
  'Two Hand Sword',
  'Bow',
  'Crossbow',
  'Spear',
  'Dagger',
  'Warstaff',
  'Talisman',
  'Claw',
  'Flail',
]
const casters = ['Wand', 'Sceptre', 'Staff']
const accessories = ['Ring', 'Amulet', 'Belt']
const utility = ['ManaFlask', 'LifeFlask', 'UtilityFlask', 'Relic', 'TowerAugmentation']

export const bosses = ['Medved', 'Olroth', 'Uhtred', 'Vorana']
export function hasSkill(base: Base) {
  return (
    ['Wand', 'Sceptre', 'Staff'].includes(base.classId) &&
    Array.isArray(base.properties?.skills_granted) &&
    base.properties.skills_granted.length > 0
  )
}
export function doubleEligible(base: Base) {
  return isEquipment(base) || base.classId === 'Jewel' || isGem(base)
}
export function isGem(base: Base) {
  return ['Active Skill Gem', 'Meta Skill Gem'].includes(base.classId)
}
export function isArmour(base: Base) {
  return armourClasses.includes(base.classId)
}
export function isMartial(base: Base) {
  return martialClasses.includes(base.classId)
}
export function isEquipment(base: Base) {
  return (
    isArmour(base) ||
    isMartial(base) ||
    casters.includes(base.classId) ||
    accessories.includes(base.classId) ||
    base.classId === 'Quiver' ||
    base.classId === 'TrapTool'
  )
}
export function rareCapacity(base: Base) {
  if (isEquipment(base) || base.classId === 'Map') return 3
  if (base.classId === 'Jewel') return 2
  return 0
}
export function implicitOptions(base: Base) {
  return base.implicits.filter((line) => !line.includes('{variant:'))
}
export function limitFor(base: Base, side: 'prefix' | 'suffix') {
  const cap = rareCapacity(base)
  let extra = 0
  for (const line of implicitOptions(base)) {
    const match = /([+-]\d+) (Prefix|Suffix) Modifiers? allowed/i.exec(line)
    if (match && match[2]!.toLowerCase() === side) extra += Number(match[1])
  }
  return Math.max(0, cap + extra)
}
export function capacity(base: Base, item: Item, side: 'prefix' | 'suffix') {
  if (item.rarity === 'magic') return rareCapacity(base) > 0 || utility.includes(base.classId) ? 1 : 0
  if (item.rarity === 'rare') return limitFor(base, side)
  return 0
}
export function hasAffixPool(base: Base) {
  return rareCapacity(base) > 0 || utility.includes(base.classId)
}
export function canInstil(base: Base) {
  return base.classId === 'Amulet' && !['Distorted Amulet', 'Twisted Amulet'].includes(base.name)
}
export function inherentSockets(base: Base) {
  for (const line of implicitOptions(base)) {
    const match = /^Has (\d+) Sockets$/.exec(line)
    if (match) return Number(match[1])
    if (line.includes('gains bonuses from Socketed Items as though')) return 1
  }
  return 0
}
export function qualityLimit(base: Base) {
  const line = implicitOptions(base).find((text) => /to Maximum Quality/i.test(text))
  return 20 + Number(line?.match(/^\+(\d+)%/)?.[1] ?? 0)
}
export function socketLimit(base: Base) {
  if (base.implicits.includes('Bejewelled')) return 0
  const fixed = inherentSockets(base)
  if (fixed) return fixed
  if (implicitOptions(base).includes('+1 to maximum Sockets') && base.classId === 'One Hand Sword')
    return 2
  if (isGem(base)) return 5
  if (base.classId === 'Sceptre') return 1
  if (isArmour(base)) return base.classId === 'Body Armour' ? 2 : 1
  if (isMartial(base) || ['Wand', 'Staff'].includes(base.classId))
    return base.tags.includes('twohand') ||
      base.tags.includes('two_hand_weapon') ||
      [
        'Staff',
        'Warstaff',
        'Bow',
        'Crossbow',
        'Two Hand Mace',
        'Two Hand Sword',
        'Two Hand Axe',
      ].includes(base.classId)
      ? 2
      : 1
  return 0
}
export function qualityMaterial(base: Base): string | null {
  if (isGem(base)) return "Gemcutter's Prism"
  if (isArmour(base)) return "Armourer's Scrap"
  if (isMartial(base)) return "Blacksmith's Whetstone"
  if (casters.includes(base.classId)) return "Arcanist's Etcher"
  if (['ManaFlask', 'LifeFlask'].includes(base.classId)) return "Glassblower's Bauble"
  return null
}
export function compatible(mod: Modifier, base: Base) {
  return mod.classIds.includes(base.classId) && (!mod.baseIds?.length || mod.baseIds.includes(base.id))
}
export function indexModifiers(base: Base, catalog: Catalog) {
  return new Map(catalog.modifiers.filter((mod) => compatible(mod, base)).map((m) => [m.id, m]))
}
export function augmentFor(augment: Base, base: Base) {
  if (
    augment.classId !== 'SoulCore' ||
    !knownResource(augment.name, base.classId) ||
    augment.name.includes('Legacy') ||
    isGem(base) ||
    !socketLimit(base)
  )
    return false
  const categories = augment.properties?.augmentEffects
  if (!categories || typeof categories !== 'object') return false
  const keys = new Set(Object.keys(categories))
  if (keys.has(base.classId) || keys.has('All')) return true
  if (base.classId === 'Sceptre')
    return keys.has('Caster Weapon') || keys.has('Martial Or Caster Weapon')
  if (keys.has('Buckler or Targe') && ['Buckler', 'Targe'].includes(base.classId)) return true
  if (keys.has('Non-parrying Shields') && ['CrestShield', 'TowerShield'].includes(base.classId))
    return true
  if (keys.has('One Hand Mace or Quarterstaff') && ['One Hand Mace', 'Warstaff'].includes(base.classId))
    return true
  if (keys.has('Crossbow Bow or Spear') && ['Crossbow', 'Bow', 'Spear'].includes(base.classId))
    return true
  if (keys.has('Quarterstaff or Spear') && ['Warstaff', 'Spear'].includes(base.classId)) return true
  if (isArmour(base))
    return (
      keys.has('Armour') ||
      (['TowerShield', 'CrestShield', 'Targe'].includes(base.classId) && keys.has('Shield'))
    )
  if (isMartial(base))
    return (
      keys.has('Martial Weapon') ||
      keys.has('Martial Or Caster Weapon') ||
      keys.has('Martial Weapon Wand or Staff') ||
      (base.classId === 'Warstaff' && keys.has('Quarterstaff'))
    )
  return (
    ['Wand', 'Staff'].includes(base.classId) &&
    ['Caster Weapon', 'Martial Or Caster Weapon', 'Wand or Staff', 'Martial Weapon Wand or Staff'].some(
      (c) => keys.has(c),
    )
  )
}
export function capabilities(base: Base, catalog: Catalog): Capability[] {
  const result: Capability[] = catalystCapabilities(base)
  if (isMartial(base) && physicalBase(base)) {
    result.push({ id: 'physicalMinimum', name: 'Dano físico total · mínimo da arma', min: 1 })
    result.push({ id: 'physicalMaximum', name: 'Dano físico total · máximo da arma', min: 1 })
  }
  const limit = socketLimit(base)
  if (limit)
    result.push({
      id: 'sockets',
      name: isGem(base) ? 'Encaixes de suporte' : 'Encaixes de Augment',
      min: isGem(base) ? 2 : inherentSockets(base),
      max: limit,
    })
  if (qualityMaterial(base))
    result.push({ id: 'quality', name: 'Qualidade (%)', min: 0, max: qualityLimit(base) })
  if (isGem(base) && Number(base.properties?.crafting_level) > 0) {
    result.push({
      id: 'gemLevel',
      name: 'Nível da gema',
      min: Number(base.properties?.crafting_level),
      max: 20,
    })
  }
  if (
    knownResource('Reshape Gems', base.classId) &&
    Number(base.properties?.crafting_level) > 0 &&
    !base.properties?.is_lineage
  )
    result.push({ id: 'reshaped', name: 'Converter na gema bruta · Reshape Gems', options: ['true'] })
  if (canInstil(base))
    result.push({ id: 'allocation', name: 'Passiva alocada', options: [...passivesByName] })
  if (limit && !isGem(base) && !accessories.includes(base.classId)) {
    const options = [
      ...new Set(catalog.bases.filter((a) => augmentFor(a, base)).map((a) => a.name)),
    ].sort()
    if (options.length && knownResource('Orb of Extraction', base.classId))
      result.push({ id: 'recovered', name: 'Extrair Augment e destruir a peça', options })
    if (options.length) result.push({ id: 'socketed', name: 'Augment encaixado', options })
  }
  if (hasAffixPool(base)) {
    const total = limitFor(base, 'prefix') + limitFor(base, 'suffix')
    result.push({ id: 'affixCount', name: 'Quantidade de afixos', min: 0, max: total || 2 })
    result.push({
      id: 'rarity',
      name: 'Raridade',
      options: rareCapacity(base) ? ['normal', 'magic', 'rare'] : ['normal', 'magic'],
    })
    result.push({
      id: 'freePrefixes',
      name: 'Prefixos livres',
      min: 0,
      max: limitFor(base, 'prefix') || 1,
    })
    result.push({
      id: 'freeSuffixes',
      name: 'Sufixos livres',
      min: 0,
      max: limitFor(base, 'suffix') || 1,
    })
  }
  if (knownResource('Scroll of Wisdom', base.classId))
    result.push({ id: 'identified', name: 'Identificar o item', options: ['true'] })
  if (canDesecrate(base))
    result.push({ id: 'desecration', name: 'Linha Desecrated oculta', options: ['hidden'] })
  if (knownResource('Fracturing Orb', base.classId))
    result.push({ id: 'fractured', name: 'Fraturar um afixo qualquer', options: ['true'] })
  if (isEquipment(base))
    result.push({ id: 'mirrored', name: 'Cópia espelhada', options: ['true', 'false'] })
  if (implicitOptions(base).length)
    result.push({ id: 'implicit', name: 'Implícito', options: implicitOptions(base) })
  if (doubleEligible(base) || ['LifeFlask', 'ManaFlask', 'UtilityFlask'].includes(base.classId))
    result.push({ id: 'corrupted', name: 'Corromper o item', options: ['true', 'false'] })
  if (doubleEligible(base))
    result.push({ id: 'twiceCorrupted', name: 'Dupla corrupção · estimativa', options: ['true'] })
  if (hasSkill(base))
    result.push({ id: 'grantedSkillLevel', name: 'Nível da habilidade concedida', min: 20, max: 20 })
  if (base.classId === 'Expedition2Logbooks')
    result.push({ id: 'encounter', name: 'Encontro no bioma', options: [...bosses] })
  if (
    bench.some((r) => r.output === base.name) ||
    base.name === 'Origin Core' ||
    catalog.bases.some((b) => b.properties?.full_stack_turns_into === base.id) ||
    (base.classId === 'Support Skill Gem' && Number(base.properties?.crafting_level) > 0)
  ) {
    result.push({ id: 'identity', name: 'Obter esta base', options: [base.name] })
  }
  return result
}
