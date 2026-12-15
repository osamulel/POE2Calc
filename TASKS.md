# Backlog de execução

Referência de 15/12/2026 UTC. Cada linha DONE indica o aceite do recorte descrito. O escopo global permanece o de [REQUIREMENTS.md](docs/REQUIREMENTS.md). Os 367 registros sem caso verificado em [missingCases](data/normalized/coverage.json) e os pares condicionais ainda sem teste continuam no trabalho ativo. Para priorização por família, use [ITEMS_MATRIX](docs/ITEMS_MATRIX.md). Os bloqueios externos estão detalhados em [KNOWN_ISSUES](docs/KNOWN_ISSUES.md).

| ID | Dono | Prioridade | Depende de | Status | Critério de aceite |
|---|---|---|---|---|---|
| INIT-001 | Arquitetura | P0 | — | DONE | Workspace, documentação de continuidade e especificação persistente |
| RES-001 | Pesquisa | P0 | INIT-001 | DONE | Patch, cadeia de hotfixes e liga confirmados pela GGG |
| RES-002 | Pesquisa | P0 | RES-001 | IN_PROGRESS | Inventário de todas as origens e resultados, confirmação ou exclusão de cada ação pendente |
| DATA-001 | Dados | P0 | RES-001 | IN_PROGRESS | Disponibilidade, origem e pools de todas as bases e únicos, pesos e efeitos |
| DATA-002 | Dados | P0 | RES-001 | DONE | Validação local, comparação de revisões e matriz por ação e classe regenerável |
| CORE-001 | Domínio | P0 | DATA-001, RES-002 | IN_PROGRESS | Transição legal para toda ação ativa, todos os estados e variantes, com efeitos e pré-requisitos |
| OPT-001 | Otimização | P0 | INIT-001 | DONE | Políticas por custo e orçamento, simulação, validação independente dos casos de referência |
| FIN-001 | Mercado | P0 | RES-001 | DONE | Cotações de materiais, normalização em ex, estoque, cache, entrada manual e filtros do Trade |
| API-001 | Backend | P0 | INIT-001 | DONE | API, fila, threads, cache, cancelamento e migrações exercitados |
| REC-001 | Integração | P0 | OPT-001 | DONE | Compras, ramificações, gastos e saldo projetados da mesma política |
| UX-001 | UX | P0 | INIT-001 | DONE | Jornada de seis telas e revisão responsiva em Chromium |
| WEB-001 | Frontend | P0 | REC-001, API-001 | DONE | Interface pt-BR, importação, metas, preços, tutorial e sessões no navegador |
| QA-001 | QA | P0 | WEB-001 | IN_PROGRESS | Casos de ponta a ponta para cada classe e família, interações e ordens da seção 21.4 |
| REV-001 | Auditoria | P0 | OPT-001 | DONE | Enumeração independente de políticas, saldos, consumo e validação estatística |
| REV-002 | Revisão | P0 | API-001, REC-001 | DONE | Revisão independente e regressões de API, importação, receitas e orçamento |
| REL-001 | Infraestrutura | P0 | REV-001, REV-002 | DONE | Instalação limpa, build, operação local, Docker, documentação e limites da versão 0.1.0 |
| DATA-006 | Dados | P0 | DATA-002 | DONE | Conjunto separado de 6.762 estimativas, 51 tabelas e validação por base e revisão |
| CORE-005 | Motor e matemática | P0 | DATA-006 | DONE | Sorteios naturais completos, faixas, reinício e recuperação opcional após Regal nos estados documentados |
| CORE-006 | Domínio | P0 | CORE-001 | DONE | 147 pares confirmados na extensão de essências e Omens, cinco com ressalva isolada |
| QA-003 | QA e revisão | P0 | CORE-005 | DONE | Reproduzir o cetro, confrontar os cálculos independentes, verificar alternativas, iLvl, saldos e execução móvel |
| CORE-007 | Motor e domínio | P0 | CORE-006 | DONE | Roteiro guiado até observação, confirmação do Well, estado por origem e fratura e limites explícitos |
| FIN-003 | Mercado e interface | P0 | FIN-001 | DONE | Cotação manual por compra, estoque, identidade da oferta e custo da tentativa |
| UX-004 | Interface | P1 | CORE-007 | DONE | Pesquisa por fragmentos, restrições de linha, retomada de ofertas e identificação de arte ausente |
| QA-004 | QA e revisão | P0 | CORE-007, FIN-003 | DONE | [Doze entradas do cetro e outras classes](docs/agents/CRAFT_REVIEW.md), migração de sessões e execução em Chromium |
| ART-001 | Dados e interface | P1 | UX-004 | DONE | [Referências por ID](docs/ICONS.md), prioridade para os dois cetros, botas e oito materiais, consentimento e fallback |
| FIN-004 | Mercado | P1 | FIN-003 | DONE | [Cotação automática](docs/MARKET.md) por anúncios comparáveis importados ou feed autorizado, validade e recálculo |
| CORE-008 | Motor e matemática | P1 | CORE-007 | DONE | [Estimar primeiras revelações](docs/research/REVEAL.md) por trios comparáveis com intervalo e deduplicação |

