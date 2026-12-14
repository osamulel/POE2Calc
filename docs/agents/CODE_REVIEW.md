# Revisão independente do código

Revisão do agente 12 em 14/12/2026, com o catálogo `1.0.0 Hotfix 9`. O escopo segue as seções 18, 21 e 25 de [Requisitos](../REQUIREMENTS.md). Foram examinados a API e as filas, a validação dos contratos, a construção do grafo, os dois objetivos de otimização, a geração das compras e a continuidade de sessões na interface.

## Achados reproduzidos

Os responsáveis pelos módulos aplicaram as correções. Os 12 testes em [review.test.ts](../../tests/regression/review.test.ts) exercitam os casos abaixo com itens do catálogo e preços controlados, em ex. Esses preços servem exclusivamente aos testes.

| Impacto | Reprodução e falha observada                                                                                                                                                                                                                                | Resultado verificado depois da correção                                                                                                                                                                             |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alto    | Em `crafting-engine/graph.ts`, importar Fireball impedia comparar uma compra enquanto ainda houvesse ação sobre a gema. A primeira corrupção custava 8, a gema já corrompida custava 1 e a segunda corrupção custava 2. O plano estimava custo médio de 13. | A compra da gema já corrompida entra na comparação. Com a estimativa de sobrevivência de 50% usada pelo modelo, o custo médio é (1 + 2) / 0,5 = 6. Com saldo 3 há uma tentativa e o assistente para após uma perda. |
| Alto    | Em `recipe-generator/index.ts`, a prévia sem o preço da gema herdava a política por contagem de ações. A API permitia avançar no modo de chance mesmo com saldo de 1 e operação de custo 2.                                                                 | A prévia continua consultável, com métricas nulas. A chamada direta de `advance` rejeita a execução enquanto faltarem preços no modo de chance.                                                                     |
| Alto    | Em `crafting-engine/properties.ts`, uma condição entre pelo menos 1 ou 2 encaixes em Rusted Cuirass forçava o maior valor. Com preço 1 para a base e 1 por orbe, o motor cobrava 3 e descartava a rota com saldo 2.                                         | Ambos os objetivos selecionam um orbe, custo 2 e chance de 100%. Em `starts.ts`, a compra de uma base com 10% ou 20% de qualidade também considera os dois valores em qualquer ordem.                               |
| Alto    | Em `contracts/schema.ts`, uma Fireball de nível 3 e dois encaixes satisfazia imediatamente os pedidos de cinco encaixes expressos como texto, nível de gema expresso como tier ou raridade expressa como intervalo.                                         | A fronteira Zod rejeita os três formatos incompatíveis antes da otimização. O domínio centraliza as regras dos campos.                                                                                              |
| Alto    | Em `item-parser/index.ts`, a importação de uma gema sem Item Level e com a marca `Twice Corrupted` perdia as restrições de corrupção.                                                                                                                       | A importação atribui tanto `corrupted` quanto `twiceCorrupted`.                                                                                                                                                     |
| Médio   | Em `contracts/index.ts`, a comparação entre Rough Greaves a 10 e Ornate Greaves a 1 recomendava o nível da primeira opção do catálogo.                                                                                                                      | O nível mínimo permanece separado do recomendado. O nível recomendado acompanha a base da estratégia vencedora.                                                                                                     |

## Integração e revisão estática

- **Sessões.** Em `apps/web/app/page.tsx` e `components/results.tsx`, preencher uma cotação depois de replanejar podia criar outra sessão, perder gastos ou reutilizar o estoque global. A leitura da correção confirmou a passagem do identificador, do registro de gastos e dos insumos da sessão. Durante a execução, o formulário de cotações fica oculto para impedir que um novo cálculo use o item e o saldo iniciais. Recomenda-se manter um teste de navegador que registre um gasto, replaneje, complete uma cotação e reabra o histórico.
- **Persistência e preços.** `apps/web/lib/store.ts` reutiliza a conexão do IndexedDB. A interface verifica a idade das cotações antes de compor um novo pedido e mantém os preços manuais. O histórico ainda carrega os planos completos na abertura. Convém medir esse custo em perfis com muitos planos antes de aumentar a retenção.
- **API e filas.** O fluxo de criação, acompanhamento por eventos, obtenção de resultado, simulação e avanço passou por teste com a aplicação Fastify e execução local. O parser de textos extensos passou a usar uma thread com tempo e memória limitados. Foram revisados a validação de entrada, o limite de corpo, o cancelamento, a deduplicação e o tratamento de expiração. O cookie delimita o cache. A posse de um identificador permite consultar o resultado, conforme [API](../API.md). As URLs de resultados devem permanecer privadas.
- **Arquitetura.** O motor descreve estados e transições. O otimizador trabalha com o grafo numérico. A receita consulta a mesma política para orientar a continuação. A UI usa a função de avanço compartilhada. Manter a identidade do estado sincronizada com novos campos de item é necessário para preservar diferenças de elegibilidade e estoque.

## Verificação reproduzível

Com Node 24 e as dependências instaladas, foram aprovados 110 testes em 13 arquivos na execução direcionada, além da checagem TypeScript da raiz, ESLint e Prettier no arquivo novo.

```sh
pnpm exec vitest run tests/regression/review.test.ts tests/api/contract.test.ts tests/api/server.test.ts tests/crafting tests/optimization tests/mathematical tests/probability tests/market tests/integration
pnpm exec tsc --noEmit
pnpm exec eslint tests/regression/review.test.ts
pnpm exec prettier --check tests/regression/review.test.ts
```

## Limites e aceite

A revisão comprova as correções nos cenários descritos. A geração do grafo tem limites de bases, estados e transições. A primeira política otimiza as alternativas representadas e precificadas, sujeita aos avisos de arredondamento e de busca. As demais estratégias são obtidas com exclusões sucessivas e podem omitir alternativas. A [auditoria matemática](MATH_AUDIT.md) detalha as verificações numéricas.

A cobertura integral exigida pela seção 25 continua em aberto para as variantes sem regras, pesos ou testes suficientes nas [matrizes](../MECHANICS_MATRIX.md). O valor de 50% do cenário de corrupção reproduz a estimativa cadastrada. Sua calibração dentro do jogo, a execução em navegador, a carga concorrente em produção e os serviços Redis, PostgreSQL e Docker ficaram fora desta rodada independente.
