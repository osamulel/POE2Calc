/** "fold" também atende a busca do catálogo. Ajustes próprios de colagem ficam em label. */
export const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export function label(input: string) {
  return fold(input)
    .replace(/[‘’]/g, "'")
    .replace(/[‐‑–—−]/g, '-')
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+:/g, ':')
}

// Nomes de afixos como "of the Essence" e "of Enchanting" não declaram a origem.
export function headerLabels(raw: string) {
  return label(raw).replace(/["“][^"”]*["”]/g, '')
}

// Vocabulário de entrada. Os IDs no catálogo e os nomes em inglês continuam canônicos.
const classes: Record<string, string[]> = {
  'Active Skill Gem': ['gemas de habilidade', 'gemas de habilidades', 'gema de habilidade'],
  'Support Skill Gem': ['gemas de suporte', 'gemas de apoio'],
  'Meta Skill Gem': ['metagemas', 'gemas meta', 'meta skill gems'],
  'Body Armour': ['armaduras', 'armaduras corporais', 'armaduras de torso', 'body armors'],
  'One Hand Mace': ['macas de uma mao', 'one handed maces'],
  'Two Hand Mace': ['macas de duas maos', 'two handed maces'],
  'One Hand Sword': ['espadas de uma mao', 'one handed swords'],
  'Two Hand Sword': ['espadas de duas maos', 'two handed swords'],
  Amulet: ['amuleto', 'amuletos'],
  Belt: ['cintos', 'cinto'],
  Boots: ['botas'],
  Bow: ['arcos'],
  Buckler: ['broqueis'],
  CrestShield: ['escudos de brasao'],
  Crossbow: ['bestas'],
  Dagger: ['adagas'],
  Focus: ['focos'],
  Gloves: ['luvas'],
  Helmet: ['elmos', 'capacetes'],
  Jewel: ['joias', 'joia'],
  LifeFlask: ['frascos de vida'],
  ManaFlask: ['frascos de mana'],
  Map: ['pedras de caminho', 'pedras do caminho', 'pedras-guia', 'waystone'],
  Omen: ['pressagios', 'omens'],
  Quiver: ['aljavas'],
  Relic: ['reliquias'],
  Ring: ['aneis', 'anel'],
  Sceptre: ['cetros', 'cetro', 'scepters', 'scepter'],
  SoulCore: ['augments'],
  Spear: ['lancas'],
  StackableCurrency: ['moedas e materiais', 'moeda acumulavel', 'moedas acumulaveis'],
  Staff: ['cajados'],
  Talisman: ['talismas'],
  TowerAugmentation: ['tablets', 'tabuas'],
  TowerShield: ['escudos torre'],
  TrapTool: ['armadilhas'],
  UtilityFlask: ['amuletos de cinto', 'patuas'],
  Wand: ['varinhas'],
  Warstaff: ['bastoes'],
}

export function classMatches(id: string, name: string, input: string) {
  return [id, name, ...(classes[id] ?? [])].some(
    (s) => label(s).replaceAll('-', ' ') === input.replaceAll('-', ' '),
  )
}

// Apelidos manuais para entrada em português, sem traduzir toda a tabela de bases.
// Evite inferir uma base pela classe, pelas propriedades finais ou pelo tipo de dano.
const names = new Map([
  ['cetro chocalhante', 'Rattling Sceptre'],
  ['cetro de chocalho', 'Rattling Sceptre'],
  ['cetro chocalho', 'Rattling Sceptre'],
  ['cetro estoico', 'Stoic Sceptre'],
  ['cetro lupino', 'Lupine Sceptre'],
  ['cetro do pressagio', 'Omen Sceptre'],
  ['cetro ocre', 'Ochre Sceptre'],
  ['cetro do santuario', 'Shrine Sceptre'],
  ['cetro de santuario', 'Shrine Sceptre'],
  ['cetro devorador', 'Devouring Sceptre'],
  ['cetro devocional', 'Devotional Sceptre'],
  ['cetro da ira', 'Wrath Sceptre'],
  ['cetro aromatico', 'Aromatic Sceptre'],
  ['cetro consagrado', 'Hallowed Sceptre'],
  ['grevas ornamentadas', 'Ornate Greaves'],
  ['grevas rudes', 'Rough Greaves'],
  ['anel de ferro', 'Iron Ring'],
  ['anel de ouro', 'Gold Ring'],
  ['anel de rubi', 'Ruby Ring'],
  ['anel de safira', 'Sapphire Ring'],
  ['anel de topazio', 'Topaz Ring'],
  ['anel de duas pedras', 'Two-Stone Ring'],
  ['amuleto de jade', 'Jade Amulet'],
  ['amuleto de ouro', 'Gold Amulet'],
  ['bola de fogo', 'Fireball'],
  ['nova de gelo', 'Ice Nova'],
  ['rubi', 'Ruby'],
  ['esmeralda', 'Emerald'],
  ['safira', 'Sapphire'],
])

export function baseName(raw: string) {
  const name = label(raw)
    .replace(/\bscepter\b/g, 'sceptre')
    .replace(
      /^(?:pedra (?:de|do) caminho|pedra-guia) \((?:grau|tier|nivel) (\d+)\)$/,
      'waystone (tier $1)',
    )
  return label(names.get(name) ?? name)
}

export function magicNames(raw: string) {
  const padded = ' ' + raw + ' '
  const options = [padded]
  for (const [alias, name] of names) {
    if (padded.includes(' ' + alias + ' ')) options.push(' ' + label(name) + ' ')
  }
  return options
}

// A tradução identifica a frase inteira. Um grupo sozinho pode representar mais
// de uma habilidade, ou o mesmo atributo pode ser parte de um híbrido.
const phrases: [RegExp, string][] = [
  [
    /^# (?:ao|para o|no|de) nivel (?:de|das) (?:todas (?:as )?)?habilidades (?:de|dos) (?:lacaios?|minions?)$/,
    '# to level of all minion skills',
  ],
  [/^#% (?:de )?(?:espirito|spirit) aumentado$/, '#% increased spirit'],
  [/^aumento de #% (?:do|de|no) (?:espirito|spirit)$/, '#% increased spirit'],
  [/^#% (?:de )?aumento (?:do|de|no) (?:espirito|spirit)$/, '#% increased spirit'],
  [
    /^aliados (?:na sua|em sua|na tua|na) presenca (?:causam|causarao) #% (?:de )?dano aumentado$/,
    'allies in your presence deal #% increased damage',
  ],
  [
    /^aliados (?:na sua|em sua|na tua|na) presenca causam #% (?:de )?aumento (?:de|do|no) dano$/,
    'allies in your presence deal #% increased damage',
  ],
  [
    /^aliados (?:na sua|em sua|na tua|na) presenca regeneram # (?:de )?vida por segundo$/,
    'allies in your presence regenerate # life per second',
  ],
  [/^# (?:de |a |ao |para a )?(vida|mana) maxima(?: adicional)?$/, '# to maximum $1'],
  [/^#%? (?:de )?velocidade de movimento(?: aumentada)?$/, '#% increased movement speed'],
  [/^#% (?:de )?aumento (?:da|de|na) velocidade de movimento$/, '#% increased movement speed'],
  [
    /^#% (?:de |a |para )?resistencia (?:a|ao|contra) (fogo|gelo|frio|raio|relampago|caos)$/,
    '#% to $1 resistance',
  ],
  [/^# (?:de |a |ao |para )?(forca|inteligencia|destreza)$/, '# to $1'],
  [
    /^concede (?:a )?habilidade: nivel # pureza (?:de|do|da) (fogo|gelo|raio)$/,
    'grants skill: level # purity of $1',
  ],
  [
    /^#% (?:de |a )?resistencias? (?:a|ao) (fogo|gelo) e (?:a |ao )?(gelo|raio)$/,
    '#% to $1 and $2 resistances',
  ],
]
const vocabulary = new Map([
  ['vida', 'life'],
  ['fogo', 'fire'],
  ['gelo', 'cold'],
  ['frio', 'cold'],
  ['raio', 'lightning'],
  ['relampago', 'lightning'],
  ['caos', 'chaos'],
  ['forca', 'strength'],
  ['inteligencia', 'intelligence'],
  ['destreza', 'dexterity'],
])
export function phrase(shape: string) {
  for (const [pattern, english] of phrases) {
    if (pattern.test(shape)) {
      return shape
        .replace(pattern, english)
        .replace(/\b\w+\b/g, (word) => vocabulary.get(word) ?? word)
        .replace('purity of cold', 'purity of ice')
    }
  }
  return shape
}
