# Histórico de mudanças

## Em desenvolvimento · 15/12/2026 UTC

- Imagens oficiais para 642 IDs e opção pessoal para mais 1.417. A prévia consulta e confere as 770 gemas restantes conforme a seleção. [Cobertura e capturas](docs/ICONS.md).
- [Cotação de bases](docs/MARKET.md) por anúncios importados ou feed HTTPS configurável, com recálculo, origem, amostra, dispersão e validade.
- [Estimativa observacional do Well](docs/research/REVEAL.md) com histórico local opcional de trios completos, arquivo JSON, reavaliação por meta, deduplicação e intervalo de Wilson.

## Em desenvolvimento · 14/12/2026

- Desecration direcionada em rotas de afixos, escolha no Well validada no servidor, retomada no navegador e replanejamento com saldo e estoque. Rolagens naturais sem pesos completos podem terminar em uma pausa para reimportação.
- Cotação manual na etapa de compra, confirmação de posse, custo da tentativa e reconfirmação de chaves de oferta ambíguas.
- Pesquisa por fragmentos, distinção entre origem e fratura, leitura e correção de linhas avançadas, manifesto por ID de arte e indicação de imagem indisponível.
- [Regressões e evidências](docs/CRAFT_VALIDATION.md) do cetro e de outras classes. Distribuição do Well, ofertas automáticas e arquivos de arte permanecem pendentes.

## 0.2.0 · 14/12/2026

- Sorteios naturais por grupo, raridade, vagas, iLvl, piso de moeda e faixas de valores. Estimativas de origem rastreável e cenários manuais por base. Desativação disponível.
- Comparação de níveis e métodos, chance por peça, reserva, recuperação após Regal e métricas de tentativas, reinício e destruição. A cotação e o estoque das bases geradas com alvo natural passam a incluir o iLvl na chave. Informe novamente esses valores para um plano antigo.
- 22 essências e dois Omens na extensão de substituição. A [matriz](docs/ITEMS_MATRIX.md) passa de 462 a 486 ações com pelo menos um caso verificado. A [cobertura estimada](docs/research/NATURAL_COVERAGE.md) segue separada.
- Leitura de linhas em português e inglês, implícitos, ambiguidade e itens únicos observados. Correções no avanço por saldo, no worker em desenvolvimento e na seleção de resultados no celular.
- [Auditoria de requisitos](docs/ACCEPTANCE.md), comparação independente dos pesos, testes por classe e desempenho de cenários reais do catálogo. Cobertura integral em aberto.

## 0.1.0 · 14/12/2026

### Implementação

- Inicialização do monorepo POE2Calc, especificação, decisões, backlog e documentação operacional.
- Catálogo de PoE 2, inventário por origem e resultado, controle de revisão e validação de fontes e cobertura.
- Motor de estados, restrições, estoque e falhas. Otimização de custo esperado e chance no saldo, simulações reproduzíveis, comparação e projeção das receitas.
- Interface Exile Forge em pt-BR com configuração, colagem de item, preços, catálogo, processamento, estratégias, compras, assistente e histórico local.
- Consulta ao POE2 Scout, unidade ex, preços manuais e filtros para conferência de bases. API Fastify, OpenAPI, SSE, threads, PostgreSQL, Redis, BullMQ, ambiente Docker e CI.

### Correções na revisão

- Preservado o orçamento em transições condicionais, custos de alta precisão e mudanças de política na revisita a um estado.
- Corrigidos o nível recomendado da base vencedora, o preço e o estoque ao retomar a sessão, a rotulagem de materiais após atualizar cotações e o tratamento de alvos já atendidos.
- Bloqueados o avanço sem preço no modo de chance, formatos incompatíveis de objetivo e propostas de ações não comprovadas. Adicionadas validações de seleção no Well, serviços com custo observado e destruição da peça.

### Limitações da versão

A [matriz](docs/ITEMS_MATRIX.md) registra cenários verificados em 462 de 865 ações identificadas. A [lista de limitações](docs/KNOWN_ISSUES.md) abrange disponibilidade, pesos, interações, hipóteses estatísticas, fontes de preço e restrições da busca.
