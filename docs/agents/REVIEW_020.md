# Revisão independente do motor e dos contratos HTTP

**14/12/2026 · PoE 2 1.0.0 Hotfix 9 · Conquerors of Wraeclast**

Examinei a passagem das metas e pesos pelos [contratos](../../packages/contracts/index.ts), a seleção de ações no [grafo](../../packages/crafting-engine/graph.ts), a geração da [receita](../../packages/recipe-generator/index.ts) e a execução em [worker](../../apps/worker/thread.ts). Reproduzi quatro falhas e conferi as correções. As requisições usaram a aplicação Fastify em memória, a fila local e o worker real. Os preços abaixo são dados controlados em ex.

## Quatro falhas reproduzidas

O controle usa **Rattling Sceptre**, pelo menos +3 ao nível das habilidades de lacaios e pelo menos 40% de Espírito aumentado. A primeira compra é um cetro mágico identificado, com apenas o prefixo +3. Custa 2 ex. Cada Perfect Regal Orb custa 1 ex.

| Impacto e cenário                         | Falha observada                                                                                                                                                                                   | Comportamento após a correção                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Alto · Saldo na API                       | Com orçamento de 4, a compra deixava 2. Omitir `budget` ao registrar a falha do orbe em `POST /api/recipes/{id}/advance` restaurava a referência de 4, devolvia 3 e recomendava recomprar a peça. | Na estratégia de chance, a API exige o saldo atual. Sem ele recebi HTTP 400. Com 2, recebi saldo 1 e `stop` após a falha ou `success` após o acerto. O cliente deve passar o saldo devolvido a cada passo.                                                                                                                     |
| Alto · Estoque e preço ao mudar de nível  | Uma unidade da base mágica cadastrada no iLvl 55 também era consumida gratuitamente ao fixar 59 ou 85. A chance mudava junto com o nível, mesmo sem registrar outra peça.                         | [Compras](../../packages/crafting-engine/starts.ts) geradas para metas de afixo natural distinguem o nível no ID e no nome do recurso. Com estoque e preço só de 55, as prévias de 59 e 85 ficaram sem cotação e sem estoque. O [nível automático](../../packages/crafting-engine/levels.ts) e o fixo de 59 usaram o mesmo ID. |
| Médio · Chance exibida para a peça errada | Com cetro normal importado no iLvl 10 e compra de uma base mágica no 55, a tela usava o nível do item reservado.                                                                                  | A resposta mantém iLvl 10 no item inicial e 55 na compra. Conferi no [componente de tentativa](../../apps/web/components/natural.tsx) que a exibição usa a saída da compra quando a receita inicia por ela.                                                                                                                    |
| Médio · Reinício após consumir estoque    | Ao gastar uma base e um orbe do estoque, a falha mandava recuperar a peça separada. A próxima etapa já era outra compra.                                                                          | Com orçamento de 10, uma base e um orbe em estoque, a receita classificou a nova compra como `restart`. A reserva mantém a peça em posse do jogador, sem atribuir crédito de revenda ou perda por destruição.                                                                                                                  |

## Chance, ativação e consumo

- A consulta por base retornou 150 tiers naturais, com os quatro pesos de lacaios ausentes. A peça comprada já ocupa esse grupo. No iLvl 55 a chance direta foi 400/14.500, ou **2,75862%**. No 59 foi 400/13.800, ou **2,89855%**. Esses números dependem dos [pesos estimados](../research/WEIGHTS_DATA.md) e da disponibilidade da base mágica.
- No iLvl 55 com recuperação, orçamento de 20 e preços de 1 ex por Omen of Sinistral Exaltation e por Perfect Exalted Orb, examinei os 20 ramos de recuperação. Cada um orientou desativar os outros Omens, ativar o Sinistral e aplicar o orbe. Cada aplicação consumia uma unidade de cada recurso. A chance na primeira peça foi **12,45779%**. A soma dos gastos médios adicionais da lista foi **16,38062 ex**, igual ao gasto médio da estratégia até concluir ou parar pelo saldo.
- Com o cetro mágico importado, saldo zero e 10 Regal Shards em estoque, a receita combinou os 10 fragmentos e aplicou um Regal Orb comum. A etapa custou zero adicional, com chance de 1/88. A compra de outro orbe ficou fora dessa etapa.

## Controles e limites

Na API, uma simulação repetida com semente 23 retornou o mesmo desfecho. Desativar o sorteio natural invalidou a ação. A aplicação rejeitou peso zero, ajuste manual sem base fixa, iLvl fracionário, intervalo de Espírito com extremo 39,5 e execução de prévia sem preços no modo de chance. Uma consulta com peso manual de 800 para o tier de Espírito ficou marcada como manual. A próxima consulta sem ajuste voltou ao peso estimado de 400. Com `NODE_WATCH_REPORT_DEPENDENCIES=1`, três leituras consecutivas de Ice Nova pela thread preservaram a classe e os dois encaixes.

Os **259 testes de 18 arquivos** passaram após as correções, incluindo os [cenários de regressão](../../tests/integration/plan-regressions.test.ts) e a [auditoria dos sorteios](../../tests/mathematical/rolls.test.ts). Os controles HTTP do cetro acima foram verificações adicionais com `app.inject`. Para repetir a suíte direcionada a partir da raiz do projeto, execute

```sh
pnpm exec vitest run --maxWorkers=1 --reporter=dot tests/api/contract.test.ts tests/api/server.test.ts tests/crafting tests/optimization/natural-cost.test.ts tests/mathematical/rolls.test.ts tests/integration tests/regression/review.test.ts
```

A conferência de nível na tela foi estática. Os testes de transporte usaram a fila local. A revisão não mediu frequências no servidor do jogo, disponibilidade de ofertas, concorrência de produção ou persistência em Redis e PostgreSQL.
