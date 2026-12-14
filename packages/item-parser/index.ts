import type { Catalog, Item, Modifier, Base } from '../domain/index.js'
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
export const eligible = (m: Modifier, b: Base) =>
  m.classIds.includes(b.classId) && (!m.baseIds?.length || m.baseIds.includes(b.id))
const normalize = (s: string) =>
  fold(s)
    .replace(/\[([^\]|]+)\|?([^\]]*)\]/g, '$1$2')
    .replace(/\(\s*\d+\s*[-–]\s*\d+\s*\)/g, '#')
    .replace(/\d+(?:[.,]\d+)?/g, '#')
    .replace(/[^a-z%#]/g, '')
    .replace(/#+/g, '#')
const translated: Record<string, string> = {
  '#develocidadedemovimentoaumentada': 'MovementVelocity',
  '#%develocidadedemovimentoaumentada': 'MovementVelocity',
  '#%develocidadedemovimento': 'MovementVelocity',
  '#devidamaxima': 'IncreasedLife',
  '#devidamaximaadicional': 'IncreasedLife',
  '#avidamaxima': 'IncreasedLife',
  '#%deresistenciaafogo': 'FireResistance',
  '#%deresistenciaagelo': 'ColdResistance',
  '#%deresistenciaaraio': 'LightningResistance',
}
export type Parsed = {
  item: Item | null
  warnings: string[]
  unresolved: string[]
  choices: Base[]
  className?: string
}
export function parseItem(text: string, catalog: Catalog): Parsed {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
  const warnings: string[] = [],
    unresolved: string[] = []
  if (lines.length > 400 || lines.some((l) => l.length > 1024))
    throw new Error('Texto muito longo. Cole apenas um item por vez.')
  const separator = lines.findIndex((l) => /^-{4,}/.test(l))
  const header = lines.slice(0, separator < 0 ? Math.min(lines.length, 6) : Math.min(8, separator))
  const get = (re: RegExp) => lines.map((l) => fold(l).match(re)?.[1]).find(Boolean)
  const num = (re: RegExp) => {
    const found = get(re)
    return found ? Number(found) : undefined
  }
  const cls = get(/^(?:item class|classe (?:do|de) item):\s*(.*)$/)
  const kind = catalog.classes.find((c) => [fold(c.id), fold(c.name)].includes(cls ?? ''))
  const names = header.filter((l) => !l.includes(':') && !l.startsWith('{'))
  const candidates = names.map((l) => ' ' + fold(l) + ' ')
  const choices = catalog.bases
    .filter(
      (b) =>
        (!kind || b.classId === kind.id) &&
        b.name &&
        candidates.some((l) => l.includes(' ' + fold(b.name) + ' ')),
    )
    .sort((a, b) => b.name.length - a.name.length)
  const base = choices.find((b) => fold(b.name) === fold(names.at(-1) ?? '')) ?? choices[0]
  if (!base)
    return {
      item: null,
      choices: [],
      warnings: [
        'Base não reconhecida. Confira o nome em inglês e selecione a base para corrigir manualmente.',
      ],
      unresolved: lines,
      className: cls,
    }
  if (choices.filter((b) => b.name === base.name).length > 1)
    warnings.push('Há variantes com o mesmo nome. Confirme a base.')
  const rarity = get(/^(?:rarity|raridade):\s*(.*)$/)
  const rarities: Record<string, Item['rarity']> = {
    normal: 'normal',
    magic: 'magic',
    magico: 'magic',
    magica: 'magic',
    rare: 'rare',
    raro: 'rare',
    rara: 'rare',
    unique: 'unique',
    unico: 'unique',
    unica: 'unique',
    gem: 'normal',
    gema: 'normal',
    currency: 'normal',
  }
  if (!rarity || !Object.hasOwn(rarities, rarity))
    warnings.push('Confirme a raridade antes de calcular.')
  const twiceCorrupted = lines.some((l) =>
    /^(?:twice corrupted|duplamente corrompid[oa]|corrompid[oa] duas vezes)$/.test(fold(l)),
  )
  const gem = base.classId.includes('Gem')
  const socketText = get(/^(?:sockets|encaixes):\s*(.*)$/)
  const qualityLine = lines.find((l) => /^(?:quality|qualidade)/i.test(l))
  const item: Item = {
    baseId: base.id,
    classId: base.classId,
    rarity: rarity && Object.hasOwn(rarities, rarity) ? rarities[rarity]! : 'normal',
    ilvl: num(/^(?:item level|nivel do item):\s*(\d+)/),
    quality: num(/^(?:quality|qualidade)[^:]*:\s*\+?(\d+)/),
    grantedSkillLevel: ['Staff', 'Wand', 'Sceptre'].includes(base.classId)
      ? num(/^(?:grants skill|concede habilidade):\s*(?:level|nivel)\s*(\d+)/)
      : undefined,
    qualityType: qualityLine?.match(/\(([^)]+)\)\s*:/)?.[1],
    gemLevel: gem ? num(/^(?:level|nivel):\s*(\d+)/) : undefined,
    sockets: socketText
      ? /^\d+$/.test(socketText)
        ? Number(socketText)
        : socketText.split(/[\s-]+/).filter(Boolean).length
      : undefined,
    twiceCorrupted,
    corrupted:
      twiceCorrupted || lines.some((l) => /^corrompido$|^corrompida$|^corrupted$/.test(fold(l))),
    mirrored: lines.some((l) => /^espelhad[oa]$|^mirrored$/.test(fold(l))),
    name: names[0],
    affixes: [],
    implicits: [],
    socketed: [],
  }
  if (lines.some((l) => /^(?:sanctified|santificad[oa])$/.test(fold(l)))) item.sanctified = true
  if (lines.some((l) => /(?:desecrated|profanad[oa])/.test(fold(l)))) {
    item.desecration = 'revealed'
    warnings.push(
      'Há uma referência a Desecrated. Confira se a linha está oculta, em escolha ou já foi revelada.',
    )
  }
  if (separator < 0) warnings.push('Texto incompleto. Confira os detalhes e os afixos manualmente.')
  const pool = catalog.modifiers.filter((m) => eligible(m, base))
  let tier: number | undefined,
    fractured = false,
    implicit = false,
    afterLevel = false
  for (const line of lines.slice(header.length)) {
    const f = fold(line)
    if (/^item level:|^nivel do item:/.test(f)) {
      afterLevel = true
      continue
    }
    if (/^-{4,}/.test(line)) {
      tier = undefined
      fractured = implicit = false
      continue
    }
    if (line.startsWith('{')) {
      tier = numFrom(line, /(?:tier|nivel|grau):?\s*(\d+)/i)
      fractured = /fractured|fraturad/.test(f)
      implicit = /implicit/.test(f)
      continue
    }
    if (implicit || /\(implicit[oa]?\)/.test(f)) {
      item.implicits!.push(line)
      implicit = false
      continue
    }
    if (/\(rune|\(runa|\(augment|\(soul core/.test(f)) {
      item.socketed!.push(line)
      continue
    }
    if (/^(?:allocates|aloca) /.test(f)) {
      item.allocation = line
        .split(' ')
        .slice(1)
        .join(' ')
        .replace(/\s*\([^)]+\)$/, '')
      continue
    }
    if (
      /^(?:twice corrupted|duplamente corrompid[oa]|corrompid[oa] duas vezes|corrupted|corrompid[ao]|mirrored|espelhad[oa]|sanctified|santificad[oa]|unidentified|nao identificad[ao])$/.test(
        f,
      ) ||
      f.includes(':') ||
      /^(?:requirements|requisitos|requires|requer|shift click|right click|clique)/.test(f)
    )
      continue
    const stripped = line
      .replace(/\s*\((?:fractured|fraturad[oa]|desecrated|augmented|crafted|enchant)\)/gi, '')
      .replace(/(?<=\d)\(\d+[-–]\d+\)/g, '')
    const plain = normalize(stripped)
    const value = numFrom(stripped, /([-+]?\d+(?:[.,]\d+)?)/)
    const possible = pool.flatMap((mod) =>
      mod.tiers
        .filter((t) => {
          if (
            (tier != null && tier !== t.tier) ||
            (value != null && ((t.min != null && t.min > value) || (t.max != null && t.max < value)))
          )
            return false
          return (
            normalize(mod.name) === plain ||
            (t.text && normalize(t.text) === plain) ||
            translated[plain] === mod.group
          )
        })
        .map((t) => ({ mod, t })),
    )
    const match = possible.length === 1 ? possible[0] : undefined
    if (match)
      item.affixes.push({
        id: match.mod.id,
        tier: match.t.tier ?? undefined,
        tierId: match.t.id,
        value,
        fractured: fractured || /\(fractured\)|\(fraturad[oa]\)/.test(f),
      })
    else if (afterLevel || possible.length > 1 || tier != null) unresolved.push(line)
    tier = undefined
    fractured = false
  }
  if (lines.some((l) => /^(unidentified|nao identificad[oa])$/.test(fold(l)))) {
    item.identification = 'unidentified'
    warnings.push(
      'O item ainda não foi identificado. Planeje a identificação ou importe a peça depois de identificar.',
    )
  } else if (item.rarity === 'rare' || item.rarity === 'magic') item.identification = 'identified'
  if (unresolved.length)
    warnings.push('Há linhas ambíguas ou sem correspondência. Revise-as antes de usar o item.')
  if (!item.ilvl && !gem) warnings.push('O texto não informa o nível do item.')
  return { item, choices: choices.slice(0, 10), warnings, unresolved, className: cls }
}
function numFrom(s: string, re: RegExp) {
  const v = s.match(re)?.[1]
  return v ? Number(v.replace(',', '.')) : undefined
}
