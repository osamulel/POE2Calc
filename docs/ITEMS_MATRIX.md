# Cobertura de itens e resultados

Gerado por `pnpm data:coverage` para 1.0.0 Hotfix 9 em Conquerors of Wraeclast.

Os 5921 registros brutos e 18697 modificadores de todos os domínios incluem resíduos, monstros, placeholders e conteúdo de outros sistemas. Eles não são denominadores de cobertura do jogo. A completude global segue indeterminada.

O catálogo inclui 56 classes com 2829 bases ou recursos, 1100 famílias de afixos por pool e 2382 IDs de mod distintos. 1340 IDs coincidiram em posição, tipo e nível com ModItem do Path of Building. Há 2382 IDs sem peso conhecido.

Há 73 essências com pelo menos uma associação e 197 efeitos pendentes entre todas as classes brutas. Há ainda 517 entradas de únicos sem validação de origem. Consulte `data/normalized/inventory.json` para exclusões, IDs e motivos.

Foram cruzados 865 registros de ação e 56 classes, totalizando 48440 pares. 4844 são condicionais, 43036 aguardam evidência e 560 são excluídos por indisponibilidade da ação.

Cada linha de `data/normalized/matrix.csv` remete ao ID em `data/reference/actions.json`, com variante, fontes, acesso, recursos, efeito, distribuição e motivo. “Condicional” significa que há indício de uso nessa classe e que a base e o estado ainda precisam passar pelas regras. Uma classe omitida não implica proibição.

As colunas de validação contabilizam apenas evidências cadastradas em `data/reference/validated-cases.json`, `data/reference/validated-research.json` e, quando presentes, `tests/crafting/validated-engine.json`, `tests/crafting/validated-affix-extension.json`, `tests/crafting/validated-services.json`, `tests/crafting/validated-well.json`, `tests/crafting/validated-catalysts.json`, `tests/integration/qa-cases.json` e `tests/integration/validated-necromancy.json`. Para Necromancy, os casos verificam a aplicação com o material e a reserva do lado até a observação. A distribuição das ofertas permanece desconhecida. Um teste avulso não prova cobertura de toda a classe. Sem caso registrado, uma integração existente continua pendente de auditoria. `data/normalized/coverage.json` lista os IDs sem caso vinculado.

| Etapa com evidência | Ações com caso | Fração do inventário de ações | Pares com caso |
|---|---:|---:|---:|
| engine | 490 | 56.6% | 3587 |
| planner | 490 | 56.6% | 3587 |
| tutorial | 490 | 56.6% | 3587 |
| verified | 488 | 56.4% | 3552 |

## Inventário por classe

