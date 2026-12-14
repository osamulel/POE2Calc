import { goalRestriction } from './modifiers'
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type {
  Page,
  Base,
  ItemClass,
  Capability,
  Modifier,
  Target,
  Goal,
  Form,
  MarketSnapshot,
  Coverage,
} from './types'

export const initial: Form = {
  classId: 'Boots',
  baseId: 'Metadata/Items/Armours/Boots/FourBootsStr4Endgame',
  objective: 'cost',
  budget: 100,
  goals: [
    { id: 'MovementVelocity.natural.1c8ab222328b', mode: 'required', min: 30 },
    { id: 'IncreasedLife.natural.6c1a81bc59e5', mode: 'required', min: 30 },
    { id: 'sockets', mode: 'required', min: 1 },
  ],
}
export async function api<T>(
  path: string,
  body?: unknown,
  method?: string,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('/api/' + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    body: body ? JSON.stringify(body) : undefined,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    signal,
  })
  const result = await response.json().catch(() => null)
  if (!response.ok || !result)
    throw new Error(result?.error ?? 'Serviço indisponível. Tente novamente em instantes.')
  return result
}
function usePage<T>(path: string, enabled = true) {
  return useQuery({
    queryKey: [path],
    enabled,
    queryFn: ({ signal }) =>
      api<Page<T>>(path + (path.includes('?') ? '&' : '?') + 'limit=1000', undefined, 'GET', signal),
  })
}
export function useCatalog(classId: string, baseId?: string) {
  const classes = usePage<ItemClass>('items/classes')
  const cls = '?classId=' + encodeURIComponent(classId)
  const bases = usePage<Base>('items/bases' + cls)
  const base = bases.data?.items.find((b) => b.id === baseId) ?? bases.data?.items[0]
  const params = cls + (base ? '&baseId=' + encodeURIComponent(base.id) : '')
  const mods = usePage<Modifier>('items/modifiers' + (baseId ? params : cls), !!base)
  const caps = usePage<Capability>('crafting/actions' + (baseId ? params : cls), !!base)
  const coverage = useQuery({ queryKey: ['coverage'], queryFn: () => api<Coverage>('game/coverage') })
  const targets = useMemo<Target[]>(
    () => [
      ...(caps.data?.items ?? []).map((cap) => ({ id: cap.id, name: cap.name, cap })),
      ...(mods.data?.items ?? []).map((mod) => ({
        id: mod.id,
        name: modNames[mod.group] ?? mod.name,
        mod,
      })),
    ],
    [mods.data, caps.data],
  )
  return {
    classes: classes.data?.items ?? [],
    bases: bases.data?.items ?? [],
    base,
    targets,
    coverage: coverage.data,
    error: classes.error ?? bases.error ?? caps.error ?? mods.error,
    loading: classes.isPending || bases.isPending || caps.isPending || mods.isPending,
  }
}
export function useMarket() {
  return useQuery({
    queryKey: ['market'],
    queryFn: () => api<MarketSnapshot>('market/prices'),
    staleTime: 900000,
    refetchInterval: 900000,
  })
}
/** As opções de encantamentos e únicos vêm de peças observadas nesta sessão. */
export function observedTargets(form: Form, targets: Target[]): Target[] {
  const observed = [form.item, ...(form.starts ?? []).map((s) => s.item)].filter(
    (i) => i?.classId === form.classId && (!form.baseId || i.baseId === form.baseId),
  )
  const unique = observed.filter((item) => item?.rarity === 'unique')
  const names = unique.flatMap((i) => (i?.name ? [i.name] : []))
  const merged = [...targets]
  function extend(id: string, name: string, values: string[]) {
    const index = merged.findIndex((t) => t.id === id)
    const options = [...new Set([...values, ...(merged[index]?.cap?.options ?? [])])]
    merged[index < 0 ? merged.length : index] = { id, name, cap: { id, name, options } }
  }
  const enchantments = observed.flatMap((i) => i?.enchantments ?? [])
  if (enchantments.length) extend('enchantment', 'Encantamento', enchantments)
  if (!unique.length) return merged
  extend('rarity', 'Raridade', ['unique'])
  if (names.length) extend('identity', 'Nome do item observado', names)
  return merged
}
export const fmt = (n: number, places = 4) =>
  n.toLocaleString('pt-BR', { maximumFractionDigits: places })