## Trabalho restante por dependência

| ID | Dono | Prioridade | Depende de | Status | Critério de aceite |
|---|---|---|---|---|---|
| DATA-003 | Pesquisa e matemática | P0 | RES-001 | IN_PROGRESS | Obter pesos válidos do patch ou amostras observadas com incerteza. As flags 0/1 não bastam |
| DATA-004 | Dados | P0 | DATA-002 | IN_PROGRESS | Resolver 197 efeitos e revisar as 517 entradas de únicos com fontes independentes |
| DATA-005 | Dados e QA | P0 | DATA-002 | IN_PROGRESS | Decompor os pares por estado, origem, variante, ordem de interação e resultado executado |
| CORE-002 | Domínio | P0 | DATA-003 | IN_PROGRESS | Afixos aleatórios com probabilidade por tier, bloqueios, remoção, rerrolagem e recuperação |
| CORE-003 | Domínio | P0 | RES-002 | IN_PROGRESS | Completar Runeforging, Castle, Temple, Alloys, sistemas de classe, encontros e demais famílias da matriz |
| CORE-004 | Domínio | P0 | RES-002, DATA-004 | IN_PROGRESS | Exceções de únicos, qualidade, Infusers, Essences, Omens e resultados exclusivos do Well |
| OPT-002 | Otimização | P1 | CORE-002 | IN_PROGRESS | Comparar vantagens de ilvl, busca reversa por bloqueadores, dominância e alternativas em grafos maiores |
| ART-002 | Dados e interface | P1 | ART-001 | IN_PROGRESS | Conferir disponibilidade real das gemas resolvidas sob demanda e permissões antes de uso público |
| RES-007 | Pesquisa | P1 | CORE-007 | BLOCKED | Verificar distribuição conjunta das ofertas do Well, opções exclusivas e renovação por Echoes |
| FIN-002 | Mercado | P1 | FIN-001 | BLOCKED | Obter fonte documentada e permitida de ofertas completas, preço de venda, disponibilidade e liquidez |
| WEB-002 | Frontend | P1 | WEB-001 | IN_PROGRESS | Completar tradução e parser de textos compostos, variantes, navegação acessível e aparelhos reais |
| QA-002 | Validação | P0 | DATA-005 | BACKLOG | Comparar diretamente com o jogo situações com risco, margens de arredondamento e distribuições observadas |
| REL-002 | Operação | P1 | REL-001 | BACKLOG | Ensaiar carga, falhas prolongadas e privacidade em implantação compartilhada, acompanhar CI hospedado e revisar licenças |
| REL-003 | Responsável | P2 | REL-002, QA-001 | BACKLOG | Publicar somente após autorização explícita e revisão de custos e fontes |
