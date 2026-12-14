# Afixos naturais e probabilidades de uso de orbes

**PoE 2 · 1.0.0 Hotfix 9 · Conquerors of Wraeclast · 14/12/2026**

A [GGG](https://pathofexile2.com/community/post/683/comment/1453) mudou os níveis de gemas de lacaios em cetros para **prefixos**. O aumento de Espírito também ocupa um prefixo. No caso comum, o cetro precisa chegar a Rare para satisfazer simultaneamente esses dois objetivos com afixos naturais. O menor Item Level para uma linha de +3 é 55. Uma entrada Magic já com essa linha permite calcular estimativas para o próximo craft de Espírito mesmo sem saber a frequência com que se obtém +3.

As porcentagens deste relatório são **estimativas condicionais**. Faltam medidas do servidor para os pesos do patch, a escolha entre prefixos e sufixos e a distribuição dos números dentro de cada faixa. A aritmética exata de um cenário não elimina essas incertezas.

## Verificação de versão e fontes

Em 14/12, às 13h27 de Brasília, consultei novamente o [índice público de notas](https://pathofexile2.com/community/patch-notes). A revisão do lançamento e dos nove hotfixes confirmou a [versão registrada](../GAME_VERSION.md) até o [Hotfix 9](https://pathofexile2.com/community/post/7232). A checagem de títulos e das 91 remoções oficiais passou. Os textos não publicam probabilidades de geração por tier. A migração de sufixos para prefixos também afeta modificadores de nível de gemas em Wand, Staff e Focus. Uma correspondência baseada só no nome da linha pode ligar a família errada.

| Evidência                                                                                                                                                                                                                                                                                      | O que permite concluir                                                                                                                                                                                                   | Limite                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [RePoE](https://repoe-fork.github.io/poe2/), compilação 1.0.0.2.8, [bases](https://repoe-fork.github.io/poe2/base_items.min.json), [modificadores](https://repoe-fork.github.io/poe2/mods.min.json) e [conjuntos por base](https://repoe-fork.github.io/poe2/mods_by_base.min.json)            | Classes, tags, grupos, tipo, lado, nível mínimo, IDs e faixas. Identificadores dos materiais e texto de uso.                                                                                                             | Verificados 2.354 IDs naturais distintos no catálogo desta revisão. As entradas de spawn_weights somam 4.037 ocorrências de 1 e 2.801 de 0. Nenhum desses IDs apresenta generation_weights. Os indicadores de elegibilidade não quantificam frequência. |
| [Path of Building, ModItem.lua v0.26.0](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/ModItem.lua)                                                                                                                                                      | Conferência da estrutura por ID quando disponível, inclusive os dois alvos do cetro.                                                                                                                                     | Outra conversão dos dados do jogo. Não é uma amostra independente de crafts.                                                                                                                                                                            |
| [PoE2DB, Weightings](https://poe2db.tw/us/weightings), [Craft of Exile, Weightings](https://www.craftofexile.com/weightings?game=poe2) e [créditos da versão beta](https://beta.craftofexile.com/about?game=poe2)                                                                              | Ambos atribuem os pesos a Krakenbul e à comunidade Prohibited Library. A metodologia publicada menciona inferência por recombinação e, para bases sem esse mecanismo, classificação e normalização de anúncios de troca. | Há sobreposição de origem. Dois sites com o mesmo número não equivalem a duas medições. O Recombinator permanece desativado nesta revisão.                                                                                                              |
| [Craft of Exile, atualizações](https://beta.craftofexile.com/changelog?game=poe2) e [guia da calculadora](https://beta.craftofexile.com/calculator-usage?game=poe2)                                                                                                                            | Em 12/12 o autor indicou dados para 1.0.0.1. O guia descreve estados iniciais, permutações e resultados para requisitos configurados.                                                                                    | A data dos dados não demonstra nova medição de cada peso. A [página de desenvolvedores](https://beta.craftofexile.com/developers?game=poe2) informa ausência de API. O guia não expõe uma distribuição do servidor.                                     |
| [Planilha de Krakenbul](https://docs.google.com/spreadsheets/d/1QSAu0A-ZKcHFlQ5QCcUJSMb0ebXq1nxpGRUVgHXVjW8/edit) e [registro de inferência do POE2_HTC](https://github.com/Dboire9/POE2_HTC/blob/9b51c720f5f5c0f642ef8c162c01da268f117c3d/docs/refresh-1.0.0-inferred-weights.md#L616)        | A planilha se identifica como WEIGHTS + ILVLS 0.4. O segundo projeto explicita que transferiu os quatro pesos de lacaios do lado antigo na versão 0.5.0.                                                                 | As duas referências identificam a origem histórica. Não usar como prova de pesos vigentes em 1.0.                                                                                                                                                       |
| [POE2_HTC, algoritmo](https://github.com/Dboire9/POE2_HTC/blob/9b51c720f5f5c0f642ef8c162c01da268f117c3d/docs/ALGORITHM.md#L39-L57) e [overlay-poe2, incertezas](https://github.com/adrane06-commits/overlay-poe2/blob/8b8b36af85453ec75d89b92a35d67ee21ea60a08/docs/INCERTITUDES.md#L120-L143) | O sorteio conjunto ponderado de tiers dos lados abertos é uma hipótese documentada. O segundo projeto mediu divergências entre a tabela de pesos e a calculadora de terceiros.                                           | Projetos comunitários. Reproduzir outra calculadora verifica uma implementação, sem demonstrar o algoritmo real. Nenhum código desses projetos é necessário para aplicar as fórmulas abaixo.                                                            |

Em anúncios há seleção por preço, desejabilidade, identificação, qualidade, ilvl, evento de origem, raridade das peças, número de modificadores e decisão de listar ou manter a peça. A amostra também pode misturar itens já trabalhados com itens recém-gerados. Ajustar preços, arredondar pesos ou normalizar classes semelhantes pode reduzir a variância aparente e preservar ou introduzir vieses. Não converter a contagem de anúncios diretamente em probabilidade de Exalted Orb.

## 1. Primeiro determinar o conjunto elegível

Em uma peça identificada e modificável, usar a raridade após a operação para contar vagas. Conferir se o nível do item admite a variante da moeda. A quantidade de linhas que o jogo exibe não basta para contar afixos híbridos.

| Operação                                                                   | Entrada e saída em condições comuns                                                                                                   | Piso de Greater | Piso de Perfect |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------: | --------------: |
| [Orb of Transmutation](https://www.poe2wiki.net/wiki/Orb_of_Transmutation) | Normal para Magic com um afixo. Um dos dois lados disponíveis.                                                                        |              44 |              70 |
| [Orb of Augmentation](https://www.poe2wiki.net/wiki/Orb_of_Augmentation)   | Magic com um afixo. Acrescenta um afixo do lado livre.                                                                                |              44 |              70 |
| [Regal Orb](https://www.poe2wiki.net/wiki/Regal_Orb)                       | Magic para Rare, preserva as linhas anteriores e adiciona uma. Pode acrescentar outro prefixo mesmo quando já havia um na peça Magic. |              35 |              50 |
| [Exalted Orb](https://www.poe2wiki.net/wiki/Exalted_Orb)                   | Rare com vaga. Adiciona um novo afixo. Um lado cheio restringe a escolha ao outro.                                                    |              35 |              50 |

As versões básicas não têm esse piso adicional. Os valores acima convergem com a tabela de [Stackable Currency](https://poe2db.tw/us/Stackable_Currency) e os tooltips. Os textos narrativos antigos de [Greater Transmutation](https://www.poe2wiki.net/wiki/Greater_Orb_of_Transmutation) e [Greater Augmentation](https://www.poe2wiki.net/wiki/Greater_Orb_of_Augmentation) ainda mencionam 55 em trechos explicativos. O valor exibido no próprio quadro de cada moeda é 44. Não confundir o piso com nível de drop da moeda ou requisito do personagem.

### Corte de nível e exceção por tipo

O [tooltip atual de Minimum Modifier Level](https://poe2db.tw/us/Minimum_Modifier_Level) estabelece a restrição do ilvl de entrada e a exceção quando o piso eliminaria um tipo inteiro. A [wiki de Perfect Exalted Orb](https://www.poe2wiki.net/wiki/Perfect_Exalted_Orb) detalha a permanência do melhor tier permitido pelo ilvl. A interpretação do melhor tier quando o tier absoluto mais alto está acima do ilvl é uma inferência a partir dessa descrição. Falta teste observacional específico para todas as fronteiras.

1. Rejeitar a operação se o ilvl for menor que o piso da moeda. Por exemplo, Perfect Orb of Transmutation requer ilvl pelo menos 70.
2. Partir apenas dos modificadores naturais admitidos pela base e pelo estado. Restringir pelos lados abertos, pelos grupos incompatíveis com linhas já presentes e por efeitos ativos. Não usar o alvo do usuário para remover resultados indesejados do denominador.
3. Para cada **tipo** elegível, eliminar os tiers acima do ilvl. Sem tiers elegíveis, o tipo permanece ausente.
4. Entre os tiers restantes desse tipo, manter os que atingem ou superam o piso. Se o conjunto ficar vazio, manter o melhor tier desse tipo entre os compatíveis com o ilvl. Exigir uma ordem de tiers conhecida quando houver empate.
5. Antes do próximo sorteio, atualizar linhas, grupos, capacidade e recursos. Um grupo removido do conjunto deixa de contribuir com todos os seus tiers.

Para uma base fixa deste catálogo, cada família natural identificada por modifier.id corresponde a um tipo do RePoE. Só AssassinCoin apresentou mais de uma família para um mesmo tipo. Há 23 grupos com tipos distintos fora de AssassinCoin. Logo, a chave de exclusão entre afixos e a chave usada na exceção do piso cumprem funções diferentes. As tags sozinhas são insuficientes. Há 71 famílias naturais de AssassinCoin e uma de UltimatumKey com níveis empatados e ordem de tiers pendente.

### Omens e restrições especiais

- [Sinistral Exaltation](https://www.poe2wiki.net/wiki/Omen_of_Sinistral_Exaltation) restringe a prefixos e [Dextral Exaltation](https://www.poe2wiki.net/wiki/Omen_of_Dextral_Exaltation) a sufixos. Ativar antes do uso e contabilizar o Omen no disparo. O recurso e as instruções constam do [inventário](../../data/reference/actions.json) e do [recorte de trocas](../../scripts/research/exchange-evidence.json). As páginas de [Greater](https://www.poe2wiki.net/wiki/Greater_Exalted_Orb) e [Perfect](https://www.poe2wiki.net/wiki/Perfect_Exalted_Orb) relacionam os dois efeitos. Não oferecer o lado cheio.
- [Omen of Greater Exaltation](https://www.poe2wiki.net/wiki/Omen_of_Greater_Exaltation) acrescenta duas linhas. Os efeitos de lado e de piso também se aplicam à segunda. A simulação exige dois sorteios com atualização de grupos e vagas. Quando falta espaço para as duas linhas ou há efeitos de Catalyst, não extrapolar a regra da adição simples.
- [Sinistral Coronation](https://www.poe2wiki.net/wiki/Omen_of_Sinistral_Coronation) e [Dextral Coronation](https://www.poe2wiki.net/wiki/Omen_of_Dextral_Coronation) aparecem como drop disabled. Não encontrei reativação nas notas de 1.0.0 nem confirmação de negociação no recorte da liga. A existência dos nomes e das instruções históricas não habilita a escolha de lado para Regal.
- [Raridade](https://www.poe2wiki.net/wiki/Rarity) e [Modifier](https://www.poe2wiki.net/wiki/Modifier) dão a capacidade comum de um prefixo e um sufixo em Magic, três de cada em Rare. A entrada Magic sem afixo após uma remoção requer verificação própria. A descrição de Augmentation fala em Magic com uma linha. Não encontrei confirmação suficiente do caso vazio para Augmentation ou Regal.
- [Jewels](https://www.poe2wiki.net/wiki/Jewel) raros comuns têm dois espaços de cada lado. A base e o tipo Time-Lost importam. Há exceções de capacidade por corrupção e Liquid Contempt. [Waystones](https://www.poe2wiki.net/wiki/Waystone) comuns chegam a três de cada lado. Não foi verificada obtenção legal de [T16 sem corrupção](https://www.poe2wiki.net/index.php?title=Waystone_%28Tier_16%29&oldid=126441). [Tablets](https://www.poe2wiki.net/wiki/Tablet) dependem de Reverse Transcription ou Partial Translation para Rare, chegando a quatro afixos com ambas. Todos os tiers naturais pesquisados para Jewel, Map e Tablet têm nível de modificador 1. Isso não determina o ilvl de cada peça nem comprova que uma variante de moeda possa ser usada.
- [Grasping Mail](https://www.poe2wiki.net/wiki/Grasping_Mail) combina grupos de Body Armour, Ring e Genesis Tree. Exige um conjunto próprio. Conferir também as [bases com capacidade ou implícitos especiais](../INTERACTIONS.md) e componentes capazes de alterar o conjunto. Sem estado suficiente para reconstruí-lo, omitir a chance.

## 2. Separar regras de jogo de hipóteses de probabilidade

Considere cada ID de tier elegível uma vez, com peso positivo wᵢ. A hipótese usada nos exemplos é sortear conjuntamente todos os tiers dos lados disponíveis. Para o evento desejado, qᵢ é a fração do resultado numérico do tier que o atende. A probabilidade estimada é a soma de wᵢ × qᵢ dividida pela soma de wᵢ. Também se pode sortear o tipo pelo total de seus pesos e depois o tier por seus pesos condicionais, pois o resultado matemático é o mesmo. Um sorteio equiprovável de tipos não tem essa propriedade.

- Com dois lados abertos não encontrei prova de que o servidor escolha prefixo e sufixo com chances iguais, na proporção das vagas restantes ou pela soma relativa dos pesos. A hipótese conjunta faz a chance de prefixo ser a massa de prefixos dividida pela massa total. Uma hipótese de escolha prévia do lado produz outro valor. Informar a hipótese com o resultado.
- Se faltar peso para um candidato elegível, não o descartar nem atribuir peso 1. A chance dependente do denominador fica desconhecida. Se o grupo já estiver bloqueado ou o lado cheio, a ausência daquele peso pode ser irrelevante para a próxima operação.
- Se toda a faixa atende, qᵢ vale 1. Se não houver interseção, vale 0. Para uma meta que corta a faixa, uma estimativa uniforme inteira usa a contagem dos inteiros aceitos dividida pela contagem dos inteiros possíveis, incluindo os extremos. A uniformidade ainda carece de validação. Sem ela, calcular limites inferior e superior usando 0 e 1 para os casos parciais. Esses limites pressupõem os pesos da hipótese e não são intervalos de confiança.
- A granularidade precisa refletir a unidade interna da propriedade. Em modificadores híbridos, uma linha ocupa uma posição e pode alterar vários atributos. Não há prova geral de independência dos valores simultâneos, de sua ordem de arredondamento ou da uniformidade dos números exibidos. Uma faixa parcial em um atributo derivado exige modelo próprio.
- Observar o resultado e recalcular antes de outro uso. Para dois passos adaptativos, somar à probabilidade do primeiro sucesso as probabilidades de cada falha multiplicadas pela chance condicional da continuação naquele estado. Uma falha que ocupa o grupo desejado pode impedir o segundo acerto.

## 3. Caso de conferência em cetro

Cruzei as cinco combinações de tags de Sceptres no RePoE com as 15 bases do catálogo. As cinco têm os mesmos 150 IDs naturais, 74 tiers de nove famílias de prefixos e 76 tiers de treze famílias de sufixos. A disponibilidade por ilvl muda. O caso abaixo usa Rattling Sceptre comum, sem efeito adicional. O alvo escolhido para o cálculo é **pelo menos +3 em lacaios e pelo menos 40% na linha simples de Espírito**.

| Afixo natural                    | Grupo ou ID                                                                 | Consequência                                                                                                                                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| +3 to Level of all Minion Skills | GlobalMinionSpellSkillGemLevelWeaponPrefix3, grupo IncreaseSocketedGemLevel | Prefixo T2, ilvl 55. T1 concede +4 a partir de 78. Para exatamente +3, não contar +4.                                                                                                                                        |
| 39–44% increased Spirit          | LocalIncreasedSpiritPercent4                                                | Prefixo T5, ilvl 33. Se os seis inteiros forem equiprováveis, 5/6 atendem a pelo menos 40% e 1/6 atende a exatamente 40%.                                                                                                    |
| 45–50% increased Spirit          | LocalIncreasedSpiritPercent5                                                | Prefixo T4, ilvl 46. Toda a faixa atende ao mínimo de 40%. Nenhum valor atende a exatamente 40%.                                                                                                                             |
| Espírito e Mana                  | LocalIncreasedSpiritAndMana                                                 | Grupo diferente, com a mesma estatística local de Espírito e máximo de 38% no melhor tier. Pode contribuir em conjunto com outra linha para o Espírito total. Uma meta de soma exige reunir as contribuições da propriedade. |

O [registro de +3 no Path of Building](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/src/Data/ModItem.lua#L916) confirma o prefixo, o nível 55 e o valor. Há uma diferença importante entre os formatos. O campo `group` do PoB traz `GlobalIncreaseMinionSpellSkillGemLevelWeapon`, que corresponde ao campo `type` do RePoE nesse ID. Para excluir afixos incompatíveis usei a lista `groups` do RePoE, que contém `IncreaseSocketedGemLevel`.

Entre ilvl 70 e 77, Perfect Transmutation admite o tier de +3 pela exceção do piso. A partir de 78 o tier de +4 já é elegível e substitui +3 no conjunto dessa variante. Com ilvl 55, Perfect Transmutation é ilegal. Perfect Regal é permitido e pode adicionar o tier de Espírito de nível 46, por ser o melhor disponível desse tipo abaixo do piso de 50.

### Quantidade de tiers antes dos bloqueios

Cada célula mostra **prefixos / sufixos**. As colunas representam o corte após validar o ilvl, sem grupo ocupado. O traço indica piso acima do nível do item. Contagens não são pesos ou probabilidades.

| ilvl |  Básico | Piso 35 | Piso 44 | Piso 50 | Piso 70 |
| ---: | ------: | ------: | ------: | ------: | ------: |
|   54 | 49 / 52 | 16 / 16 | 14 / 13 |  9 / 13 |       — |
|   55 | 50 / 56 | 16 / 20 | 14 / 15 |  9 / 13 |       — |
|   59 | 51 / 61 | 17 / 25 | 15 / 17 |  9 / 13 |       — |
|   70 | 66 / 67 | 32 / 31 | 30 / 23 | 22 / 18 |  9 / 13 |
|   77 | 71 / 73 | 37 / 37 | 35 / 29 | 27 / 24 |  9 / 13 |
|   78 | 72 / 73 | 38 / 37 | 36 / 29 | 28 / 24 |  9 / 13 |
|   82 | 74 / 76 | 40 / 40 | 38 / 32 | 30 / 27 | 11 / 13 |

### Teste isolado com +3 já presente

A [referência comunitária de pesos](../../data/reference/weights.json) cotejada com [Sceptres](https://poe2db.tw/us/Sceptres#ModifiersCalc) forneceu 146 de 150 pesos em 14/12. Faltaram precisamente os quatro tiers de lacaios. O estado inicial já tem um desses tiers. O grupo ocupado retira a família dos sorteios seguintes, de modo que nenhuma das estimativas abaixo precisa supor seu peso. Se a origem for uma compra, ainda é necessário confirmar a oferta e somar o custo de aquisição.

Em um cetro **Magic ilvl 55 com apenas o prefixo +3**, Augmentation só oferece sufixos. Regal pode produzir o segundo prefixo. Com o modelo conjunto, obtive estes resultados sem consultar a implementação do motor.

| Operação inicial  | Tiers elegíveis | Massa de prefixos | Massa de sufixos | Massa de sucesso para ≥40% | Estimativa |
| ----------------- | --------------: | ----------------: | ---------------: | -------------------------: | ---------: |
| Regal Orb         |             103 |            32.000 |           47.200 |      400 + 600 × 5/6 = 900 |   1,13636% |
| Greater Regal Orb |              35 |             8.800 |           16.100 |                        400 |   1,60643% |
| Perfect Regal Orb |              21 |             4.200 |           10.300 |                        400 |   2,75862% |

O caso básico varia de 0,50505% a 1,26263% se a fração que passa dentro dos 39–44% for desconhecida. Se a meta for **exatamente 40%**, a hipótese uniforme produz 100/79.200, ou 0,12626%, com Regal comum. Os outros dois cortes excluem o tier de nível 33 nesse ilvl e dão zero para exatamente 40% na linha pura.

A hipótese de lado altera a resposta. Com Perfect Regal, sortear inicialmente cada lado com metade da probabilidade produziria 0,5 × 400/4.200, ou 4,76190%, em vez dos 2,75862% do sorteio conjunto. Não é possível escolher entre esses modelos pelo texto do item. Para um Rare com somente +3 e um Omen of Sinistral Exaltation ativo, Perfect Exalted Orb daria 400/4.200, ou 9,52381%, sob ambos os modelos de escolha de lado.

### Duas ações e sensibilidade ao ilvl

Esta simulação independente serve de referência para políticas que reaproveitam a peça após uma falha. O caso de teste parte do mesmo Magic com +3, usa Perfect Regal e, em caso de falha, Perfect Exalted com Sinistral Exaltation. Para ilvl 55, os ramos após a primeira aplicação são os seguintes.

| Resultado da primeira ação                  | Massa do ramo entre 14.500 | Continuação para ≥40% |
| ------------------------------------------- | -------------------------: | --------------------: |
| Espírito direto                             |                        400 |               Sucesso |
| Qualquer sufixo                             |                     10.300 |             400/4.200 |
| Mana simples                                |                      1.000 |             400/3.200 |
| Um dos quatro grupos de dano adicionado     |                      2.000 |             400/3.700 |
| Dano aumentado ou Espírito híbrido com Mana |                        800 |             400/3.800 |

A soma dos ramos dá **12,457787%** de êxito nessa política. O segundo gasto só ocorre em 14.100/14.500 das tentativas. Por exemplo, se o primeiro sorteio conceder Mana simples, o peso de 1.000 desse grupo sai do denominador de prefixos. Multiplicar duas chances marginais ou repetir o mesmo denominador perderia essa dependência.

Repeti a enumeração para os níveis 55 a 82 e para os nove pares de variantes de Regal e Exalted, com o segundo passo sempre restrito por Sinistral. A comparação mantém somente esta política, estes pesos e a entrada com +3 já adquirido. As melhores probabilidades estimadas nesse conjunto limitado mostram por que o nível mínimo do alvo não resolve a busca inteira.

| ilvl da entrada | Melhor par nesse recorte | Chance estimada |
| --------------: | ------------------------ | --------------: |
|              55 | Perfect e Perfect        |       12,45779% |
|              58 | Perfect e Perfect        |       12,98882% |
|              59 | Perfect e Perfect        |       13,09711% |
|              60 | Greater e Greater        |        7,22812% |
|              70 | Greater e Greater        |        5,84185% |
|              82 | Greater e Greater        |        6,59347% |

Ao nível 60 a linha de Espírito de nível 60 entra no corte de 50 e a de 46 deixa de ser a exceção. Mudanças em outros tipos também alteram o denominador. Para generalizar a comparação, incluir os limites de ilvl de todas as famílias admitidas pela base, os pisos de moeda e os intervalos de preço ou de oferta. A tabela não inclui custo de mercado, rotas de recuperação, novas linhas adicionais ou alternativas de origem. Não demonstra um ótimo global.

## Reprodução e validação pendente

A conferência independente usou os [hashes das fontes](../../data/reference/sources.json), os IDs naturais de mods_by_base, os campos type, groups, generation_type e required_level de mods e os pesos disponíveis no conjunto Sceptres. Para reproduzir os números, aplicar a seleção da seção 1 e a soma da seção 2. Para cada ID do primeiro passo, retirar seus grupos e recalcular o denominador do segundo. Um acerto encerra a tentativa. Se um Espírito direto abaixo da meta ocupar o grupo no primeiro passo, uma nova adição simples não consegue repetir esse grupo. A atualização futura de pesos exige refazer os números de conferência.

A validação no jogo ainda exige registrar tentativas consecutivas sem selecionar só os acertos, separando patch, base, ilvl, afixos, grupos livres, moeda e Omens. O teste mais informativo compara estados com massas muito diferentes nos dois lados, repete com lado forçado e observa os valores dentro do tier de 39–44%. Reportar amostras, contagens e intervalos por cenário. Simulação do modelo interno só controla a aritmética da implementação.
