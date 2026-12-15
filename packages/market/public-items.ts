import { z } from 'zod'
import version from '../../data/reference/version.json' with { type: 'json' }

// Formato Item/ItemMod da referência da GGG, para snapshots PoE2 autorizados.
// O endpoint público de abas da GGG não oferece esse reino.
const line = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .regex(/^[^\r\n]+$/)
const mod = z.object({ description: line, flags: z.strictObject({}).optional() })
const equipment = z.looseObject({
  id: line,
  realm: z.literal('poe2'),
  league: z.literal(version.league).optional(),
  verified: z.literal(true),
  identified: z.literal(true),
  rarity: z.enum(['Normal', 'Magic']),
  baseType: line,
  ilvl: z.int().min(1).max(100),
  sockets: z.array(z.unknown()).max(10).default([]),
  implicitMods: z.array(mod).max(12).default([]),
  explicitMods: z.array(mod).max(1).default([]),
  properties: z
    .array(z.object({ name: line, values: z.array(z.array(z.unknown())) }))
    .max(40)
    .default([]),
  note: line.optional(),
})
const stash = z.object({
  public: z.literal(true),
  accountName: line,
  league: z.literal(version.league),
  stash: line.optional(),
  items: z.array(z.unknown()).max(2000),
})
export function publicListings(stashes: unknown[]) {
  const rows = []
  for (const raw of stashes) {
    const tab = stash.safeParse(raw)
    if (!tab.success) continue
    for (const record of tab.data.items) {
      const parsed = equipment.safeParse(record)
      if (!parsed.success) continue
      const item = parsed.data
      if (
        Object.entries(item).some(
          ([key, v]) =>
            ((key.endsWith('Mods') && !['implicitMods', 'explicitMods'].includes(key)) ||
              [
                'socketedItems',
                'gemSockets',
                'fractured',
                'mutated',
                'synthesised',
                'lockedToCharacter',
                'lockedToAccount',
                'duplicated',
                'split',
                'corrupted',
                'doubleCorrupted',
                'sanctified',
                'unmodifiable',
                'unmodifiableExceptChaos',
                'veiled',
                'desecrated',
                'mirrored',
                'influences',
              ].includes(key)) &&
            (Array.isArray(v) ? v.length : !!v),
        )
      )
        continue
      const price = /^~(?:b\/o|price) (\d+(?:\.\d+)?) (exalted|ex)$/i.exec(
        item.note ?? tab.data.stash ?? '',
      )
      if (!price) continue
      const quality = item.properties.filter((p) => /^quality/i.test(p.name))
      const value = quality[0]?.values[0]?.[0]
      if (
        quality.length &&
        (quality.length !== 1 ||
          quality[0].name !== 'Quality' ||
          typeof value !== 'string' ||
          !/^\+?\d+%$/.test(value))
      )
        continue
      const text = [
        'Rarity: ' + item.rarity,
        item.baseType,
        '--------',
        'Item Level: ' + item.ilvl,
        'Quality: ' + (value ?? '0%'),
        'Sockets: ' + item.sockets.length,
        '--------',
        ...item.implicitMods.map((m) => m.description + ' (implicit)'),
        ...item.explicitMods.map((m) => m.description),
      ].join('\n')
      rows.push({
        id: item.id,
        seller: tab.data.accountName,
        amount: Number(price[1]),
        currency: price[2].toLowerCase(),
        text,
      })
    }
  }
  return rows
}
