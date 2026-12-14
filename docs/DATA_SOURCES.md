# Fontes e confiabilidade

Referência de 14/12/2026 para o realm poe2. A versão humana e a revisão de hotfix estão em [GAME_VERSION.md](GAME_VERSION.md). A build de extração do cliente é outra informação e não prova a vigência de um hotfix de servidor.

| Uso | Fonte | Decisão |
|---|---|---|
| Versão, remoções e exemplos de T1 | [GGG, 1.0.0](https://pathofexile2.com/community/post/683/comment/1453), [notas e correções](https://pathofexile2.com/community/patch-notes) e [Full Release Item Filter Information, anúncio 1420](https://pathofexile2.com/community) | CONFIRMED. Prevalece sobre a presença de registros no cliente ou no mercado. Lista de exclusão em `data/reference/patch-facts.json`. |
| APIs | [Documentação da GGG](https://www.pathofexile.com/developer/docs), [exportações](https://www.pathofexile.com/developer/docs/data) | Não oferecem catálogo completo com pesos. A coleta não automatiza APIs internas de Trade nem lê o cliente. |
| Metadados e pools | [RePoE PoE2](https://repoe-fork.github.io/poe2/), build 1.0.0.2.8 | IDs, classes, propriedades, restrições, implícitos, flags, afixos, encaixáveis, gemas e referências de únicos. `released` sozinho não comprova disponibilidade. |
| Segunda conversão | [Path of Building v0.26.0](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/releases/tag/v0.26.0) | Cotejo por ID, nome, tipo, posição e nível. Mapeamento de essências via `Essence.lua`. PoB e RePoE compartilham a origem no jogo. A convergência estrutural não é observação independente de drops. |
| Filtro externo | [NeverSink 1.0.0a](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/releases/tag/1.0.0a) | Indício de uso de classes e materiais via `BaseType`. Ausência é inconclusiva. |
| Liga | [PoE2Scout](https://api.poe2scout.com/openapi/v1.json), snapshot 458932 | UNVERIFIED. Nome e ID de Origin Core corroboram a combinação de Spark e Cradle. Vision Rune e Omen of Chaotic Quantity foram excluídos apesar de sinais de mercado. |
| Pesos estimados | [PoE2DB](https://poe2db.tw/us/weightings) e [Craft of Exile](https://www.craftofexile.com/weightings?game=poe2) | Medições históricas por recombinação e estimativas por anúncios podem ter viés de seleção. Sem garantia de renovação na liga ativa. |

## Verificação dos pesos

Em [Boots de força](https://poe2db.tw/us/Boots_str#ModifiersCalc), 129 de 129 linhas normais coincidiram por nome de afixo, nível, grupo e lado com o pool da Rough Greaves. O campo comunitário DropChance tem cinco valores distintos enquanto o cliente publica flags 0/1. A versão da amostra e a seleção de lado ou grupo permanecem desconhecidas. [Auditoria agregada](../data/normalized/weight-review.json) em quarentena, sem carregar pesos no motor. Ausência de peso bloqueia a probabilidade de uma rolagem natural. Uma transformação garantida ainda pode ser avaliada quando houver evidência específica.

## Direitos e limites de uso

Dados do jogo pertencem à Grinding Gear Games. Aplicam-se os [termos da GGG](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) e o aviso de não afiliação. Revisar permissões e atribuições antes de publicar ou monetizar. [RePoE](https://github.com/repoe-fork/repoe/blob/master/LICENSE.md) usa MIT para o código e ressalva os arquivos de dados. [PoB](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/LICENSE.md) tem licença própria com a mesma atribuição à GGG nos arquivos Lua. [NeverSink](https://github.com/NeverSinkDev/NeverSink-Filter-for-PoE2/blob/1.0.0a/LICENSE) usa MIT. O pipeline lê fatos e não redistribui o código dessas ferramentas. Artigos da [wiki do PoE2DB](https://poe2db.tw/us/General_disclaimer) declaram CC BY-NC-SA 3.0 salvo indicação em contrário. Nenhuma licença aberta de redistribuição integral dos pesos de Craft of Exile foi verificada.

URLs pontuais e SHA-256 dos 37 arquivos em [sources.json](../data/reference/sources.json). Curadoria complementar de ações em [MECHANICS_MATRIX.md](MECHANICS_MATRIX.md).
