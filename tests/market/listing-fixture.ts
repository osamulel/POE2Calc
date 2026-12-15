// Anúncios sintéticos. Não importar na aplicação.
export function listingFixture(observedAt = new Date().toISOString()) {
  return {
    league: 'Conquerors of Wraeclast',
    realm: 'poe2',
    mode: 'trade-softcore',
    observedAt,
    listings: [9, 10, 11].map((amount, i) => ({
      id: String(i + 1),
      seller: 'seller-' + i,
      amount,
      currency: 'exalted',
      text: 'Item Class: Sceptres\nRarity: Magic\nRattling Sceptre\n--------\nItem Level: 55\n--------\n+3 to Level of all Minion Skills',
    })),
  }
}
