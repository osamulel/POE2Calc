import { essenceTiers } from '../domain/index.js'
import type { Catalog, Item, Modifier, Base } from '../domain/index.js'
import { baseName, classMatches, headerLabels, label, magicNames } from './language.js'
import { isFractured, matcher, matchesImplicit } from './modifiers.js'

export { fold } from './language.js'
export const eligible = (m: Modifier, b: Base) =>
  m.classIds.includes(b.classId) && (!m.baseIds?.length || m.baseIds.includes(b.id))

export type Parsed = {
  item: Item | null
  warnings: string[]
  unresolved: string[]
  choices: Base[]
  className?: string
}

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
  moeda: 'normal',
}
const classKey = /^(?:item class|classe (?:do|de) item):\s*(.*)$/
const rarityKey = /^(?:rarity|raridade):\s*(.*)$/
const baseKey = /^(?:base type|tipo (?:de )?base|base):\s*(.*)$/
const separator = /^-{4,}$/
const quality = /^(?:quality|qualidade)(?:\s*\(([^)]+)\))?:\s*\+?(\d{1,3})%?(?:\s*\([^)]+\))?$/
const ilvl = /^(?:item level|nivel (?:do|de) item):\s*(\d{1,3})$/
const level = /^(?:level|nivel):\s*(\d{1,3})(?:\s*\([^)]+\))?$/
const sockets = /^(?:sockets|encaixes|engastes):\s*(.*)$/
const skill = /^(?:grants skill|concede (?:a )?habilidade):/
const grants = /^(?:grants skill|concede (?:a )?habilidade):\s*(?:level|nivel)\s*(\d{1,3})(?=\s|$)/
const twice = /^(?:twice corrupted|duplamente corrompid[oa]|corrompid[oa] duas vezes)$/
const corrupted = /^(?:corrompid[oa]|corrupted)$/
const mirrored = /^(?:espelhad[oa]|mirrored)$/
const sanctified = /^(?:sanctified|santificad[oa])$/
const unidentified = /^(?:unidentified|nao identificad[ao])$/
const fractured = /^(?:fractured(?: item)?|(?:item )?fraturad[oa])$/
const enchantTag = /\b(?:enchant(?:ment)?|encantamento)\b/
const hidden =
  /^(?:(?:hidden )?desecrated(?: modifier| prefix| suffix)?|(?:modificador |prefixo |sufixo )?profanad[oa])(?: \(?(?:hidden|ocult[oa])\)?)?$/
const implicitTag = /\bimplicit[oa]?\b/
const socketedTag = /\b(?:rune|runa|augment|soul core|nucleo de alma|idol|idolo)\b/
const properties =
  /^(?:requirements|requisitos|requires|requer|level|nivel|str|dex|int|for|des|strength|forca|dexterity|destreza|intelligence|inteligencia|armour|armadura|energy shield|escudo de energia|evasion(?: rating)?|evasao|chance to block|block chance|chance de bloqueio|spirit|espirito|(?:physical|elemental|chaos|cold|lightning|fire) damage|dano (?:fisico|elemental|de caos|de gelo|de raio|de fogo)|attacks per second|ataques por segundo|critical (?:hit|strike) chance|chance de (?:acerto|golpe) critico|weapon range|alcance da arma|stack size|tamanho da pilha|waystone tier|area level|nivel da area):/
const instruction = /^(?:requires level |requer nivel |shift click |right click |clique (?:com |para ))/

