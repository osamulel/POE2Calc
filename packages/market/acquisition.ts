import type { Item } from '../domain/index.js'
import type { Parsed } from '../item-parser/index.js'

/** Somente para compras geradas pelo motor. Ofertas explícitas já têm item e preço próprios. */
export function quoteMismatch(expected: Item, parsed: Parsed): string | null {
  const item = parsed.item
  if (!item || parsed.unresolved.length || parsed.warnings.length || item.unknownAffixes)
    return 'Oferta incompleta ou ambígua. ' + parsed.warnings.join(' ')
  if (
    item.baseId !== expected.baseId ||
    item.classId !== expected.classId ||
    item.rarity !== expected.rarity
  )
    return 'Base, variante ou raridade incompatível.'
  if (expected.ilvl != null && item.ilvl !== expected.ilvl)
    return 'A oferta exige iLvl ' + expected.ilvl + '.'
  if (
    (item.quality ?? 0) !== (expected.quality ?? 0) ||
    item.qualityType !== expected.qualityType ||
    (item.sockets ?? 0) !== (expected.sockets ?? 0) ||
    item.socketed?.length ||
    item.gemLevel !== expected.gemLevel
  )
    return 'Confira qualidade, nível da gema e encaixes vazios.'
  if (
    ['corrupted', 'mirrored', 'sanctified', 'twiceCorrupted', 'fractured'].some(
      (k) => !!item[k as keyof Item] !== !!expected[k as keyof Item],
    ) ||
    item.identification === 'unidentified' ||
    item.allocation ||
    item.reshaped ||
    item.enchantments?.length ||
    (item.desecration && item.desecration !== 'none')
  )
    return 'Estado do item incompatível com a compra.'
  const remaining = [...item.affixes]
  for (const affix of expected.affixes) {
    const index = remaining.findIndex(
      (a) =>
        a.id === affix.id &&
        a.origin !== 'desecration' &&
        a.origin !== 'essence' &&
        a.tierId === affix.tierId &&
        !!a.fractured === !!affix.fractured &&
        (affix.value == null || affix.value === a.value),
    )
    if (index < 0) return 'Confira o afixo, o tier, o valor e a ausência de fratura.'
    remaining.splice(index, 1)
  }
  return remaining.length ? 'A oferta contém afixos extras.' : null
}
