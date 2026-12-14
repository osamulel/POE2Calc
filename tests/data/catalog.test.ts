import { describe, expect, it } from 'vitest'
import { getCatalog, getCoverage, essences } from '../../packages/game-data/index.js'
import { catalogSchema } from '../../packages/game-data/schema.js'

const catalog = getCatalog()
const forClass = (cls:string,group:string) => catalog.modifiers.find(
  m=>m.classIds.includes(cls) && m.group===group && m.source==='natural')
describe('catálogo de 1.0',()=>{
  it('confere alterações T1 das notas oficiais para duas classes sem compartilhar a escala',()=>{
    expect(forClass('Body Armour','IncreasedLife')?.tiers[0]).toMatchObject({tier:1,min:225,max:250})
    expect(forClass('Amulet','SpellDamage')?.tiers[0]).toMatchObject({tier:1,min:39,max:45})
    expect(forClass('Boots','IncreasedLife')?.tiers[0].max).toBe(159)
  })
  it('preserva requisitos da gema e valores de exibição decimais sem converter para centésimos',()=>{
    expect(catalog.bases.find(b=>b.name==='Ice Nova')).toMatchObject({level:null,properties:{crafting_level:1}})
    expect(forClass('Boots','LifeRegeneration')?.tiers[0]).toMatchObject({min:18.1,max:23})
  })
  it('isola conteúdo removido e sinalizadores 0/1 nos snapshots',()=>{
    const names = new Set(catalog.bases.map(b=>b.name))
    for(const name of ['Omen of Chaotic Rarity','Vision Rune','Stout Crossbow','Shrouded Mail','Orb of Scouring'])
      expect(names.has(name)).toBe(false)
    expect(names.has('Rune of Liberation')).toBe(true)
    expect(getCoverage().unknownWeights).toBe(getCoverage().tiers)
    expect(getCoverage().tiers).toBeGreaterThan(0)
  })
  it('rejeita um peso indevidamente carregado',()=>{
    const example = catalog.modifiers[0].tiers[0]
    expect(catalogSchema.shape.modifiers.element.shape.tiers.element.safeParse({...example,weight:1}).success).toBe(false)
  })
  it('vincula essências a IDs de tiers e classes reais',()=>{
    expect(catalog.essences).toBe(essences)
    const id=essences.find(e=>e.name==='Lesser Essence of the Body')?.mods.Boots
    expect(forClass('Boots','IncreasedLife')?.tiers.find(t=>t.id===id)).toMatchObject({min:30,max:39})
  })
})
