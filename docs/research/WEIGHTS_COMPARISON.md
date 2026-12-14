# Pesos de afixos naturais e teste do cetro

Revisão de 14/12/2026 para [1.0.0 Hotfix 9, Conquerors of Wraeclast](../GAME_VERSION.md). **A GGG confirmou que o bônus de nível dos lacaios passou a ser prefixo nos cetros.** A frequência de geração dos quatro tiers na liga atual continua incerta. Uma estimativa pode aproveitar a série histórica desde que a receita identifique a transferência de sufixo para prefixo e as hipóteses de sorteio.

O [levantamento por base](WEIGHTS_DATA.md) conserva as quatro lacunas nas tabelas diretas. Para um cetro mágico ilvl 55 que já tenha +3, o [teste de adição de Espírito](NATURAL_ROLLS.md#teste-isolado-com-3-já-presente) dispensa a transferência histórica porque o grupo de lacaios já está ocupado.

## Origem das evidências

- As [notas da GGG, seção Item Changes](https://pathofexile2.com/community/post/683/comment/1453) documentam a mudança de lado. O [RePoE 1.0.0.2.8](https://repoe-fork.github.io/poe2/) fornece o tipo, a classe, os grupos de exclusão, as tags, o nível e os intervalos. Os valores 0 e 1 em `spawn_weights` do [arquivo local](../../data/raw/mods.json) indicam elegibilidade. O nome do campo pode induzir a um uso incorreto.
- [PoE2DB](https://poe2db.tw/us/weightings) e [Craft of Exile](https://www.craftofexile.com/weightings?game=poe2) atribuem as medições de equipamentos a Krakenbul e Prohibited Library, por meio das probabilidades do Recombinator. A [documentação da planilha histórica](https://github.com/solven-eu/craft_simulator/blob/c0ffdbba21d522ceb29dac5d306d7c711da50714/docs/sources.md) identifica a versão 0.4. As duas páginas não publicam amostra por tier do cetro na liga 1.0. A [situação da bancada](../MECHANICS_MATRIX.md) limita a reprodução do levantamento.
- Para Charms, Jewels, Tablets e Waystones, o [Craft of Exile](https://www.craftofexile.com/weightings?game=poe2) descreve classificação dos modificadores de itens anunciados, arredondamento por patamares e normalização entre bases. Preço, utilidade, venda seletiva e alterações anteriores do item podem distorcer a frequência observada.
- [Morce Faster, contagens registradas em 21/09/2026](https://github.com/Dboire9/POE2_HTC/blob/9b51c720f5f5c0f642ef8c162c01da268f117c3d/data/tablets/morce-faster.json) traz uma amostra distinta de 19.147 afixos em três tipos de Precursor Tablet. A proporção de prefixos foi de 5.460/10.947 em Ritual, 2.622/5.000 em Overseer e 1.628/3.200 em Temple. O agregado não fornece a ordem de cada rolagem, vagas livres, grupos bloqueados ou uma amostra da liga atual. Não permite identificar o mecanismo de seleção do lado em cetros.

## Conferência por classe

Comparei os 51 conjuntos originais de [pesos por base](../../data/reference/weights.json) com a [tabela histórica do DivBelt de 10/07/2026](https://github.com/jordanrlee/divbelt/blob/04f557d552cb9222ffb691ef54d65b082787f947/packages/crafting/data/weights.json). O [projeto documenta](https://github.com/jordanrlee/divbelt/blob/04f557d552cb9222ffb691ef54d65b082787f947/packages/crafting/README.md) a origem no PoE2DB. O objetivo foi detectar erros de associação entre IDs e classes. A origem compartilhada impede interpretar a concordância como nova medição.

1. Para cada conjunto, recuperar a classe via `basePools` e [catálogo](../../data/current/catalog.json). Em Body Armour, Boots, Gloves e Helmet, acrescentar a tag de defesa à chave da classe, como `Boots|str_armour`. Comparar as variantes elementais de Staff e Wand com a respectiva classe mãe. Usar Crossbow para Trarthan Cannon.
2. Para cada ID de tier, excluir as exceções `classes[chave].none`. Buscar primeiro `classes[chave].weights[id]` e depois `defaults[id]`. Considerar somente valores maiores que 1 neste cotejo.
3. Havia 6.762 pares de conjunto e tier. `LifeLeechLocal5` e `ManaLeechLocal5` estavam na lista de exceções de Bow e Crossbow, excluindo seis pares quando se inclui Trarthan Cannon. Os **6.756 pares comparáveis coincidiram**, sendo 6.620 nos demais conjuntos e 136 na variante Trarthan Cannon. Em 644 pares, o valor específico da classe diferia do padrão. Um mesmo tier pode participar de vários conjuntos.

As 1.030 bases desse recorte cobriam 20 das 36 classes com alguma linha natural no catálogo. Isso mede presença de dados, sem atestar que todas as rolagens de cada base têm distribuição completa. A comparação histórica não cobre as outras 16 classes. Aplicar um peso global é arriscado mesmo quando o ID coincide. Por exemplo, `EnergyShieldRechargeRate4` tem peso 500 em botas de destreza e inteligência e 1.000 nas de inteligência pura.

## Transferência histórica do cetro

Nos 15 cetros do catálogo, as 150 linhas de tier naturais têm a mesma elegibilidade por base antes do corte por nível. As 146 linhas com peso diretamente associado coincidiram com o [arquivo histórico do cetro](https://github.com/solven-eu/craft_simulator/blob/c0ffdbba21d522ceb29dac5d306d7c711da50714/data/poe2/by-base/sceptre.mods.json) por ID e nível. Os demais quatro pares exigem comparar `GlobalMinionSpellSkillGemLevelWeaponN` e `GlobalMinionSpellSkillGemLevelWeaponPrefixN`, com `N` de 1 a 4. Na build 1.0.0.2.8, somente `name`, `generation_type` e `spawn_weights` diferem dentro de cada par. O ID antigo tem a geração desativada.

| Bônus de nível | ilvl mínimo | Peso histórico do sufixo |
| -------------- | ----------: | -----------------------: |
| +1             |           2 |                      750 |
| +2             |          25 |                      500 |
| +3             |          55 |                      250 |
| +4             |          78 |                      100 |

O [relatório de inferência do POE2_HTC para 1.0.0](https://github.com/Dboire9/POE2_HTC/blob/9b51c720f5f5c0f642ef8c162c01da268f117c3d/docs/refresh-1.0.0-inferred-weights.md) chegou ao mesmo pareamento. O próprio relatório separa 1.008 entradas inferidas e 124 sem equivalente. Nas 456 transferências entre classes de armas, 86 apresentaram divergências entre as referências e 18 dependeram de inferências anteriores. Não há base para generalizar a transferência do cetro a qualquer arma, sobretudo quando o patch também alterou os valores ou a quantidade de tiers.

## Hipóteses de seleção

O modelo de referência filtra classe, tags da base, origem, ilvl, restrições da moeda, grupos ocupados, vagas da raridade de saída e lado imposto pela ação. Cada tier legal entra uma única vez. Para um tier de peso `w` dentro de uma linha de peso total `L`, lado de peso `S` e total geral `W`, o modelo ponderado dá

```text
P(tier) = (S / W) × (L / S) × (w / L) = w / W
```

Essa decomposição equivale a sortear diretamente um tier. Ela explica por que o número de linhas de uma classe, sozinho, não define a chance de escolher um prefixo. Após cada rolagem, recalcular os conjuntos e remover todos os tiers dos grupos bloqueados, inclusive quando o valor obtido ficou abaixo da meta.

- O [POE2_HTC](https://github.com/Dboire9/POE2_HTC/blob/9b51c720f5f5c0f642ef8c162c01da268f117c3d/docs/ALGORITHM.md) e a [implementação de Regal Orb no CraftPath](https://github.com/WladHD/pyoe2-craftpath/blob/2afee3d377ca8ff2a81810f94f275bd0a7240144/src/calc/matrix/happy_path_impl/propagators/regal_orb.rs) somam os pesos dos tiers elegíveis dos dois lados abertos.
- O [PoE2Brain](https://github.com/lifan-builds/poe2brain/blob/59534c348b546615cf6f0e948a3e86e99bf04b57/src/poe2brain/crafting/odds.py) também oferece a alternativa de sortear o lado com 50% para cada um, quando ambos estão disponíveis. A [ação Exalted Orb de outro simulador](https://github.com/solven-eu/craft_simulator/blob/c0ffdbba21d522ceb29dac5d306d7c711da50714/engine/actions.js) aproxima o peso de cada lado pelo produto do peso total e da quantidade de vagas livres.
- Esses projetos documentam hipóteses distintas. Falta uma série de rolagens controladas da versão atual que permita distingui-las. Se a ação obriga um lado, seu peso vira o denominador. Se um concorrente elegível tiver peso desconhecido, a probabilidade completa permanece indeterminada.

## Cálculo de controle com pesos históricos

O cenário assume que os quatro pesos antigos se mantiveram após a mudança de lado. Partida em cetro normal, sem afixos, com **Orb of Transmutation comum seguida de Regal Orb comum**. A meta exige as linhas naturais de nível de lacaios ≥ +3 e Espírito aumentado ≥ 40%. Ambas são prefixos e pertencem a grupos diferentes. Regal usa as vagas de raro. Augmentation em um mágico que já tem prefixo só acrescentaria sufixo. O exemplo mede exclusivamente a chance de concluir nessas duas ações.

Em ilvl 55 há 106 tiers, com 33.500 de peso em prefixos e 47.200 em sufixos. O grupo de lacaios soma 1.500 e a parte favorável pesa 250. O grupo de Espírito puro soma 4.000. Admitindo valores inteiros equiprováveis na faixa 39–44, cinco de seis valores atendem à meta. O tier 45–50 atende por inteiro. O peso favorável é `600 × 5/6 + 400 = 900`. O cálculo conta as duas ordens possíveis.

```text
P(lacaios e depois Espírito) = 250/80700 × 900/(80700 − 1500)
P(Espírito e depois lacaios) = 900/80700 × 250/(80700 − 4000)
P(ambos) = 0,00007155410485 ≈ 0,00715541%
```

| ilvl | Tiers elegíveis | Peso de prefixos | Peso de sufixos | Chance ponderada | Chance se o lado for 50/50 |
| ---: | --------------: | ---------------: | --------------: | ---------------: | -------------------------: |
|   55 |             106 |           33.500 |          47.200 |      0,00715541% |                0,01093908% |
|   78 |             145 |           41.100 |          57.750 |      0,00886278% |                0,01340995% |
|   82 |             150 |           41.200 |          60.550 |      0,00870785% |                0,01390803% |

A segunda coluna de probabilidades troca `S/W` por `1/2` em cada sorteio. A diferença entre as colunas mostra sensibilidade à hipótese. Ela não constitui intervalo de confiança. O ilvl 78 libera +4. Até 82 também entram outros concorrentes, o que pode reduzir a chance da dupla.

Como controle das variantes em ilvl 55, a [lista de ações](../../data/reference/actions.json) dá mínimos 44 para Greater Orb of Transmutation e 35 para Greater Regal Orb. Preservando o melhor tier quando o mínimo eliminaria o tipo inteiro, os totais iniciais são 18.750 e 25.150, respectivamente. A dupla dá `250/18750 × 400/24900 + 400/18750 × 250/24750`, cerca de 0,04296783% no modelo ponderado.

## Como distinguir as hipóteses em jogo

Uma coleta prospectiva pode registrar a primeira Orb of Transmutation comum de cada cetro normal de ilvl 55, sem alterações externas. Fixar previamente patch, classe, base, nível e tamanho da amostra. Registrar **todos** os resultados em ordem, com lado, ID de tier e valores, inclusive falhas. O primeiro sorteio é mais informativo sobre o lado que a observação de itens prontos para venda.

Como desenho de teste, em 400 rolagens independentes o modelo ponderado prevê 41,51% de prefixos e o alternativo prevê 50%. Sob 50%, a probabilidade binomial de observar até 179 ou pelo menos 221 prefixos é 4,02%. Sob `33500/80700`, essa região tem probabilidade de 91,35%. **Esses números são previsões.** Os pesos de entrada também afetam a escolha do lado e esse teste isolado não confirma cada peso. Uma segunda coleta deve comparar as frequências condicionais por linha, tier e valor, com amostra dimensionada para os eventos raros.

## Uso e limites

Os [requisitos §§ 6.2, 6.5, 8.1, 21.5 e 26.3](../REQUIREMENTS.md) permitem estimativas rastreáveis. Identificar `ESTIMATED` em toda probabilidade e custo dependente delas, preservar lacunas e recalcular a cobertura após mudanças de patch. Uma simulação que reproduza a fórmula verifica a implementação sob as mesmas hipóteses.

Esta revisão usou os projetos de terceiros como referências de comparação. O [POE2_HTC](https://github.com/Dboire9/POE2_HTC/blob/9b51c720f5f5c0f642ef8c162c01da268f117c3d/LICENSE) declara AGPL-3.0 e não identifiquei permissão separada para os arquivos de dados. O [repositório do espelho de Krakenbul](https://github.com/solven-eu/craft_simulator/blob/c0ffdbba21d522ceb29dac5d306d7c711da50714/LICENSE) declara CC BY-NC-SA 4.0. O [DivBelt](https://github.com/jordanrlee/divbelt/blob/04f557d552cb9222ffb691ef54d65b082787f947/README.md) declara MIT para seu projeto e identifica o PoE2DB como origem dos pesos em sua tabela. A licença de um simulador não resolve os direitos de terceiros sobre o material original. Consultar as [condições e atribuições das fontes](../DATA_SOURCES.md). A comparação não incorporou código ou tabelas desses simuladores ao catálogo.