| Classe | ID | Bases | Afixos por pool | Condicionais | Desconhecidos | Excluídos | Verificados |
|---|---|---:|---:|---:|---:|---:|---:|
| Skill Gems | `Active Skill Gem` | 274 | 0 | 52 | 803 | 10 | 44 |
| Amulets | `Amulet` | 21 | 36 | 109 | 746 | 10 | 68 |
| Coin | `AssassinCoin` | 2 | 197 | 1 | 854 | 10 | 0 |
| Map Fragments | `AtlasCurrency` | 2 | 0 | 0 | 855 | 10 | 0 |
| Belts | `Belt` | 15 | 21 | 89 | 766 | 10 | 51 |
| Body Armours | `Body Armour` | 233 | 47 | 183 | 672 | 10 | 141 |
| Boots | `Boots` | 134 | 40 | 189 | 666 | 10 | 149 |
| Bows | `Bow` | 30 | 31 | 198 | 657 | 10 | 153 |
| Breachstones | `Breachstone` | 1 | 0 | 0 | 855 | 10 | 0 |
| Wombgifts | `BrequelFruit` | 5 | 0 | 0 | 855 | 10 | 0 |
| Bucklers | `Buckler` | 34 | 19 | 156 | 699 | 10 | 118 |
| Crest Shields | `CrestShield` | 30 | 22 | 161 | 694 | 10 | 121 |
| Crossbows | `Crossbow` | 28 | 35 | 196 | 659 | 10 | 150 |
| Daggers | `Dagger` | 22 | 32 | 193 | 662 | 10 | 148 |
| Expedition Logbook | `Expedition2Logbooks` | 1 | 0 | 4 | 851 | 10 | 4 |
| Foci | `Focus` | 34 | 19 | 167 | 688 | 10 | 125 |
| Gloves | `Gloves` | 134 | 50 | 199 | 656 | 10 | 155 |
| Helmets | `Helmet` | 164 | 46 | 195 | 660 | 10 | 154 |
| Incubators | `IncubatorStackable` | 1 | 0 | 0 | 855 | 10 | 0 |
| Transcendent Arm | `IncursionArm` | 6 | 0 | 0 | 855 | 10 | 0 |
| Transcendent Leg | `IncursionLeg` | 6 | 0 | 0 | 855 | 10 | 0 |
| Trial Coins | `ItemisedSanctum` | 5 | 0 | 0 | 855 | 10 | 0 |
| Jewels | `Jewel` | 8 | 316 | 82 | 773 | 10 | 26 |
| Life Flasks | `LifeFlask` | 9 | 12 | 15 | 840 | 10 | 13 |
| Mana Flasks | `ManaFlask` | 9 | 11 | 15 | 840 | 10 | 13 |
| Waystones | `Map` | 16 | 108 | 45 | 810 | 10 | 25 |
| Map Fragments | `MapFragment` | 7 | 0 | 0 | 855 | 10 | 0 |
| Meta Skill Gem | `Meta Skill Gem` | 17 | 0 | 52 | 803 | 10 | 24 |
| Omen | `Omen` | 38 | 0 | 0 | 855 | 10 | 0 |
| One Hand Maces | `One Hand Mace` | 30 | 35 | 196 | 659 | 10 | 150 |
| One Hand Swords | `One Hand Sword` | 23 | 34 | 193 | 662 | 10 | 148 |
| Pinnacle Keys | `PinnacleKeyStackable` | 10 | 0 | 1 | 854 | 10 | 1 |
| Quivers | `Quiver` | 11 | 16 | 65 | 790 | 10 | 27 |
| Relics | `Relic` | 7 | 39 | 14 | 841 | 10 | 11 |
| Rings | `Ring` | 28 | 33 | 106 | 749 | 10 | 66 |
| Sceptres | `Sceptre` | 15 | 23 | 138 | 717 | 10 | 93 |
| Augment | `SoulCore` | 245 | 0 | 31 | 824 | 10 | 29 |
| Spears | `Spear` | 30 | 33 | 196 | 659 | 10 | 150 |
| Stackable Currency | `StackableCurrency` | 271 | 0 | 55 | 800 | 10 | 53 |
| Staves | `Staff` | 14 | 33 | 162 | 693 | 10 | 114 |
| Support Gems | `Support Skill Gem` | 574 | 0 | 6 | 849 | 10 | 6 |
| Talismans | `Talisman` | 26 | 35 | 195 | 660 | 10 | 149 |
| Targes | `Targe` | 30 | 22 | 162 | 693 | 10 | 122 |
| Tablet | `TowerAugmentation` | 8 | 86 | 14 | 841 | 10 | 7 |
| Tower Shields | `TowerShield` | 34 | 20 | 161 | 694 | 10 | 121 |
| Traps | `TrapTool` | 22 | 28 | 86 | 769 | 10 | 48 |
| Two Hand Maces | `Two Hand Mace` | 29 | 35 | 195 | 660 | 10 | 149 |
| Two Hand Swords | `Two Hand Sword` | 28 | 34 | 193 | 662 | 10 | 148 |
| Inscribed Ultimatum | `UltimatumKey` | 4 | 12 | 0 | 855 | 10 | 0 |
| Uncut Spirit Gems | `UncutReservationGemStackable` | 17 | 0 | 0 | 855 | 10 | 0 |
| Uncut Skill Gems | `UncutSkillGemStackable` | 20 | 0 | 0 | 855 | 10 | 0 |
| Uncut Support Gems | `UncutSupportGemStackable` | 5 | 0 | 0 | 855 | 10 | 0 |
| Charms | `UtilityFlask` | 13 | 9 | 14 | 841 | 10 | 12 |
| Vault Keys | `VaultKey` | 8 | 0 | 0 | 855 | 10 | 0 |
| Wands | `Wand` | 14 | 33 | 164 | 691 | 10 | 116 |
| Quarterstaves | `Warstaff` | 27 | 30 | 196 | 659 | 10 | 150 |

