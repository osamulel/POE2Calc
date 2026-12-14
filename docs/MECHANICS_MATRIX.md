# Inventário por origem das ações

**1.0.0 Hotfix 9, Conquerors of Wraeclast, 14/12/2026.** O [inventário pesquisado](../data/reference/actions.json) contém 865 registros em 41 famílias. Há indícios suficientes de acesso ao serviço ou recurso em 610 registros, 245 aguardam confirmação e 10 estão excluídos. A contagem cobre a amostra pesquisada. A quantidade total de ações, exceções de bases e combinações possíveis no jogo segue desconhecida.

Para saber o que chega ao tutorial, consulte a [matriz por classe](ITEMS_MATRIX.md), o [cruzamento completo](../data/normalized/matrix.csv) e o [relatório de cobertura](../data/normalized/coverage.json). A presença de um recurso no mercado por si só jamais valida o efeito, os pesos de sorteio ou a implementação. As [regras](CRAFTING_RULES.md) e [interações](INTERACTIONS.md) delimitam o alcance das evidências.

## Como os registros foram obtidos

1. Fixamos a [versão e os nove hotfixes](GAME_VERSION.md) no índice atual da GGG. A revisão das remoções precedeu a seleção de ações.
2. A busca por origem partiu das [categorias de currency](https://poe2db.tw/us/Currency), [itens utilizáveis](https://poe2db.tw/us/Stackable_Currency), [versão 1.0.0](https://poe2db.tw/us/Version_1.0.0), materiais, Omens, Augments, gemas e classes do [RePoE](https://repoe-fork.github.io/poe2/). Identificamos 696 usos diretos de recursos, 89 conversões de três entradas iguais e 80 outras operações, como serviços de NPCs e interações em encontros. Há 48 registros sem ID de material específico, incluindo escolhas, acesso e serviços com entradas variáveis.
3. Consultamos as instruções de cada item, as receitas das bancadas, os vínculos de Essence no Path of Building e o filtro NeverSink. Um material transacionado pode corroborar o acesso. O [recorte do PoE2Scout](../scripts/research/exchange-evidence.json) contém 600 IDs observados no snapshot 458932, após exigir volume positivo em ambos os lados do par. Conservamos o hash da resposta e os identificadores para auditoria. O preço vem do [módulo de mercado](MARKET.md). A ausência de negociação deixa a obtenção em aberto.
4. Comparamos a lista por origem com o inventário por classes, propriedades, bases, pools e excluídos. A [auditoria offline](../scripts/research/verify.py) exige que toda classe e todo recurso citado em uma ação disponível existam no catálogo. A revisão dos implícitos revelou exceções de capacidade, habilidade variável, qualidade, encaixe e origem exclusiva registradas em [interações](INTERACTIONS.md).
5. Conferimos a saída ponta a ponta da bancada, da instilação, de três variantes de encaixes em gemas e da qualidade de uma gema. A cobertura registrada por ação e classe exige casos próprios. Uma operação pode ter centenas de variantes e demonstrar só uma parte da regra.

## Leitura dos registros

| Campo                                                                   | Interpretação                                                                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`, `name`, `family`, `patch`, `origin`                               | Identidade do uso e sua origem. Nomes repetidos são possíveis. A aplicação direta de um material e a sua criação na bancada têm IDs diferentes.                                                                                                                                |
| `classIds`, `requirement`                                               | Escopo condicional. O alvo pode ser uma entrada, um produto ou um item já em uso. Lista vazia inclui casos ligados ao encontro ou ao personagem. A ausência de uma classe permanece desconhecida.                                                                              |
| `resourceIds`, `quantity`, `outputId`, `outputCount`                    | Materiais e resultados identificados, quando aplicáveis. Contar repetições nas receitas 3 para 1. Ouro, estoque, sala, desbloqueio e outras condições podem depender da observação do jogador. Um campo vazio jamais autoriza assumir custo zero.                              |
| `effect`, `trigger`, `lookup`, `nextAction`                             | Efeito resumido, gatilho, vínculo ao catálogo e etapa seguinte conhecida. Para uma receita executável valem as transições e instruções verificadas no motor.                                                                                                                   |
| `minimumModifierLevel`, `maximumItemLevel`, `limit`, `level`, `sockets` | Limites específicos. Um nível de gema, um nível de modificador, um requisito de personagem e um Item Level têm sentidos diferentes.                                                                                                                                            |
| `availability`                                                          | `available` para operação ou recurso corroborado, `unknown` para acesso não demonstrado, `unavailable` para exclusão fundamentada.                                                                                                                                             |
| `status`, `reason`, `sources`                                           | Evidência da afirmação delimitada pelo motivo. `CONFIRMED` indica fonte direta, `CROSS_VALIDATED` cotejo de fontes, `CONFLICTING` divergência, `UNVERIFIED` informação pendente. Um registro pode ter status elevado para a existência e distribuição desconhecida.            |
| `distribution`, `estimate`                                              | 460 efeitos determinísticos sob condições, 67 escolhas, 45 efeitos condicionados, 3 observações, 288 distribuições desconhecidas e 2 estimativas de sobrevivência identificadas com `ESTIMATED`. A ação determinística também requer validação de acesso e de compatibilidade. |

## Famílias pesquisadas

Os totais abaixo correspondem ao inventário de pesquisa deste patch. A coluna de acesso mede `available`. Uma ação como Instil representa muitas combinações. Cada par de conversão da bancada tem sua própria linha pela diferença de entradas e saídas.

| Família           |   Total |  Acesso | Pendente | Excluída | Origem ou objeto de revisão                             |
| ----------------- | ------: | ------: | -------: | -------: | ------------------------------------------------------- |
| access            |      18 |       0 |       18 |        0 | Fragmentos, Signets, provas, chaves e passivas de Atlas |
| acquisition       |       5 |       2 |        3 |        0 | Trade, vendedor, Ritual, aposta e Beacon                |
| affixes           |      18 |      18 |        0 |        0 | Currency e níveis Greater e Perfect                     |
| alloys            |      13 |      13 |        0 |        0 | Expedition e modificador garantido                      |
| augment-sockets   |       1 |       1 |        0 |        0 | Artificer’s Orb                                         |
| augments          |     319 |     199 |      116 |        4 | Runes, Soul Cores, Idols, Legacies, Eyes e Mists        |
| auxiliary-effects |       9 |       5 |        4 |        0 | Efeitos de Omens ligados a eventos ou ao personagem     |
| breach            |       5 |       0 |        5 |        0 | Wombgifts, Hiveblood e Genesis Tree                     |
| castle            |      21 |       2 |       19 |        0 | Varric, tesouro, marcas e Reforging Bench               |
| class-specific    |       2 |       2 |        0 |        0 | Assassin e Martial Artist                               |
| combine           |       9 |       6 |        3 |        0 | Pilhas, Tower of Origins e bigorna                      |
| conversion        |       4 |       4 |        0 |        0 | Fluxes de resistência                                   |
| copy              |       1 |       1 |        0 |        0 | Mirror of Kalandra                                      |
| corruption        |       6 |       6 |        0 |        0 | Vaal Orb e variantes do Temple                          |
| desecration       |      13 |      12 |        1 |        0 | Materiais de Abyss e Well of Souls                      |
| encounter         |       7 |       5 |        2 |        0 | Cofre, Atlas, chefe, castelo e Remnant                  |
| essences          |      82 |      78 |        4 |        0 | Magic para Rare ou substituição em Rare                 |
| exchange          |      14 |       0 |       14 |        0 | Venda, desencantamento e fracionamento                  |
| extraction        |       1 |       1 |        0 |        0 | Orb of Extraction                                       |
| fracture          |       1 |       1 |        0 |        0 | Fracturing Orb                                          |
| gem-sockets       |       3 |       3 |        0 |        0 | Jeweller’s Orbs                                         |
| gems              |      65 |      51 |       14 |        0 | Corte, Reshape e Fluxes de nível                        |
| identify          |       1 |       1 |        0 |        0 | Scroll of Wisdom                                        |
| infusion          |       4 |       4 |        0 |        0 | Qualidade além do limite                                |
| instilling        |       2 |       1 |        1 |        0 | The Withered Willow e exceção Raven-Touched             |
| jewel-crafting    |      26 |      26 |        0 |        0 | Delirium, Basic e Time-Lost Jewels                      |
| omens             |      36 |      23 |        8 |        5 | Gatilhos de crafting de Ritual e Abyss                  |
| preview           |       1 |       1 |        0 |        0 | Hinekora’s Lock                                         |
| quality           |      31 |      31 |        0 |        0 | Qualidade comum e Catalysts                             |
| recombination     |       1 |       0 |        0 |        1 | Recombinator desativado                                 |
| reforge           |      99 |      93 |        6 |        0 | Forgemaster’s Bench                                     |
| runeforging       |      16 |      11 |        5 |        0 | Verisium Anvil, minérios e brasões                      |
| runeshaping       |       1 |       0 |        1 |        0 | Inscrição de Runeshapes                                 |
| sacrifice         |       4 |       3 |        1 |        0 | Melhoria do encantamento com perda de afixo             |
| sagas             |       5 |       4 |        1 |        0 | Expedition Logbook                                      |
| salvage           |       1 |       0 |        1 |        0 | Salvage Bench                                           |
| siphon            |       1 |       1 |        0 |        0 | Vaal Siphoner                                           |
| special           |       1 |       0 |        1 |        0 | Albino Rhoa Feather sem efeito de craft comprovado      |
| temple            |      15 |       0 |       15 |        0 | Ações locais do Temple of Atziri                        |
| unique            |       1 |       1 |        0 |        0 | Orb of Chance                                           |
| unique-recipes    |       2 |       0 |        2 |        0 | The Taming e Grasping Mail por combinação especial      |
| **Total**         | **865** | **610** |  **245** |   **10** |                                                         |

## Divergências mantidas visíveis

- A [GGG](https://pathofexile2.com/community/post/683/comment/1453) retirou Vision Runes e quatro Omens de Waystone, com os nomes também relacionados no [anúncio de filtros](https://pathofexile2.com/community/post/1420). A regra de remoção das runas alcança a família inteira, incluindo a variante Perfect. Há resíduos no cliente, na tabela de bancada e no mercado. As quatro runas e os Omens of Chaotic Quantity, Rarity, Monsters e Effectiveness estão bloqueados.
- A página do [Recombinator](https://poe2db.tw/us/Recombinator) ainda descreve o mecanismo. O índice de [Expedition](https://poe2db.tw/us/Expedition) informa desativação. Nenhuma reativação foi localizada no lançamento ou nos hotfixes. A bancada e Omen of Recombination seguem bloqueados, com evidência comunitária e sem nova confirmação oficial.
- [Tempered Rune](https://poe2db.tw/us/Tempered_Rune) é encontrada nos dados, sem confirmação suficiente de acesso. A ausência de preço não comprova desativação. As duas conversões dessa família e as duas de Vision foram retiradas dos 93 pares de atualização levantados na [tabela da bancada](https://poe2db.tw/us/Reforging_Bench).
- Dois IDs aparecem como Crimson Copper. Bloodstone of Sevira tem descrição vazia. Em Bloodvial of Sevira, efeito e instruções discordam sobre Belt e Ring. O uso individual dos materiais de castelo permanece pendente mesmo com a conquista e a função geral da bancada documentadas pela GGG.
- O levantamento não cobriu todas as ofertas de NPCs, combinações de Omens, efeitos de todos os únicos, alternativas de salas e da árvore de Breach, passivas de personagem ou serviços vinculados à progressão. Há pesos naturais comunitários para parte dos conjuntos, com [origem por base](research/WEIGHTS_DATA.md). Confira as [fontes e licenças](DATA_SOURCES.md) e a [revisão de pesos](../data/normalized/weight-review.json).

## Evidência adicional da versão 0.2.0

Os testes de [substituição de afixos](research/AFFIX_EXTENSION.md) acrescentam 152 pares com tutorial, 147 deles verificados. A [matriz](ITEMS_MATRIX.md) conserva os cinco pares em disputa. A cobertura de adições naturais é registrada separadamente com 291 casos estimados em 552 combinações de variante e classe. Esses casos correspondem a 220 pares de ação e classe, dos quais 180 também têm efeito verificado em outro teste. Somá-los novamente duplicaria a cobertura.

## Reprodução

Com um checkout contendo o catálogo e as referências, execute `python3 scripts/research/verify.py` sem rede. Para comparar as referências com as fontes brutas de hashes fixados, recupere-as com `python3 scripts/ingestion/sync.py --fetch-only` e rode `python3 scripts/research/actions.py --check`. O gerador sem a opção de conferência sobrescreve as referências locais. O utilitário `python3 scripts/research/evidence.py resposta.json` lê uma resposta de [SnapshotPairs](https://api.poe2scout.com/poe2/Leagues/Conquerors%20of%20Wraeclast/SnapshotPairs) e imprime somente IDs, snapshot e hash para revisão. Uma nova coleta pode observar um intervalo de mercado diferente.

Com as dependências instaladas, `pnpm exec tsx scripts/research/recipes.ts` verifica 1.052 casos no catálogo real. Os testes fornecem apenas as quantidades exatas em estoque, sem cotação sintética. Conferem a solução, compras, quantidades, consumo, instruções, fonte, transições e satisfação do objetivo. A validação é de software, sem execução dentro do cliente. Gere a matriz com `pnpm data:coverage` e aplique [o processo de atualização](PATCH_UPDATE.md) para uma nova revisão.