type Block = { header?: string; lines: string[] }
function sections(lines: string[], item: Item, unresolved: string[]) {
  const blocks: Block[] = []
  let current: Block = { lines: [] }
  function flush(header?: string) {
    if (current.header || current.lines.length) blocks.push(current)
    current = { header, lines: [] }
  }
  for (const line of lines) {
    const f = label(line)
    if (separator.test(f)) {
      flush()
      continue
    }
    if (
      hidden.test(f) ||
      (f.startsWith('{') &&
        /\b(?:hidden|ocult[oa])\b/.test(f) &&
        hidden.test(f.replace(/^\{\s*|\s*\}$/g, '')))
    ) {
      const side = f + ' ' + headerLabels(current.header ?? '')
      if (/\bprefixo?\b/.test(side)) item.desecrationSide = 'prefix'
      if (/\bsu(?:ffix|fixo)\b/.test(side)) item.desecrationSide = 'suffix'
      if (!current.lines.length) current.header = undefined
      flush()
      item.desecration = 'hidden'
      item.unknownAffixes = (item.unknownAffixes ?? 0) + 1
      continue
    }
    if (f.startsWith('{')) {
      flush(line)
      if (/\b(?:fractured|fraturad[oa])\b/.test(headerLabels(line))) item.fractured = true
      continue
    }
    const info = headerLabels(current.header ?? '')
    if (isFractured(line) || fractured.test(f)) item.fractured = true
    if (twice.test(f)) item.twiceCorrupted = true
    if (item.twiceCorrupted || corrupted.test(f)) item.corrupted = true
    if (mirrored.test(f)) item.mirrored = true
    if (sanctified.test(f)) item.sanctified = true
    if (unidentified.test(f)) item.identification = 'unidentified'
    if ([twice, corrupted, mirrored, sanctified, fractured, unidentified].some((re) => re.test(f))) {
      flush()
      continue
    }
    if (/^(?:allocates|aloca) /.test(f)) {
      item.allocation = line.replace(/^\S+\s+/, '').replace(/\s*\([^)]+\)$/, '')
      current.header = undefined
      continue
    }
    if (enchantTag.test(info) || /\((?:enchant(?:ment)?|encantamento)\)/.test(f)) {
      ;(item.enchantments ??= []).push(line)
      continue
    }
    if (implicitTag.test(info) || /\(implicit[oa]?\)/.test(f) || skill.test(f)) {
      item.implicits!.push(line)
      continue
    }
    if (
      socketedTag.test(info) ||
      /\((?:rune|runa|augment|soul core|nucleo de alma|idol|idolo)\)/.test(f)
    ) {
      item.socketed!.push(line)
      continue
    }
    if (properties.test(f)) (item.displayedProperties ??= []).push(line)
    if (ilvl.test(f) || sockets.test(f) || quality.test(f) || properties.test(f) || instruction.test(f))
      continue
    if (f.startsWith('(') && f.endsWith(')') && !/\d/.test(f)) {
      unresolved.push(line)
      continue
    }
    current.lines.push(line)
  }
  flush()
  return blocks.filter((b) => {
    const info = headerLabels(b.header ?? '')
    return !enchantTag.test(info) && !implicitTag.test(info) && !socketedTag.test(info)
  })
}

function variants(candidates: Base[], implicits: string[]) {
  if (candidates.length <= 1) return candidates
  let options = candidates
  for (const line of implicits) {
    const evidence = candidates.filter((b) => b.implicits.some((i) => matchesImplicit(line, i)))
    if (evidence.length) options = options.filter((b) => evidence.includes(b))
  }
  return options
}

function readSockets(input: string) {
  if (/^\d{1,2}$/.test(input)) return Number(input)
  if (/^[rgbwsad](?:[\s-]+[rgbwsad])*$/.test(input)) return input.split(/[\s-]+/).length
  return undefined
}