export const ex = (n: number | null | undefined) =>
  n == null ? 'Sem preço' : (n > 0 && n < 0.0001 ? '< 0,0001' : fmt(n)) + ' ex'
export const percent = (p: number) =>
  p > 0 && p < 0.0001 ? '< 0,01%' : p < 1 && p > 0.9999 ? '> 99,99%' : fmt(100 * p, 2) + '%'
export const time = (d: string | number) =>
  new Date(d).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Sao_Paulo',
  })
export const fold = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
export { resourceId as slug } from '@core/domain'
export const classNames: Record<string, string> = {
  Boots: 'Botas',
  Gloves: 'Luvas',
  Helmet: 'Elmos',
  'Body Armour': 'Armaduras',
  Amulet: 'Amuletos',
  Ring: 'Anéis',
  Belt: 'Cintos',
  'Active Skill Gem': 'Gemas de habilidade',
  'Meta Skill Gem': 'Metagemas',
  'Support Skill Gem': 'Gemas de suporte',
  Map: 'Waystones',
  SoulCore: 'Augments',
  StackableCurrency: 'Moedas e materiais',
  Jewel: 'Joias',
  TowerAugmentation: 'Tablets',
  Sceptre: 'Cetros',
  Staff: 'Cajados',
  Warstaff: 'Bastões',
  Bow: 'Arcos',
  Crossbow: 'Bestas',
  Spear: 'Lanças',
  Quiver: 'Aljavas',
  Relic: 'Relíquias',
  UtilityFlask: 'Amuletos de cinto',
  LifeFlask: 'Frascos de vida',
  ManaFlask: 'Frascos de mana',
  Wand: 'Varinhas',
  Talisman: 'Talismãs',
  Dagger: 'Adagas',
  'One Hand Sword': 'Espadas de uma mão',
  'Two Hand Sword': 'Espadas de duas mãos',
  'One Hand Mace': 'Maças de uma mão',
  'Two Hand Mace': 'Maças de duas mãos',
  TrapTool: 'Armadilhas',
  TowerShield: 'Escudos torre',
  Focus: 'Focos',
  Buckler: 'Broquéis',
}
export function className(id: string, classes: ItemClass[] = []) {
  return classNames[id] ?? classes.find((x) => x.id === id)?.name ?? id
}
export const modNames: Record<string, string> = {
  MovementVelocity: 'Velocidade de movimento',
  IncreasedLife: 'Vida máxima',
  FireResistance: 'Resistência a fogo',
  ColdResistance: 'Resistência a gelo',
  LightningResistance: 'Resistência a raio',
  ChaosResistance: 'Resistência a caos',
  IncreasedMana: 'Mana máxima',
  Strength: 'Força',
  Intelligence: 'Inteligência',
  Dexterity: 'Destreza',
}
export const valueLabels: Record<string, string> = {
  true: 'Sim',
  false: 'Não',
  normal: 'Normal',
  magic: 'Mágico',
  rare: 'Raro',
  unique: 'Único',
  hidden: 'Linha oculta',
  offered: 'Escolha no Well of Souls',
  revealed: 'Linha revelada',
}
export const modeLabels = { required: 'Obrigatório', optional: 'Desejável', forbidden: 'Proibido' }
export function describe(g: Goal, t?: Target) {
  const unit = t?.mod?.name.includes('%') || g.id === 'quality' ? '%' : ''
  const num = (x: number) => fmt(x) + unit
  const tier = g.tier ? 'T' + g.tier + (g.exactTier ? ' exato' : ' ou melhor') : ''
  const val = g.value
    ? (valueLabels[g.value] ?? g.value)
    : g.min != null && g.min === g.max
      ? '= ' + num(g.min)
      : g.min != null && g.max != null
        ? num(g.min) + ' – ' + num(g.max)
        : g.min != null
          ? '≥ ' + num(g.min)
          : g.max != null
            ? '≤ ' + num(g.max)
            : ''
  return [val, tier, goalRestriction(g)].filter(Boolean).join(' · ') || 'Qualquer'
}
