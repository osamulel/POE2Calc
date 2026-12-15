# API HTTP do POE2Calc

O navegador usa a mesma origem da interface. O Next encaminha `/api/*` ao Fastify, localmente em `http://127.0.0.1:3001`. A especificação OpenAPI gerada em [`/api/openapi.json`](http://127.0.0.1:3001/api/openapi.json) contém a versão do contrato. Essa versão é independente do patch, informado por `GET /api/game/version`. Envie UTF-8 e `Content-Type: application/json` nos POST.

## Do item ao próximo passo

Uma gema Ice Nova com dois encaixes já está no inventário. A pessoa quer exatamente três e já possui o insumo. O orçamento é uma entrada do jogador. O exemplo abaixo passa pelo mesmo mecanismo usado na aplicação.

```bash
curl -i http://127.0.0.1:3001/api/planning/optimize \
  -H 'Content-Type: application/json' \
  -d '{
    "classId": "Active Skill Gem",
    "baseId": "Metadata/Items/Gems/SkillGemIceNova",
    "item": {
      "classId": "Active Skill Gem",
      "baseId": "Metadata/Items/Gems/SkillGemIceNova",
      "rarity": "normal", "gemLevel": 1, "sockets": 2, "affixes": []
    },
    "goals": [{"id":"sockets","mode":"required","min":3,"max":3}],
    "objective": "cost",
    "budget": 10,
    "owned": {"lesser-jewellers-orb":1}
  }'
```

1. Guarde o `id` do HTTP 202. A resposta tem `status`, `progress`, `cached` e, em falha, `error`. Acompanhe `/api/planning/jobs/{id}/progress` com EventSource ou consulte `/api/planning/jobs/{id}`.
2. Quando receber `completed`, leia `/api/planning/results/{id}`. Examine `errors`, `warnings`, `audit`, `missingPrices` e `priceInputs`, mesmo se houver receitas. Um cálculo concluído pode retornar zero estratégias. Um resultado com `priced: false` não possui comparação de custo e probabilidade de sucesso no orçamento.
3. Leia a receita retornada em `recipes` ou use o ID próprio dela em `/api/recipes/{recipeId}`. Após observar o efeito, envie os identificadores de `steps[].id` e `steps[].outcomes[].id` no POST de avanço. O retorno expõe `item`, `remaining`, `cost`, `nextStepId` e `decision`. A pessoa registra o resultado no histórico local. O servidor não clica no jogo nem reserva insumos.
4. Em caso de divergência, obtenha o novo item pelo parser ou pela edição manual e reenvie o estado completo, o estoque e o saldo restante para `recalculate`. A operação calcula o gasto futuro. O cliente mantém o gasto acumulado anterior.

O teste `tests/api/contract.test.ts` percorre esse caso com dados reais do catálogo, inclusive a interpretação do texto, a simulação e o custo adicional zero.

## Rotas

Todos os caminhos da tabela têm prefixo `/api`. A notação `{id}` representa UUID.

| Método e caminho | Entrada | Saída principal |
|---|---|---|
| GET `/health` | — | Prontidão da API, banco e fila quando configurados |
| GET `/game/version` | — | Patch, liga, fontes e data de conferência |
| GET `/game/coverage` | — | Versão, contagens e indicador de inventário incompleto |
| GET `/items/classes` | Filtros de página | Classes disponíveis |
| GET `/items/bases` | Filtros de página | Bases, propriedades e requisitos |
| GET `/items/modifiers` | Filtros de página | Grupos, tags e tiers com pesos possivelmente nulos |
| GET `/crafting/actions` | Filtros de página | Inventário de ações sem `baseId`, propriedades específicas quando a base é informada |
| POST `/items/gem-art` | `{id}` com ID Metadata da gema | URL de inventário verificada ou `null` em `url`. [Escopo e limites](ICONS.md#gemas-selecionadas) |
| POST `/items/parse` | `{text}` de até 65.536 caracteres | `item`, `choices`, `warnings` e linhas sem correspondência em `unresolved` |
| POST `/items/validate` | `{item}` | Erros de compatibilidade em `errors` |
| POST `/crafting/well/estimate` | `{request, actionId, observations}` | Acertos, amostra, exclusões, frequência condicional e intervalo de Wilson |
| POST `/crafting/validate` | `{request,actionId,stateId?,seed?}` | `valid`, `errors` e detalhes de ação válida |
| POST `/crafting/simulate` | Mesmo formato | Um resultado de ação, estado, item, probabilidade e descrição |
| POST `/crafting/well` | `{request,options?,fee?,choice?}` | Candidatos, prévia das três decisões ou confirmação de uma oferta observada |
| POST `/planning/optimize` | `PlanRequest` | HTTP 202 e URL do processamento no cabeçalho `Location` |
| POST `/planning/recalculate` | `PlanRequest` atualizado | Nova avaliação pelos mesmos motores |
| GET `/planning/jobs/{id}` | ID do processamento | Estado atual |
| GET `/planning/jobs/{id}/progress` | Mesmo ID | SSE em eventos `message` |
| DELETE `/planning/jobs/{id}` | Mesmo ID | Cancelamento do trabalho pendente ou estado atual quando já finalizado |
| GET `/planning/results/{id}` | Mesmo ID | Resultado do planejamento com as receitas encontradas, auditoria e avisos |
| GET `/market/prices` | — | Unidade, preços, detalhes de conversão, fonte, datas e avisos |
| POST `/market/base-quote` | `{item, imported?}` | Estimativa por ofertas comparáveis do feed ou de uma captura local |
| POST `/market/base-search` | Filtros do schema em `packages/market/search.ts` | Link para a liga e filtros a aplicar manualmente |
| GET `/recipes/{id}` | ID da receita | Política, etapas, métricas e compras |
| POST `/recipes/{id}/advance` | `{stepId,outcomeId,budget}` com saldo obrigatório no modo `chance` | Decisão e novo estado conforme a política e o orçamento informado |

A paginação retorna `{items,total,offset,limit}` e recebe `q`, `classId`, `baseId`, `offset` e `limit` como parâmetros de consulta. O início padrão é zero e a página padrão tem 100 entradas, com limite de 1.000. Use identificadores do catálogo e codificação de URL para barras e espaços.

## Observações, metas e saldo

`maxStates` pode reduzir o limite da busca a um inteiro entre 2 e 440. Consulte `audit`, inclusive `limit`, `missing-price`, `rule`, `missing-data` e `observation`. Uma meta de afixo aceita filtros independentes `origin` e `fractured`. Sem origem comprovada, um item legado não satisfaz uma exigência de origem específica. O histórico mantém o texto da linha e permite corrigir o item.

Receitas com `guided` igual a `well` ou `roll` aparecem após as estratégias avaliadas. Têm `metrics: null`, sem chance de acerto inferida. A flag `priced` abrange apenas os gastos até a pausa. `attempt` separa aquisição, materiais, subtotal conhecido, valor bruto e desembolso após estoque. `matches` enumera os resultados das condições na ordem do pedido. Para uma proibição, `false` significa que a condição foi respeitada. Valores desconhecidos permanecem nulos. A simulação de uma ação que exige observação devolve `observation: true`, `p: null` e o estado parcial. Nenhuma linha é sorteada no Well.

Para usar [o contrato do Well](../packages/contracts/well.ts), envie um pedido de planejamento atualizado com o item e o saldo após o gasto, sem o envelope de job.

1. Com `request.item.desecration="hidden"`, envie só `request` para obter `candidates` filtrados pelo estado. Envie também `options` com três linhas do mesmo lado e `fee` em ex, inclusive zero, para receber o item `offered` e as três avaliações. Cada linha tem ID e tier. Para valores simples use `value`. Em híbridos use `values` na ordem dos atributos.
2. Guarde o item retornado. Envie-o dentro de `request` para retomar a prévia. Nessa fase o servidor recusa substituir opções e preço. A prévia não debita nada.
3. Acrescente `choice` de 0 a 2 para confirmar. O servidor confere novamente a peça, cobra o custo informado, devolve `item` revelado, `remaining`, `cost`, `matches` e `complete`. A posse do estado é do cliente. Ao prosseguir, envie a nova peça e o novo saldo. Uma peça revelada não aceita uma segunda confirmação. Veja os [casos HTTP](../tests/integration/craft-matrix.test.ts).

## Validação e andamento

As definições TypeScript estão em `packages/domain` e `packages/recipe-generator`. Os schemas Zod em `packages/contracts/schema.ts` validam a fronteira. Em `PlanRequest`, forneça `classId`, uma lista de 1 a 24 `goals`, `objective` igual a `chance` ou `cost` e `budget` em ex. Cada condição combina um identificador e um modo entre `required`, `optional` e `forbidden`. `groups` mapeia o identificador de cada grupo para seu mínimo de condições obrigatórias. `starts` recebe alternativas de compra com item e preço. `prices` contém preços por unidade em ex e `owned` as quantidades já possuídas. O cliente consolida a cotação e as substituições manuais antes da busca. A ausência de um preço permanece distinta de zero.

O estado progride de `queued` a `running` e termina em `completed`, `failed` ou `cancelled`. Os marcos de progresso representam fases do trabalho, sem estimar o tempo restante. Eles marcam entrada em fila, execução, carregamento do domínio, gravação e conclusão com 0, 10, 40, 95 e 100. O SSE lê o estado a cada 250 ms e publica alterações, então etapas rápidas podem aparecer agrupadas. Conexões encerram após 30 segundos ou em estado terminal. O EventSource nativo reconecta em caso de encerramento intermediário. Feche-o explicitamente ao receber o estado final.

A fila deduplica pedidos equivalentes dentro do escopo do cookie aleatório `poe_session`, com validade de um dia, HttpOnly e SameSite Strict. Preserve o cookie ao testar o cache. A mesma requisição de outro navegador recebe outro processamento. O cancelamento afeta todos os observadores do mesmo ID e se encerra quando a gravação inicia. A posse do ID permite consultar o resultado. Trate a URL como privada. Este modelo não oferece autenticação por conta.

## Afixos, hipóteses e acompanhamento

- `GET /items/modifiers` com `baseId` expõe `weightSource` e `estimatedWeight` nos tiers naturais. O campo `weight` continua reservado ao valor confirmado. Com somente `classId`, o retorno cobre a classe inteira. O mesmo vale para as propriedades de `/crafting/actions`.
- Em `PlanRequest`, `baseLevel` fixa o iLvl da compra gerada, de 1 a 100. Ofertas e itens já existentes preservam seu nível real. Para alvos naturais envie o ID exato de `priceInputs`, incluindo `-ilvl-N`. O estoque e a cotação de uma peça de outro nível ficam separados.
- `naturalRolls` aceita estimativas por padrão. Use `false` para excluí-las. `weightOverrides` exige `baseId` e aceita até 500 pesos positivos, de 0,000001 a 1 bilhão, por ID de tier dessa base. O estado de um sorteio ajustado é `MANUAL`. Se faltar um concorrente, o sorteio é omitido e a auditoria registra a lacuna.
- `recoverRegal: true` permite avaliar uma recuperação na base fixa ou importada quando resta uma linha natural a obter após a promoção. Confira a descrição dos estados em [Interações](INTERACTIONS.md). As etapas oferecem `roll`, `rollOptions` e, nas compras comparadas, `levels`. As [métricas da tentativa](RECIPE_GENERATION.md) distinguem uma peça da política completa.
- O avanço HTTP é uma projeção sem estado de sessão no servidor. Em `chance`, envie o saldo inicial no primeiro avanço e `remaining` no seguinte, mesmo após uma recompra. Omitir o saldo retorna HTTP 400. Em `cost` a omissão usa o saldo de referência. O cliente conserva o histórico.
- `POST /market/base-search` inclui `uniqueName` e `allocation` nos filtros manuais de uma oferta de único observado. O nome informado não confirma o acesso à peça nem suas demais propriedades.

## Limites e falhas

- O limite geral é de 360 chamadas por minuto por IP e o de cada rota de planejamento é de 24 por minuto. O backend usa o IP do par da conexão. Réplicas mantêm contadores separados e o proxy pode agrupar vários clientes sob o mesmo IP.
- Corpos de requisição aceitam até 256 KiB. `POE_QUEUE_LIMIT`, `POE_CONCURRENCY` e `POE_TIMEOUT_MS` controlam trabalho, paralelismo e tempo de cálculo. Veja [a operação dos serviços](DEPLOYMENT.md).
- Erros HTTP têm formato `{error: string}`. 400 indica entrada ou transição inválida, 404 ausência ou expiração, 409 cálculo pendente, 410 cancelamento, 413 corpo excessivo, 415 tipo de mídia inválido, 422 cálculo encerrado com erro, 429 limitação de taxa, 500 falha interna e 503 serviço indisponível ou fila cheia. Para fila cheia use o intervalo do cabeçalho `Retry-After`.
- A API descarta itens brutos colados após a análise. Logs padrão registram o caminho parametrizado, identificador interno de requisição, duração e código HTTP. A retenção dos planos é descrita em [Banco de dados](DATABASE.md).

## Entradas condicionadas a observação

A tela de importação transmite os campos de [itemSchema](../packages/contracts/schema.ts). Todos são opcionais fora da operação correspondente. O texto bruto de um item é analisado antes de ser convertido em um pedido de planejamento.

| Operação | Evidência no pedido |
|---|---|
| Identificar | `item.identification="unidentified"`, alvo `identified` de valor textual `true` |
| Aplicar um osso elegível | `item.desecration="none"` após conferir ausência de marca e efeitos pendentes. Alvo `desecration` com valor `hidden` |
| Escolher no Well | `item.desecration="offered"`, três `wellOptions` com `id`, `tierId`, `value`, mais `wellFee` em ex e alvo de afixo |
| Qualidade de Catalyst | `qualityType` entre as opções da classe, percentual `quality` da peça e, para projetar o percentual, `qualityPerUse` observado |
| Converter gema | `item.reshapeGold` com tarifa positiva da prévia, `owned.gold` suficiente e alvo `reshaped` de valor textual `true` |
| Extrair | `item.socketed` com nomes de catálogo, `item.unboundConfirmed=true` e alvo `recovered` com o nome do componente |
| Fraturar | `item.desecration="none"` e quatro ou mais afixos naturais reconhecidos, com o alvo `fractured` de valor textual `true` |

`GET /api/game/coverage` contém `evidence` quando existe um relatório compatível. Os totais de ações com tutorial, ações verificadas e pares verificados têm denominadores distintos. A aplicação usa o catálogo de referência e somente o resumo da matriz. Para gerar novamente, use `pnpm data:coverage` e reinicie a API e os workers.

## Ofertas de bases e primeiras revelações

`POST /api/market/base-quote` exige o item exato da etapa de compra. O [formato de captura](MARKET.md#configuração-e-formato) em `imported` substitui a consulta ao feed nesta chamada. A resposta inclui `status`, `source`, `method`, `sample`, `min`, `max`, `ex`, `updatedAt`, `expiresAt` e `warnings`. Se a cotação for inviável, `ex` fica nulo. A rota rejeita URL enviada pelo cliente.

Com o feed configurado, `optimize` e `recalculate` usam uma captura para até 96 entradas de compra alternadas entre as bases pesquisadas. O resultado inclui `baseQuotes` por ID de recurso consultado. A API reserva esse campo para a comunicação com o worker. O pedido público continua aceitando preços explícitos em `prices`. A validade do feed é conferida novamente ao iniciar o cálculo. Os preços locais que o jogador aplicou entram em `prices` após validação da idade no navegador.

`POST /api/crafting/well/estimate` recebe o pedido com a peça `hidden` do último passo guiado e o respectivo `actionId`. Cada elemento de `observations` traz `id` estável por aplicação, `patch`, `actionId`, `firstReveal` booleano e a peça `item` em estado `offered` devolvida pela prévia de `/crafting/well`. Limite de 120 entradas, com o mesmo teto de 256 KiB por solicitação. O servidor valida a ação e reavalia cada trio para as metas do pedido. A amostra fica fora da fila e do armazenamento do servidor.

A resposta contém `status`, `attempts`, `hits`, `excluded`, `probability`, `lower` e `upper`. O intervalo e a frequência usam escala de 0 a 1. Sem observações comparáveis, os três valores são nulos. A frequência permanece nula abaixo de 30 trios. Consulte a [metodologia](research/REVEAL.md#contrato-seleção-e-incerteza) antes de interpretar os números.