export function parseItem(text: string, catalog: Catalog): Parsed {
  const lines = text
    .split(/\r\n?|\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const warnings: string[] = []
  const unresolved: string[] = []
  if (text.length > 65536 || lines.length > 400 || lines.some((l) => l.length > 1024))
    throw new Error('Texto muito longo. Cole apenas um item por vez.')
  const fields = lines.map(label)
  const get = (re: RegExp) => fields.map((f) => re.exec(f)?.[1]).find(Boolean)
  const cls = get(classKey)
  const fail = (warning: string, choices: Base[] = []): Parsed => ({
    item: null,
    choices,
    warnings: [warning],
    unresolved: lines,
    className: cls,
  })
  if ([classKey, rarityKey, baseKey, ilvl].some((re) => fields.filter((s) => re.test(s)).length > 1))
    return fail('Foram encontrados cabeçalhos repetidos. Cole um único item por vez.')
  const boundary = fields.findIndex(
    (s) =>
      separator.test(s) ||
      (s.includes(':') && !classKey.test(s) && !rarityKey.test(s) && !baseKey.test(s)) ||
      s.startsWith('{'),
  )
  const end = boundary >= 0 ? boundary : Math.min(lines.length, 6)
  const header = lines.slice(0, end)
  const names = header.filter((l) => !l.includes(':'))
  const name = baseName(get(baseKey) ?? names.at(-1) ?? '')
  const classes = cls ? catalog.classes.filter((c) => classMatches(c.id, c.name, cls)) : []
  if (cls && !classes.length) {
    warnings.push('Classe não reconhecida. Confirme a classe indicada pela base.')
    unresolved.push(lines[fields.findIndex((s) => classKey.test(s))])
  }
  const rarity = get(rarityKey)
  const validRarity = rarity && Object.hasOwn(rarities, rarity) ? rarities[rarity] : undefined
  if (!validRarity) warnings.push('Confirme a raridade antes de calcular.')
  if (names.length > 2) unresolved.push(...names.slice(1, -1))
  const eligibleBases = catalog.bases.filter(
    (b) => !classes.length || classes.some((c) => c.id === b.classId),
  )
  let choices = eligibleBases.filter((b) => label(b.name) === name)
  // O nome gerado de uma peça mágica envolve o nome da base. Uma peça rara
  // mostra a base em outra linha, depois do nome próprio.
  if (
    !choices.length &&
    validRarity === 'magic' &&
    names.length === 1 &&
    !get(baseKey) &&
    !/\b(?:advanced|expert)\b/.test(name)
  ) {
    const decorated = magicNames(name)
    const inName = eligibleBases.filter(
      (b) =>
        label(b.name) !== label(b.classId) &&
        decorated.some((s) => s.includes(' ' + label(b.name) + ' ')),
    )
    const longest = Math.max(0, ...inName.map((b) => b.name.length))
    choices = inName.filter((b) => b.name.length === longest)
  }
  if (!choices.length)
    return fail(
      'Base não reconhecida para esta classe. Confira o nome em inglês ou selecione a base manualmente.',
    )
  const item: Item = {
    rawText: text,
    baseId: '',
    classId: choices[0].classId,
    name: names[0] ?? choices[0].name,
    rarity: validRarity ?? 'normal',
    affixes: [],
    implicits: [],
    socketed: [],
    corrupted: false,
    twiceCorrupted: false,
    mirrored: false,
  }
  const body = lines.slice(end)
  const blocks = sections(body, item, unresolved)
  const options = variants(choices, item.implicits!)
  if (options.length !== 1)
    return fail(
      'Há variantes com o mesmo nome. Confira o implícito ou a habilidade concedida e selecione a base manualmente.',
      choices,
    )
  const base = options[0]
  item.baseId = base.id
  item.classId = base.classId
  const gem = ['Active Skill Gem', 'Meta Skill Gem'].includes(base.classId)
  let inRequirements = false
  for (const line of body) {
    const f = label(line)
    if (separator.test(f)) inRequirements = false
    if (/^(?:requirements|requisitos):/.test(f)) inRequirements = true
    const q = quality.exec(f)
    if (q) {
      item.quality = Number(q[2])
      item.qualityType = line.match(/\(([^)]+)\)\s*:/)?.[1]
    }
    if (ilvl.test(f)) item.ilvl = Number(ilvl.exec(f)![1])
    if (gem && !inRequirements && item.gemLevel == null && level.test(f))
      item.gemLevel = Number(level.exec(f)![1])
    if (['Staff', 'Wand', 'Sceptre'].includes(base.classId) && grants.test(f))
      item.grantedSkillLevel = Number(grants.exec(f)![1])
    const slots = sockets.exec(f)
    if (slots) {
      item.sockets = readSockets(slots[1])
      if (item.sockets == null) unresolved.push(line)
    }
  }
  if (!fields.some((s) => separator.test(s)))
    warnings.push('Texto incompleto. Confira os detalhes e os afixos manualmente.')
  const read = matcher(
    catalog.modifiers.filter((m) => eligible(m, base)),
    item.ilvl,
    essenceTiers(catalog, base.classId),
  )
  for (const block of blocks) {
    if (item.rarity === 'unique' || item.rarity === 'normal' || item.identification === 'unidentified') {
      if (block.header) unresolved.push(block.header)
      unresolved.push(...block.lines)
      continue
    }
    const result = read(block)
    if (
      result.affixes.some((a) => a.origin === 'desecration') ||
      result.unresolved.some((l) => /\((?:desecrated|profanad[oa])\)/.test(label(l)))
    )
      item.desecration = 'revealed'
    item.affixes.push(...result.affixes)
    unresolved.push(...result.unresolved)
    if (result.unknown) item.unknownAffixes = (item.unknownAffixes ?? 0) + result.unknown
  }
  if (item.identification === 'unidentified') {
    warnings.push(
      'O item ainda não foi identificado. Planeje a identificação ou importe a peça depois de identificar.',
    )
  } else if (item.rarity === 'rare' || item.rarity === 'magic') item.identification = 'identified'
  if (unresolved.length) item.unresolved = [...unresolved]
  if (unresolved.length)
    warnings.push('Há linhas ambíguas ou sem correspondência. Revise-as antes de usar o item.')
  if (!item.ilvl && !base.classId.includes('Gem')) warnings.push('O texto não informa o nível do item.')
  return { item, choices, warnings, unresolved, className: cls }
}
