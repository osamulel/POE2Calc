# Pipeline de dados

Python 3.10+ e a biblioteca padrão cuidam da ingestão. Node 24 e Zod validam o contrato de execução. O projeto inclui o catálogo e as estimativas revisadas para uso sem rede.

| Comando na raiz                               | Efeito                                                                                                                                                                                          |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm data:sync`                              | Consulta a build de RePoE, obtém faltantes, verifica os 37 hashes, normaliza e compara com o ativo. Alteração da origem interrompe a operação e escreve uma proposta de manifesto.              |
| `python3 scripts/ingestion/sync.py --offline` | Reconstrói com o cache em data/raw, ignorado pelo Git. Use --refresh para reconsultar tudo ou --fetch-only para parar após a aquisição.                                                         |
| `python3 scripts/normalization/catalog.py`    | Reprocessa o cache conferido em data/normalized.                                                                                                                                                |
| `pnpm data:validate`                          | Confere o catálogo ativo, versão, liga, exclusões, pools, níveis e relações de essências e ações.                                                                                               |
| `pnpm data:weights`                           | Verifica a tabela aprovada sem rede e executa os testes de extração, cobertura, cálculo do cetro e comparação de pesos.                                                                         |
| `python3 scripts/weights/poe2db.py --fetch`   | Lê o catálogo ativo e o arquivo bruto de modificadores. Consulta as páginas ausentes e escreve apenas uma candidata em `data/raw/weights/weights.candidate.json`.                               |
| `pnpm data:diff`                              | Compara catálogos. Use `--weights-before` e `--weights-after` para incluir diferenças por base e por conjunto e tier em `data/normalized/diff.json`.                                            |
| `pnpm data:natural`                           | Reexecuta as receitas com pesos comunitários e compara o resultado com o registro versionado. Em seguida percorre as bases naturais e testa também os cenários sintéticos de entrada manual.    |
| `pnpm data:coverage`                          | Confere os hashes e os casos por variante. Gera `docs/ITEMS_MATRIX.md`, `data/normalized/coverage.json` e `data/normalized/matrix.csv`. As estimativas têm seção própria no Markdown e no JSON. |
| `pnpm exec vitest run tests/data`             | Cruza valores do patch, escala, pesos, relações e rotas de encaixe pelo grafo, otimização e passo final.                                                                                        |

## Critérios de seleção

1. O índice precisa ser de PoE2 e a build deve pertencer ao release confirmado. O manifesto separa revisões dos arquivos. Lua de terceiros é lido como texto, sem avaliação.
2. A curadoria descarta legado, placeholders, itens removidos, variantes exclusivas, testes, classes inativas ou sem confirmação e discrepâncias. Os grupos em `inventory.json` guardam o motivo, ID, classe e nome. `uncertain-legacy` cobre metadados Cruel sem confirmação adicional. `hidden-or-exclusive` não implica impossibilidade de modificar o único pronto. As classes sem vínculo demonstrado, inclusive machados, garras e flails, não são promovidas por existência no cliente.
3. Em equipamentos, exige-se correspondência de ID e nome com a conversão de PoB. Em gemas, confronta-se a referência de crafting ou linhagem, observando as exceções oficiais. Recursos usam filtro ou evidência específica. Classes estruturais de Waystones e Uncut usam metadados próprios. Permanecem incertezas de disponibilidade individual. Uma base catalogada não recebe automaticamente uma ação.
4. O pool usa classe e sequência original de tags. O agrupamento exige mesmo lado, grupos de exclusão, tipo, estatísticas e conjunto de IDs. `classIds` e, quando presente, `baseIds` restringem a oferta. T1 é o topo por nível no pool natural. Empates sem ordem ou variantes exclusivas ficam sem ordinal. O ID original do tier é preservado. A chave do grupo inclui o hash dos IDs de tiers, logo uma mudança de pool exige migração das metas salvas.
5. Valores escalares usam a unidade exibida e preservam `stats` brutos. Faixas compostas sem uma única leitura ficam nulas. `Base.level` representa drop level, distinto de requisito do personagem, mínimo de geração do mod e nível da gema. Efeitos de essência sem posição, texto ou grupo resolvido permanecem fora da associação ativa.
6. O carregador em `packages/game-data` exige `weight: null` nos tiers de `data/current/catalog.json`. Ele valida a referência `data/reference/weights.json` separadamente e só ativa as estimativas quando `patch`, `league`, `build` e `sourceHash` coincidem. Sem essa referência ou com versão divergente, o catálogo continua disponível sem estimativas comunitárias. Uma tabela presente com formato inválido falha na validação. O mercado dinâmico tem ciclo próprio.

## Geração e revisão dos pesos

O extrator requer `data/raw/mods.json` com o hash fixado em `data/reference/sources.json`. Em uma cópia limpa, `python3 scripts/ingestion/sync.py --fetch-only` prepara os arquivos brutos. Para renovar todas as páginas use `python3 scripts/weights/poe2db.py --refresh`. Para repetir a transformação a partir do cache já preenchido use `python3 scripts/weights/poe2db.py --offline`. A opção `--cache` muda o diretório das páginas e da candidata.

A [referência versionada](../data/reference/weights.json) relaciona cada base a um conjunto em `basePools`. Para um tier elegível, o motor consulta `pools[conjunto].weights[tierId]`. A mesma identificação de tier pode ter pesos diferentes conforme a base. Uma chave ausente representa uma lacuna. Os [critérios de extração](research/WEIGHTS_DATA.md) preservam os hashes de origem, as restrições e os casos parciais. O [procedimento de atualização](PATCH_UPDATE.md) explica a revisão da candidata e a reversão.

## Auditorias de planejamento

O [registro de receitas estimadas](../data/normalized/estimated-actions.json) cobre 552 combinações autorizadas de variante e classe, incluindo as moedas comuns, Greater e Perfect e os Omens de Exaltação de cada lado. Cada receita usa um estado inicial permitido, preços de teste, os pesos da referência e as duas saídas do tutorial. A [matriz](ITEMS_MATRIX.md) registra 291 casos com receita em 20 classes, correspondentes a 220 pares distintos de ação e classe. Esses casos têm contagem própria em `estimatedNatural`. Um mesmo par pode ter outra evidência em `verified`.

A [auditoria por base](research/NATURAL_COVERAGE.md) mede outro recorte. Entre 1.316 bases, encontrou uma tentativa calculável em 1.018 usando Transmutation em peça normal ou Augmentation em peça mágica preparada. Os cenários de teste com pesos sintéticos verificam a entrada manual e ficam fora dos dois totais de cobertura estimada.

O arquivo `data/reference/validated-cases.json` liga uma ação, classe, base e resultado a um teste executável. Acrescente novas entradas somente após testar a cadeia informada. O relatório é conservador para famílias sem vínculo. Um resultado verde em uma classe não é transferido às demais. Execute os testes novamente após regenerá-lo.

A ligação complementar `data/reference/validated-research.json` cobre os pares da bancada, a instilação e qualidade da gema. Execute `pnpm exec tsx scripts/research/recipes.ts` para conferir esta parte. As contagens por ação incluem cada ID uma única vez, mesmo quando há centenas de passivas ou mais de uma classe. Não são um teste de interface nem de obtenção do insumo no jogo.
