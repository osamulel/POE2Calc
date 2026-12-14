# Pipeline de dados

Python 3.10+ com biblioteca padrão para ingestão. Node e Zod validam o contrato de execução. O catálogo revisado é distribuído no projeto para execução sem rede.

| Comando na raiz | Efeito |
|---|---|
| `pnpm data:sync` | Consulta a build de RePoE, obtém faltantes, verifica os 37 hashes, normaliza e compara com o ativo. Alteração da origem interrompe a operação e escreve uma proposta de manifesto. |
| `python3 scripts/ingestion/sync.py --offline` | Reconstrói com o cache em data/raw, ignorado pelo Git. Use --refresh para reconsultar tudo ou --fetch-only para parar após a aquisição. |
| `python3 scripts/normalization/catalog.py` | Reprocessa o cache conferido em data/normalized. |
| `pnpm data:validate` | Confere o catálogo ativo, versão, liga, exclusões, pools, níveis e relações de essências e ações. |
| `pnpm data:coverage` | Gera docs/ITEMS_MATRIX.md, data/normalized/coverage.json e a matriz CSV local em data/normalized/matrix.csv. |
| `pnpm exec vitest run tests/data` | Cruza valores do patch, escala, pesos, relações e rotas de encaixe pelo grafo, otimização e passo final. |

## Critérios de seleção

1. O índice precisa ser de PoE2 e a build deve pertencer ao release confirmado. O manifesto separa revisões dos arquivos. Lua de terceiros é lido como texto, sem avaliação.
2. A curadoria descarta legado, placeholders, itens removidos, variantes exclusivas, testes, classes inativas ou sem confirmação e discrepâncias. Os grupos em `inventory.json` guardam o motivo, ID, classe e nome. `uncertain-legacy` cobre metadados Cruel sem confirmação adicional. `hidden-or-exclusive` não implica impossibilidade de modificar o único pronto. As classes sem vínculo demonstrado, inclusive machados, garras e flails, não são promovidas por existência no cliente.
3. Em equipamentos, exige-se correspondência de ID e nome com a conversão de PoB. Em gemas, confronta-se a referência de crafting ou linhagem, observando as exceções oficiais. Recursos usam filtro ou evidência específica. Classes estruturais de Waystones e Uncut usam metadados próprios. Permanecem incertezas de disponibilidade individual. Uma base catalogada não recebe automaticamente uma ação.
4. O pool usa classe e sequência original de tags. O agrupamento exige mesmo lado, grupos de exclusão, tipo, estatísticas e conjunto de IDs. `classIds` e, quando presente, `baseIds` restringem a oferta. T1 é o topo por nível no pool natural. Empates sem ordem ou variantes exclusivas ficam sem ordinal. O ID original do tier é preservado. A chave do grupo inclui o hash dos IDs de tiers, logo uma mudança de pool exige migração das metas salvas.
5. Valores escalares usam a unidade exibida e preservam `stats` brutos. Faixas compostas sem uma única leitura ficam nulas. `Base.level` representa drop level, distinto de requisito do personagem, mínimo de geração do mod e nível da gema. Efeitos de essência sem posição, texto ou grupo resolvido permanecem fora da associação ativa.
6. O processo Node lê apenas data/current/catalog.json e as referências de versão e ações. O schema rejeita pesos neste snapshot. O mercado dinâmico é independente. Um número de cobertura aqui identifica evidência documental de um caso de referência e não equivale a validação de todos os estados da classe.

O arquivo `data/reference/validated-cases.json` liga uma ação, classe, base e resultado a um teste executável. Acrescente novas entradas somente após testar a cadeia informada. O relatório é conservador para famílias sem vínculo. Um resultado verde em uma classe não é transferido às demais. Execute os testes novamente após regenerá-lo.

A ligação complementar `data/reference/validated-research.json` cobre os pares da bancada, a instilação e qualidade da gema. Execute `pnpm exec tsx scripts/research/recipes.ts` para conferir esta parte. As contagens por ação incluem cada ID uma única vez, mesmo quando há centenas de passivas ou mais de uma classe. Não são um teste de interface nem de obtenção do insumo no jogo.