## Pares por família

| Família | Condicionais | Desconhecidos | Excluídos | Verificados |
|---|---:|---:|---:|---:|
| access | 0 | 1008 | 0 | 0 |
| acquisition | 65 | 215 | 0 | 38 |
| affixes | 561 | 447 | 0 | 420 |
| alloys | 122 | 606 | 0 | 0 |
| augment-sockets | 21 | 35 | 0 | 21 |
| augments | 1899 | 15741 | 224 | 1850 |
| auxiliary-effects | 0 | 504 | 0 | 0 |
| breach | 0 | 280 | 0 | 0 |
| castle | 29 | 1147 | 0 | 0 |
| class-specific | 2 | 110 | 0 | 0 |
| combine | 6 | 498 | 0 | 6 |
| conversion | 108 | 116 | 0 | 48 |
| copy | 27 | 29 | 0 | 27 |
| corruption | 93 | 243 | 0 | 33 |
| desecration | 113 | 615 | 0 | 110 |
| encounter | 1 | 391 | 0 | 0 |
| essences | 645 | 3947 | 0 | 534 |
| exchange | 0 | 784 | 0 | 0 |
| extraction | 22 | 34 | 0 | 22 |
| fracture | 27 | 29 | 0 | 27 |
| gem-sockets | 6 | 162 | 0 | 6 |
| gems | 99 | 3541 | 0 | 65 |
| identify | 34 | 22 | 0 | 34 |
| infusion | 24 | 200 | 0 | 0 |
| instilling | 1 | 111 | 0 | 1 |
| jewel-crafting | 26 | 1430 | 0 | 0 |
| omens | 606 | 1130 | 280 | 152 |
| preview | 27 | 29 | 0 | 0 |
| quality | 65 | 1671 | 0 | 65 |
| recombination | 0 | 0 | 56 | 0 |
| reforge | 121 | 5423 | 0 | 89 |
| runeforging | 32 | 864 | 0 | 0 |
| runeshaping | 0 | 56 | 0 | 0 |
| sacrifice | 27 | 197 | 0 | 0 |
| sagas | 4 | 276 | 0 | 4 |
| salvage | 0 | 56 | 0 | 0 |
| siphon | 3 | 53 | 0 | 0 |
| special | 0 | 56 | 0 | 0 |
| temple | 0 | 840 | 0 | 0 |
| unique | 28 | 28 | 0 | 0 |
| unique-recipes | 0 | 112 | 0 | 0 |

## Adições de afixos com pesos estimados

O [teste de receitas](../scripts/validation/estimated-actions.ts) encontrou **291 casos com receita em 552 combinações de variante e classe** (52.7%). Cada caso usa um item inicial permitido e [pesos comunitários](research/WEIGHTS_DATA.md). O único preço de teste é 1 Exalted por unidade de cada recurso. O orçamento cobre uma aplicação. A prova confere candidatos, chance, transição, compra, instruções e avanço do tutorial tanto no acerto quanto na falha.

As receitas cobrem 14 ações em 20 classes e 220 pares distintos de ação e classe. Uma combinação com Omen contribui para o par da moeda e o do Omen. Desses pares, 180 já têm evidência verificada em outro caso. A auditoria de estimativas é separada das etapas acima e preserva os totais de `verified` e a matriz CSV.

Em 192 combinações a classe não tem conjunto de pesos utilizável. Em 69 a busca não encontrou uma rolagem com todos os pesos necessários. A seleção usa uma base representativa por conjunto e capacidade, do menor nível de base ao nível de item 83, e testa bloqueios de grupos com afixos já presentes. As lacunas indicam o alcance desse teste. O resultado de uma base preparada não assegura o mesmo resultado em uma base limpa.

O teste considera o limite de cada lado da base. No Penumbra Amulet, um sufixo já presente ocupa a única vaga de sufixo após o uso de Regal. Em varinhas e cajados de nível de item 1, o Omen de prefixo pode deixar um único tier de Mana elegível. Nesses casos `goalMin` exige o valor máximo do intervalo e a probabilidade usa valores inteiros equiprováveis.

