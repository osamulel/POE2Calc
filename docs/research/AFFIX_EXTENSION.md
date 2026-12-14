# Substituição, anulação e contagem de afixos

**PoE 2 · 1.0.0 Hotfix 9 · Conquerors of Wraeclast · 14/12/2026**

A conferência da [versão atual](../GAME_VERSION.md) partiu das [notas oficiais](https://pathofexile2.com/community/patch-notes), das [mudanças do lançamento](https://pathofexile2.com/community/post/683/comment/1453) e do [Hotfix 9](https://pathofexile2.com/community/post/7232). As regras abaixo usam os recursos disponíveis no [inventário de ações](../../data/reference/actions.json) e os IDs do [catálogo ativo](../../data/current/catalog.json), obtidos do RePoE 1.0.0.2.8 e do Path of Building v0.26.0.

O motor pode garantir um resultado mesmo quando uma parte da peça é sorteada. Uma operação com probabilidade 1 nesta extensão garante somente as metas aceitas em **todas** as saídas compatíveis. O jogador precisa conferir o que sobrou e importar novamente a peça para tomar uma decisão que dependa de uma linha desconhecida.

## Quando a essência troca uma linha

Considere um Rattling Sceptre Rare de nível de item 82 com dois prefixos, +3 ao nível das habilidades de lacaios e 45–50% de aumento de Espírito, e um sufixo de Inteligência. Para manter os dois prefixos e acrescentar pelo menos 15% de efeito de aura, o tutorial recomenda ativar o [Omen of Dextral Crystallisation](https://poe2db.tw/us/Omen_of_Dextral_Crystallisation) e aplicar [Perfect Essence of Command](https://poe2db.tw/us/Perfect_Essence_of_Command). Inteligência é o único sufixo removível. A essência concede um sufixo com 15–20%. Uma meta de 16% pode falhar e fica sem garantia. A receita começa com os dois prefixos já presentes. A obtenção deles por sorteio é tratada em [Afixos naturais](NATURAL_ROLLS.md).

No teste de orçamento, a essência custa 4 Ex e o jogador possui o Omen. A compra adicional custa 4 Ex. Os preços e o estoque desse cenário são sintéticos.

A [regra de essências](https://www.poe2wiki.net/index.php?title=Essence&oldid=133316), os verbetes de [Sinistral](https://www.poe2wiki.net/index.php?title=Omen_of_Sinistral_Crystallisation&oldid=139127) e [Dextral](https://www.poe2wiki.net/index.php?title=Omen_of_Dextral_Crystallisation&oldid=139126), o [texto de Sinistral no PoE2DB](https://poe2db.tw/us/Omen_of_Sinistral_Crystallisation) e as notas da GGG sustentam três opções.

| Opção                     | Candidatos à perda         | Linhas preservadas com certeza            |
| ------------------------- | -------------------------- | ----------------------------------------- |
| Essência sem Omen         | Todos os afixos removíveis | Apenas as que estejam fora desse conjunto |
| Sinistral Crystallisation | Prefixos                   | Todos os sufixos                          |
| Dextral Crystallisation   | Sufixos                    | Todos os prefixos                         |

A classe e a essência definem a nova linha. O lado da perda pode ser diferente do lado da entrada. O motor verifica a capacidade e a exclusão de grupos para cada retirada possível. Com três sufixos, uma nova linha de sufixo exige a garantia de remoção de um sufixo. Um Omen redundante é omitido quando a seleção de candidatos já coincide com a opção sem Omen.

A entrada precisa ser Rare identificada, modificável e com afixos naturais conhecidos, sem fratura, linha especial ou efeito pendente. O grupo do destino deve estar livre antes da troca. A exigência de nível de item pelo menos igual ao nível do modificador concedido é uma margem conservadora enquanto faltarem confirmações para itens de nível inferior. O requisito de nível do personagem é uma grandeza diferente.

A [Essence of the Breach](https://poe2db.tw/us/Essence_of_the_Breach) recebe tratamento próprio. As [notas de lançamento](https://pathofexile2.com/community/post/683/comment/1453) e o [verbete revisado](https://www.poe2wiki.net/index.php?title=Essence_of_the_Breach&oldid=137387) indicam uma linha fraturada de +20% à qualidade máxima. A peça mantém a qualidade medida antes da troca. Uma meta de obter uma fratura pode ser satisfeita com essa linha em Ring ou Amulet elegível.

### Valores divergentes de Essence of Hysteria

O [PoE2DB](https://poe2db.tw/us/Essence_of_Hysteria) e o catálogo concordam entre si. A [revisão da wiki](https://www.poe2wiki.net/index.php?title=Essence_of_Hysteria&oldid=131808) tem diferenças na tabela de mecânica ou no texto apresentado. As fontes identificam o mesmo afixo.

| Classe      | PoE2DB e catálogo                                         | Divergência na wiki                                              |
| ----------- | --------------------------------------------------------- | ---------------------------------------------------------------- |
| Quiver      | 36–40% de aumento de dano com habilidades de arco         | 43–50%                                                           |
| Body Armour | (64–97) a (98–145) de dano físico de espinhos             | O texto descritivo começa a segunda faixa em 98 e a tabela em 97 |
| Focus       | 20–23% de aumento da taxa de recarga do escudo de energia | O texto descritivo indica 20–23% e a tabela 41–45%               |

Nesses três casos, a receita informa o conflito e mostra só a identidade do modificador. Uma exigência de tier ou valor para a linha bloqueia a troca. Os três pares de essência e os dois pares de Crystallisation em Quiver permanecem sem verificação na matriz. Em Body Armour e Focus há testes independentes de Crystallisation com outras essências.

## Contagem e proteção de linhas

O [Orb of Annulment](https://www.poe2wiki.net/index.php?title=Orb_of_Annulment&oldid=55376) remove uma linha por uso. Os Omens de [Sinistral Annulment](https://www.poe2wiki.net/index.php?title=Omen_of_Sinistral_Annulment&oldid=129133) e [Dextral Annulment](https://www.poe2wiki.net/index.php?title=Omen_of_Dextral_Annulment&oldid=129132) restringem a seleção ao lado escolhido. Cada uso direcionado consome um novo Omen e uma esfera. Uma [linha fraturada](https://www.poe2wiki.net/index.php?title=Fracturing_Orb&oldid=137383) identificada fica de fora do sorteio.

Para um conjunto de n candidatos e q remoções, o motor mantém as linhas externas ao conjunto e registra n − q sobreviventes em `unknownAffixes`. Uma troca por essência também registra a nova linha. Se houver vários sobreviventes possíveis, o motor não presume a presença ou a ausência de um afixo específico. Isso vale também para metas proibidas. O lote de anulações exige pelo menos uma linha restante. Para liberar vagas específicas em lote, todos os candidatos devem estar no lado desejado.

O [Omen of Greater Exaltation](https://www.poe2wiki.net/index.php?title=Omen_of_Greater_Exaltation&oldid=110510) adiciona duas linhas em conjunto com Exalted Orb, Greater Exalted Orb ou [Perfect Exalted Orb](https://www.poe2wiki.net/wiki/Perfect_Exalted_Orb). O teste de capacidade usa grupos naturais distintos exclusivos por lado, desconta grupos bloqueados e reserva espaço para cada linha desconhecida. Havendo menos de duas vagas garantidas, a receita não inclui a opção dupla. A contagem dispensa pesos e não promete um modificador específico.

### Nível mínimo e exceções

O [texto de Minimum Modifier Level](https://poe2db.tw/us/Minimum_Modifier_Level) separa duas verificações. O nível do item precisa alcançar o mínimo da moeda. Ao aplicar o corte, se todos os tiers elegíveis de um tipo forem excluídos, o melhor tier daquele tipo disponível para o nível da peça continua elegível. Assim, o corte pode mudar a distribuição de tiers sem reduzir a quantidade de grupos disponíveis para preencher vagas.

O teste de regressão com Waystone T1 e Perfect Orb of Transmutation usa nível de item 82 e confirma que a existência exclusiva de linhas de nível 1 não esvazia o conjunto. Com nível de item 69 a mesma tentativa é bloqueada pelo piso de 70. Esse teste exercita a regra de contagem em uma entrada controlada. A disponibilidade das variantes avançadas em Waystones, Tablets e Jewels ainda requer confirmação específica no jogo. A extensão não registra verificação dessas combinações na matriz.

O motor recusa a [Waystone T16](https://www.poe2wiki.net/index.php?title=Waystone_%28Tier_16%29&oldid=126441) sem corrupção por falta de via de aquisição confirmada e a [Grasping Mail](https://www.poe2wiki.net/wiki/Grasping_Mail) e variantes com modificadores de anel por falta do conjunto especial completo. Também exige pelo menos uma linha para Augmentation e Regal. Interações com Alloys, acúmulo de Omens e casos especiais de Coronation ficam de fora. A remoção seguida de sorteio por [Chaos Orb](https://www.poe2wiki.net/index.php?title=Chaos_Orb&oldid=55366), inclusive com [Whittling](https://www.poe2wiki.net/index.php?title=Omen_of_Whittling&oldid=129042), não garante que o grupo removido fique ausente. Falta evidência para modelar a nova linha nessa situação.

## Reprodução da evidência

O [teste de integração](../../tests/crafting/affix-extension.test.ts) percorre 80 associações de 18 Perfect Essences e 18 associações de quatro Corrupted Essences. Cada associação usa dois Omens diferentes, uma peça Rare de nível 82 e um prefixo e um sufixo conhecidos. Os 196 percursos passam por grafo, otimização, receita, consumo dos dois recursos, avanço e validação final das metas. A cada execução, o teste compara os recursos realmente usados e a classe com o [registro de evidências](../../tests/crafting/validated-affix-extension.json).

São 98 pares de essência e classe e 54 pares de Omen e classe, em 27 classes. Dos 152 pares distintos, 147 foram verificados no escopo descrito. Os cinco conflitos pendentes são os de Hysteria acima. Os testes adicionais de anulação, quantidade, limites e proteções não aumentam esse total. A [matriz](../ITEMS_MATRIX.md) agrega essas evidências sem misturar a contagem separada de [estimativas de sorteio natural](NATURAL_COVERAGE.md).

```sh
pnpm exec vitest run tests/crafting/affix-extension.test.ts tests/crafting/engine.test.ts
pnpm data:coverage
```

Após revisar uma mudança de versão, regenere o registro com `POE2CALC_WRITE_AFFIX_EXTENSION=1 pnpm exec vitest run tests/crafting/affix-extension.test.ts`, confira as diferenças e repita os comandos acima.
