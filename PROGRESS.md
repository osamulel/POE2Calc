# Estado do projeto em 15/12/2026 UTC

**Versão funcional 0.2.0 com aceite parcial.** A [revisão dos 63 critérios](docs/ACCEPTANCE.md) registra 33 atendidos, 29 parciais e um sem demonstração universal de ponta a ponta. Esses critérios têm pesos distintos. O resultado não é um percentual de conclusão do produto. O código é compartilhado no [repositório privado](https://github.com/osamulel/POE2Calc). Não há site público nem contratação de serviços nesta entrega.

## Última rodada

A [validação de craft](docs/CRAFT_VALIDATION.md#nova-validação-em-15122026-utc) inclui três avanços sobre a revisão `95ac6da`.

- **Imagens.** O catálogo tem 642 referências oficiais e 1.417 opcionais do PoE2DB. As outras 770 gemas têm uma página identificada e consulta da imagem de inventário sob demanda. Foram conferidos os 11 itens prioritários em desktop e celular e duas páginas de gemas. Veja [fontes, capturas e limites](docs/ICONS.md).
- **Preço de aquisição.** O [cálculo por anúncios](docs/MARKET.md) aceita capturas locais ou um feed HTTPS configurado na API. Pelo menos três vendedores distintos, dados de até 30 minutos e razão de até 2 entre extremos. O ajuste manual prevalece. Nenhum provedor contínuo de anúncios de PoE 2 foi habilitado por padrão.
- **Well.** O [histórico opcional](docs/research/REVEAL.md) usa ofertas completas sem renovação. Com pelo menos 30 tentativas válidas calcula a frequência de completar as metas e mostra o intervalo de Wilson. Sem amostra do patch, o cetro segue com chance desconhecida no modelo do jogo. O histórico pessoal não altera o ranking.

A suíte passou em **410 testes de 40 arquivos** com PostgreSQL 17 e Redis 7 isolados. O Chromium passou nos 19 fluxos do build de produção em 2,3 minutos, incluindo as verificações de rede de imagens. Passaram também as verificações de catálogo e pesquisa, pesos, cobertura, importação de arte, TypeScript, ESLint, benchmark, build e smoke local. Não houve publicação de site.

## Integração anterior de 14/12/2026

A [integração de craft](docs/CRAFT_VALIDATION.md) acrescentou rotas guiadas antes da poda, observações no Well, cotação por peça, pesquisa por fragmentos, origem e fratura, migração de ofertas e um manifesto de arte. A [revisão independente](docs/agents/CRAFT_REVIEW.md) confirmou o Rattling Sceptre iLvl 60 com três metas e cenários de arco, botas, luvas e anel. Essas entregas deram origem à rodada de 15/12 sobre ofertas e imagens.

Os 381 testes Vitest em 32 arquivos passaram com PostgreSQL 17 e Redis 7 isolados. Os 15 fluxos do Chromium passaram no build de produção local. A suíte do catálogo, a matriz regenerada, o importador de arte, o lint, o TypeScript, o build e a verificação local passaram. Veja a [comparação de desempenho](docs/PERFORMANCE.md#comparação-da-integração-de-craft-em-14122026).

## Referência anterior de 0.2.0

A auditoria retomou as 27 seções dos [requisitos originais](docs/REQUIREMENTS.md). O planejador passou a considerar adições naturais com estimativas por base, intervalos, promoções, alternativas de nível, reinícios e recuperação opcional após Regal. Uma nova extensão trata trocas por essências e Omens. A interface distingue chance na primeira peça e chance no orçamento, preserva a cotação por nível e orienta o jogador em ramos diferentes.

O [teste do cetro](README.md#reproduzir-o-cetro) considera as 15 bases. O resultado com Perfect Regal sobre um cetro mágico com +3 já presente é de 2,89855% de chance estimada no iLvl 59 para obter pelo menos 40% na linha simples de Espírito. Não há pesos válidos dos quatro tiers para gerar o próprio +3. A [comparação independente](docs/research/WEIGHTS_COMPARISON.md) explica por que os pesos históricos de outro grupo continuam excluídos.

## Catálogo e evidências

- Em 14/12/2026, a referência confirmada pela [verificação oficial](docs/GAME_VERSION.md) era **1.0.0 Hotfix 9**, liga **Conquerors of Wraeclast**, build de dados **1.0.0.2.8**. A consulta de [mercado](docs/MARKET.md) das 14h01 de Brasília obteve 407 estimativas e a unidade ex.
- Há 56 classes, 2.829 bases e recursos, 1.100 conjuntos de afixos e 2.382 IDs distintos de modificador. A [pesquisa de pesos](docs/research/WEIGHTS_DATA.md) conciliou 6.762 valores nas 51 tabelas, com 1.125 de 2.354 IDs naturais representados em ao menos uma base. Há 517 registros de únicos e 197 relações de essência ainda em revisão no inventário.
- Em 1.316 bases com afixos naturais, o [ensaio por base](docs/research/NATURAL_COVERAGE.md) encontrou 440 entradas normais e 578 mágicas com um sorteio calculável. Restaram 285 sem estimativas suficientes nos estados testados e 13 bloqueadas. A matriz isolada de variantes marca 291 de 552 casos com estimativa. Os controles sintéticos jamais entram nas contagens de dados reais.
- Das 865 ações em 41 famílias, há 610 com evidência de acesso, 245 pendentes e 10 indisponíveis. A [matriz](docs/ITEMS_MATRIX.md) cruza 48.440 pares, dos quais 4.844 condicionais. São 3.587 pares com tutorial em 490 ações e **3.552 pares verificados em 488 ações, 41 classes e 20 famílias**. Os [367 IDs pendentes](data/normalized/coverage.json) seguem no [backlog](TASKS.md). Os 35 pares com tutorial sem verificação plena são 30 de dupla corrupção e cinco relacionados a Hysteria.

## Verificações anteriores de 0.2.0

| Procedimento | Evidência da versão 0.2.0 |
|---|---|
| Dados e pesquisa | Catálogo, sete testes Python dos pesos e diferenças, matriz, 89 reforjas, 959 passivas e quatro trajetos de gema |
| Qualidade | ESLint, TypeScript da raiz e da web, build de produção e imagem standalone aprovados |
| Vitest | 343 testes em 27 arquivos com PostgreSQL 17 e Redis 7 isolados, nenhum omitido |
| Chromium | 11 fluxos em 32,4 s com threads locais, 11 em 35,2 s com Docker Compose |
| Serviços | Migração, verificações de saúde, fila e testes de implantação aprovados. [Restauração separada](docs/DEPLOYMENT.md) manteve a revisão e o peso de Espírito conferido em SQL |
| Desempenho | [Benchmarks reais do catálogo](docs/PERFORMANCE.md) com consultas, duas modalidades, cache, recuperação e seis metas de afixo |

## Revisão cruzada

Pesquisa conferiu os [dados e a receita do cetro](docs/agents/MECHANICS_REVIEW.md). A [engenharia de dados](docs/agents/DATA_REVIEW.md) conferiu regras, concessões e projeções. A [auditoria matemática](docs/research/ROLL_AUDIT.md) usou enumeração e simulação independente. [QA](docs/research/SCENARIOS.md) verificou ordens, custos, compras e contratos. [UX](docs/agents/UX_REVIEW.md) avaliou o navegador em três larguras. A [revisão independente](docs/agents/REVIEW_020.md) reproduziu e conferiu quatro correções de integração. A [validação consolidada](docs/VALIDATION.md) reúne os resultados.

## Retomar o trabalho

1. Leia [AGENTS](AGENTS.md), este arquivo, [TASKS](TASKS.md), [ROADMAP](ROADMAP.md) e [DECISIONS](DECISIONS.md). Verifique o estado do Git antes de mudar os arquivos. Instale e rode conforme [README](README.md).
2. Confirme se a GGG publicou nova revisão e siga o [procedimento de atualização](docs/PATCH_UPDATE.md). O catálogo acompanha o código. O cache bruto de ingestão e os binários não acompanham a entrega.
3. Comece por RES-002 e DATA-003 a DATA-005. Confira os registros desconhecidos de uma família com as duas trilhas de pesquisa. Prossiga com as regras determinísticas e os estados observados que já tiverem evidência. Mantenha as pendências de pesos, variantes e acesso sem inferir probabilidades.
4. Para cada nova operação, faça o percurso do objetivo à última instrução, com casos inválidos, troca de preços e falha quando aplicável. Acrescente o caso ao gerador de evidência correspondente, execute a suíte e só então regenere a matriz. Prossiga com validação no cliente, dispositivos físicos e infraestrutura conforme o backlog.
