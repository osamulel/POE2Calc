import {describe,it,expect} from 'vitest'
import {readFileSync} from 'node:fs'
import {getCatalog,catalogVersion} from '../../packages/game-data/index.js'
import {buildGraph,resourceId} from '../../packages/crafting-engine/index.js'
import {solve} from '../../packages/optimization-engine/index.js'
import {recipeFrom,advance} from '../../packages/recipe-generator/index.js'
import type { PlanRequest } from '../../packages/domain/index.js'

const cases: {actionId:string,classId:string,name:string,destination:number,baseId:string}[]=JSON.parse(
  readFileSync(new URL('../../data/reference/validated-cases.json',import.meta.url),'utf8'))
const catalog=getCatalog()
describe('dados reais de encaixe até a instrução e registro da etapa',()=>{
 it.each(cases)('$classId · $name',({classId,baseId,name,destination})=>{
  const gem=classId.endsWith('Skill Gem')
  const request:PlanRequest={
   classId,baseId,objective:'cost',budget:1,prices:{},owned:{[resourceId(name)]:1},
   item:{baseId,classId,rarity:'normal',affixes:[],sockets:gem?2:0,...(gem?{gemLevel:20}:{ilvl:82})},
   goals:[{id:'sockets',mode:'required',min:destination,max:destination}]
  }
  const result=buildGraph(request,catalog)
  expect(result.errors).toEqual([])
  const strategy=solve(result.graph,request).strategies[0]
  expect(strategy?.probability).toBe(1)
  const recipe=recipeFrom(result,strategy,request,catalogVersion.patch,true)
  expect(recipe.shopping.map(r=>r.name)).toEqual([name])
  const step=recipe.steps[0]
  expect(step.instructions.join(' ')).toContain(name)
  const state=advance(recipe,step.id,step.outcomes[0].id)
  expect(state).toMatchObject({decision:'success',cost:0,item:{sockets:destination}})
 })
})
