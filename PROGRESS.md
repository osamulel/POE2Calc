# Estado do projeto em 14/12/2026

**Versão funcional 0.1.0 com cobertura parcial.** A primeira entrega técnica percorreu as fases 0 a 12. O build e a execução local foram validados. As fases 1, 3, 4, 6, 7 e 10 prosseguem para alcançar o escopo de todas as categorias, mecânicas e interações. O aceite integral da seção 25 depende das lacunas da [matriz](docs/ITEMS_MATRIX.md). Não houve publicação externa nem contratação de serviços.

## Última rodada

A rodada terminou com a geração das receitas de identificação, extração, conversão de gemas, Desecration e escolha no Well, revisão da precificação e do saldo, validação independente, recompilação a partir do ZIP e teste do conjunto Docker. A aplicação serve a interface em pt-BR com dois objetivos econômicos, importação editável, catálogo, ofertas, compras, tutorial, histórico e replanejamento.

As responsabilidades de arquitetura e frontend foram coordenadas pela liderança. Pesquisa de mecânicas, dados, domínio, otimização, auditoria matemática, mercado, UX, backend e infraestrutura, QA e revisão independente tiveram frentes especializadas. Uma frente complementar verificou Catalysts. As evidências de revisão estão em [auditoria matemática](docs/agents/MATH_AUDIT.md), [revisão de código](docs/agents/CODE_REVIEW.md) e [validação](docs/VALIDATION.md).

## Catálogo e evidências

- Em 14/12/2026 às 12h07 de Brasília foram conferidos o patch **1.0.0 Hotfix 9**, a liga **Conquerors of Wraeclast** e a revisão de dados **1.0.0.2.8**. Veja [versão e fontes](docs/GAME_VERSION.md). A auditoria de mercado das 12h38 usa o agregado das 11h00, com 409 estimativas e a unidade ex. O aplicativo consulta a fonte de preços sob demanda.
- Foram indexadas 56 classes, 2.829 bases e recursos, 1.100 famílias por conjunto de afixos e 2.382 IDs distintos de modificador. Todos os pesos naturais estão em aberto. A triagem mantém 517 registros de únicos e 197 efeitos de essência sob revisão.
- Há 865 ações em 41 famílias. O inventário distingue 610 com evidência de acesso, 245 pendentes e 10 indisponíveis. A matriz cruza 48.440 pares, dos quais 4.844 condicionais. Os 3.432 pares com tutorial abrangem 464 ações. Excluídas duas variantes estimadas, ficam **3.402 pares verificados, 462 ações, 41 classes e 20 famílias** com ao menos um cenário de software. A porcentagem 53,4% usa somente o inventário de ações documentadas.
- A [lista dos 393 IDs pendentes](data/normalized/coverage.json) e o [registro de problemas](docs/KNOWN_ISSUES.md) preservam o restante. As ações com dados incertos ficam fora da previsão correspondente ou recebem ressalva explícita. A dupla corrupção usa estimativa comunitária de 50% para sobrevivência. Não houve aferição dentro do jogo.

## Verificações concluídas

| Procedimento | Resultado |
|---|---|
| Instalação limpa do código extraído e dependências travadas | Instalação offline com cache do pnpm, validação, regeneração de matriz e build aprovados |
| Integridade e pesquisa | 37 hashes na ingestão. Auditoria offline de 865 ações, 89 reforjas, 959 passivas, três trajetos de encaixes e uma qualidade de gema |
| ESLint, TypeScript, build Next | Aprovados |
| Vitest com PostgreSQL e Redis de teste | 176 testes aprovados em 19 arquivos |
| Chromium contra build com threads locais | Oito fluxos aprovados em 19,6 s |
| Chromium contra Compose com fila, banco e worker | Oito fluxos aprovados em 21,5 s, teste de implantação aprovado |
| Integrações e operação | Mercado consultado com sucesso, backup e restauração conferidos em banco de teste. Compose usou certificado temporário da rede fornecido pelo BuildKit. CI preparado, sem execução remota |
| Auditoria | 320 políticas, 720 combinações de grafo e saldo e 80 receitas conferidas por método independente. Benchmarks repetidos em Node 24 |

## Retomar o trabalho

1. Leia [AGENTS](AGENTS.md), este arquivo, [TASKS](TASKS.md), [ROADMAP](ROADMAP.md) e [DECISIONS](DECISIONS.md). Verifique o estado do Git antes de mudar os arquivos. Instale e rode conforme [README](README.md).
2. Confirme se a GGG publicou nova revisão e siga o [procedimento de atualização](docs/PATCH_UPDATE.md). O catálogo acompanha o código. O cache bruto de ingestão e os binários não acompanham a entrega.
3. Comece por RES-002 e DATA-003 a DATA-005. Confira os registros desconhecidos de uma família com as duas trilhas de pesquisa. Prossiga com as regras determinísticas e os estados observados que já tiverem evidência. Mantenha as pendências de pesos, variantes e acesso sem inferir probabilidades.
4. Para cada nova operação, faça o percurso do objetivo à última instrução, com casos inválidos, troca de preços e falha quando aplicável. Acrescente o caso ao gerador de evidência correspondente, execute a suíte e só então regenere a matriz. Prossiga com validação no cliente, dispositivos físicos e infraestrutura conforme o backlog.
