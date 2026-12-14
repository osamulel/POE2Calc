# Qualidade por Catalyst

Revisão de 14/12/2026 para [1.0.0 Hotfix 9, Conquerors of Wraeclast](../GAME_VERSION.md). O planejador trata o tipo de qualidade e seu percentual como metas próprias. Uma aplicação do material compatível dá o tipo escolhido. O percentual resultante pode permanecer desconhecido.

## Evidências e conflitos

- As [notas oficiais da GGG](https://pathofexile2.com/community/post/683/comment/1453) estabeleceram o teto global de 50% para a qualidade do item. Também alteraram o modificador de +20% de qualidade máxima da Essence of the Breach para Fractured. Não foi encontrada uma tabela oficial de ganho por uso nas [notas consultadas](https://pathofexile2.com/community/patch-notes).
- Os 26 identificadores de [RePoE, build 1.0.0.2.8](https://repoe-fork.github.io/poe2/base_items.min.json) aparecem no [snapshot de trocas 458932](../../scripts/research/exchange-evidence.json). A verificação das fichas individuais do PoE2DB abaixo confirmou para todos os recursos o mesmo ID, as instruções de aplicação e a cláusula de substituição. As duas bases técnicas podem compartilhar a extração do cliente. A atividade de mercado corrobora disponibilidade sem fornecer probabilidade de obtenção.
- A [wiki de Catalyst, revisão 135766](https://www.poe2wiki.net/index.php?title=Catalyst&oldid=135766) registra a origem no Genesis Tree de Breach e a divisão das famílias. As páginas de [Adaptive](https://www.poe2wiki.net/index.php?title=Adaptive_Catalyst&oldid=130255) e [Refined Flesh](https://www.poe2wiki.net/index.php?title=Refined_Flesh_Catalyst&oldid=129407) descrevem Lavish Wombgift e, para o segundo, os nós Enhanced Creation ou Jewel Catalyst Chance. O plano usa material no estoque ou cotado no mercado. Não presume um número de encontros, Wombgifts ou tentativas de reforja para gerar o tipo desejado.
- A página geral de [Quality, revisão 137593](https://www.poe2wiki.net/index.php?title=Quality&oldid=137593) ainda exclui Jewel numa passagem. A página de [Jewel, revisão 137587](https://www.poe2wiki.net/index.php?title=Jewel&oldid=137587), a seção específica de Catalyst e os textos atuais dos 13 Refined confirmam o uso em Jewel. A instrução de Refined Necrotic na lista da wiki menciona Ring ou Amulet, mas a descrição da própria lista e as duas fichas técnicas atuais indicam Jewel. A wiki também indica pilhas de 10 onde a extração e o PoE2DB indicam 20. A lista de compras conta unidades individuais.

## Material por classe e categoria

Cada célula de material é a ficha consultada. Em [actions.json](../../data/reference/actions.json), os IDs começam com `use.Currency/CurrencyJewelleryQuality` para Ring e Amulet e `use.Currency/CurrencyJewelQuality` para Jewel. A primeira coluna completa o ID e dá o valor de `qualityType`. O nome Refined Breach Ring continua sujeito à classe Ring. A família Refined não se aplica a essa base.

| Tipo      | Ring ou Amulet                                                   | Jewel                                                                            |
| --------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Attack    | [Reaver Catalyst](https://poe2db.tw/us/Reaver_Catalyst)          | [Refined Reaver Catalyst](https://poe2db.tw/us/Refined_Reaver_Catalyst)          |
| Attribute | [Adaptive Catalyst](https://poe2db.tw/us/Adaptive_Catalyst)      | [Refined Adaptive Catalyst](https://poe2db.tw/us/Refined_Adaptive_Catalyst)      |
| Caster    | [Sibilant Catalyst](https://poe2db.tw/us/Sibilant_Catalyst)      | [Refined Sibilant Catalyst](https://poe2db.tw/us/Refined_Sibilant_Catalyst)      |
| Chaos     | [Chayula's Catalyst](https://poe2db.tw/us/Chayulas_Catalyst)     | [Refined Chayula's Catalyst](https://poe2db.tw/us/Refined_Chayulas_Catalyst)     |
| Cold      | [Tul's Catalyst](https://poe2db.tw/us/Tuls_Catalyst)             | [Refined Tul's Catalyst](https://poe2db.tw/us/Refined_Tuls_Catalyst)             |
| Defences  | [Carapace Catalyst](https://poe2db.tw/us/Carapace_Catalyst)      | [Refined Carapace Catalyst](https://poe2db.tw/us/Refined_Carapace_Catalyst)      |
| Fire      | [Xoph's Catalyst](https://poe2db.tw/us/Xophs_Catalyst)           | [Refined Xoph's Catalyst](https://poe2db.tw/us/Refined_Xophs_Catalyst)           |
| Life      | [Flesh Catalyst](https://poe2db.tw/us/Flesh_Catalyst)            | [Refined Flesh Catalyst](https://poe2db.tw/us/Refined_Flesh_Catalyst)            |
| Lightning | [Esh's Catalyst](https://poe2db.tw/us/Eshs_Catalyst)             | [Refined Esh's Catalyst](https://poe2db.tw/us/Refined_Eshs_Catalyst)             |
| Mana      | [Neural Catalyst](https://poe2db.tw/us/Neural_Catalyst)          | [Refined Neural Catalyst](https://poe2db.tw/us/Refined_Neural_Catalyst)          |
| Minion    | [Necrotic Catalyst](https://poe2db.tw/us/Necrotic_Catalyst)      | [Refined Necrotic Catalyst](https://poe2db.tw/us/Refined_Necrotic_Catalyst)      |
| Physical  | [Uul-Netol's Catalyst](https://poe2db.tw/us/Uul-Netols_Catalyst) | [Refined Uul-Netol's Catalyst](https://poe2db.tw/us/Refined_Uul-Netols_Catalyst) |
| Speed     | [Skittering Catalyst](https://poe2db.tw/us/Skittering_Catalyst)  | [Refined Skittering Catalyst](https://poe2db.tw/us/Refined_Skittering_Catalyst)  |

Carapace usa a categoria Defences e menciona Armour, Evasion e Energy Shield. Sibilant usa Caster. Cada tipo melhora a magnitude dos modificadores correspondentes. Uma peça sem linhas dessa categoria pode atingir o tipo pretendido sem melhorar os atributos de interesse.

## Regras de planejamento

1. Exigir uma base modificável Normal, Magic ou Rare, com 0% sem tipo ou um percentual positivo e um tipo reconhecido. Excluir estados protegidos e operações de Desecration pendentes. A meta específica de tipo consome uma unidade e deixa `quality` ausente. Isso preserva a distinção entre valor desconhecido e qualidade zero.
2. A [referência de qualidade](https://poe2db.tw/us/Quality) estabelece 20% como máximo padrão. Os implícitos de Breach Ring e Refined Breach Ring acrescentam 20 e 25 pontos, respectivamente, para 40% e 45%. O modelo se restringe ao limite da base. A troca de categoria no limite permanece pendente de confirmação.
3. Para uma meta numérica, exigir `qualityPerUse` observado pelo jogador nas mesmas condições. Sobre base sem qualidade ou do mesmo tipo, projetar o primeiro número inteiro de aplicações cujo percentual atenda às metas, com saturação no limite. A projeção é condicionada à repetição do ganho. A receita orienta a conferir cada uso e interromper em caso de divergência. Um valor fora da faixa solicitada invalida aquela quantidade. Quando o tipo estiver livre, o otimizador compara as opções legais, os preços e o estoque.
4. Uma troca substitui o tipo anterior. O texto do recurso não esclarece o percentual após a troca. Para prosseguir até um alvo numérico, concluir o tipo, ler a qualidade na peça e reimportá-la. A projeção numérica também exclui afixos desconhecidos e o grupo LocalMaximumQuality. Infusers, efeitos de Essence, escalas por modificador, arredondamentos de linhas e metas mistas permanecem fora deste cálculo.

O custo em moeda de uma etapa é a quantidade restante após o estoque multiplicada pela cotação unitária. A aquisição da peça é uma etapa própria. Sem cotação ou estoque bastante para cobrir o uso, o planejador mantém o preço desconhecido.

## Comprovação

Execute `pnpm exec vitest run tests/crafting/catalysts.test.ts`. O teste confronta o tipo com o marcador de cada material no catálogo, percorre o grafo, otimiza, confere a compra e executa a receita para 39 pares de ação e classe. Os [registros da matriz](../../tests/crafting/validated-catalysts.json) verificam a aplicação em base sem qualidade para a meta de **tipo**. Os testes numéricos usam ganhos e preços sintéticos e não certificam o ganho por nível. Para atualizar a matriz após revisão do patch, execute o teste com `RECORD_CATALYSTS=1`.