O [registro por variante e classe](../data/normalized/estimated-actions.json) identifica base, nível, afixos iniciais, alvo, pesos aceitos e totais de cada caso bem-sucedido. `NO_ESTIMATES` e `NO_COMPLETE_DRAW` identificam as duas pendências. Reproduza com `pnpm exec tsx scripts/validation/estimated-actions.ts`. Após revisar mudanças de catálogo ou de pesos, regenere com `pnpm exec tsx scripts/validation/estimated-actions.ts --write` e `pnpm data:coverage`.

| Moeda | Omen | Com receita | Sem estimativas | Sem sorteio completo |
|---|---|---:|---:|---:|
| Orb of Transmutation | — | 7 | 14 | 13 |
| Greater Orb of Transmutation | — | 5 | 14 | 15 |
| Perfect Orb of Transmutation | — | 4 | 14 | 16 |
| Orb of Augmentation | — | 20 | 14 | 0 |
| Greater Orb of Augmentation | — | 20 | 14 | 0 |
| Perfect Orb of Augmentation | — | 18 | 14 | 2 |
| Regal Orb | — | 20 | 9 | 0 |
| Greater Regal Orb | — | 17 | 9 | 3 |
| Perfect Regal Orb | — | 11 | 9 | 9 |
| Exalted Orb | — | 20 | 9 | 0 |
| Exalted Orb | Omen of Sinistral Exaltation | 20 | 9 | 0 |
| Exalted Orb | Omen of Dextral Exaltation | 20 | 9 | 0 |
| Greater Exalted Orb | — | 20 | 9 | 0 |
| Greater Exalted Orb | Omen of Sinistral Exaltation | 18 | 9 | 2 |
| Greater Exalted Orb | Omen of Dextral Exaltation | 20 | 9 | 0 |
| Perfect Exalted Orb | — | 18 | 9 | 2 |
| Perfect Exalted Orb | Omen of Sinistral Exaltation | 18 | 9 | 2 |
| Perfect Exalted Orb | Omen of Dextral Exaltation | 15 | 9 | 5 |

| Classe | Pares distintos com receita | Variantes com receita | Sem estimativas | Sem sorteio completo |
|---|---:|---:|---:|---:|
| `Amulet` | 11 | 15 | 0 | 3 |
| `Belt` | 11 | 15 | 0 | 3 |
| `Body Armour` | 14 | 18 | 0 | 0 |
| `Boots` | 14 | 18 | 0 | 0 |
| `Bow` | 10 | 14 | 0 | 4 |
| `Buckler` | 14 | 18 | 0 | 0 |
| `CrestShield` | 0 | 0 | 18 | 0 |
| `Crossbow` | 11 | 15 | 0 | 3 |
| `Dagger` | 0 | 0 | 18 | 0 |
| `Focus` | 9 | 13 | 0 | 5 |
| `Gloves` | 12 | 16 | 0 | 2 |
| `Helmet` | 14 | 18 | 0 | 0 |
| `Jewel` | 0 | 0 | 18 | 0 |
| `LifeFlask` | 0 | 0 | 6 | 0 |
| `ManaFlask` | 0 | 0 | 6 | 0 |
| `Map` | 0 | 0 | 18 | 0 |
| `One Hand Mace` | 10 | 13 | 0 | 5 |
| `One Hand Sword` | 0 | 0 | 18 | 0 |
| `Quiver` | 13 | 17 | 0 | 1 |
| `Relic` | 0 | 0 | 6 | 0 |
| `Ring` | 11 | 15 | 0 | 3 |
| `Sceptre` | 12 | 16 | 0 | 2 |
| `Spear` | 10 | 14 | 0 | 4 |
| `Staff` | 7 | 8 | 0 | 10 |
| `Talisman` | 10 | 13 | 0 | 5 |
| `Targe` | 0 | 0 | 18 | 0 |
| `TowerAugmentation` | 0 | 0 | 6 | 0 |
| `TowerShield` | 0 | 0 | 18 | 0 |
| `TrapTool` | 0 | 0 | 18 | 0 |
| `Two Hand Mace` | 10 | 13 | 0 | 5 |
| `Two Hand Sword` | 0 | 0 | 18 | 0 |
| `UtilityFlask` | 0 | 0 | 6 | 0 |
| `Wand` | 7 | 8 | 0 | 10 |
| `Warstaff` | 10 | 14 | 0 | 4 |
