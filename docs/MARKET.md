# Mercado de Conquerors of Wraeclast

O backend usa somente dados de PoE 2, com patch e liga em `data/reference/version.json`. A referência é o Exalted Orb. O jogador pode informar um preço manual em ex para cada insumo e base e declarar o que já possui. Mantenha o valor unitário dos recursos em estoque para o cálculo econômico e desconte do gasto adicional apenas as unidades utilizadas. O valor de revenda assumido é zero. A estimativa de recuperação por revenda continua pendente por falta de evidência de liquidez de cada estado de item.

## Fontes e restrições verificadas em 14/12/2026

- [GGG, Currency Exchange](https://www.pathofexile.com/developer/docs/reference#currencyexchange) fornece agregados históricos públicos a cada hora, com a seleção de realm `poe2`. O [changelog](https://www.pathofexile.com/developer/docs/changelog) documenta a transição para o CDN. Não há ordens correntes nem API oficial documentada para buscar anúncios de bases de PoE 2. As [diretrizes](https://www.pathofexile.com/developer/docs#guidelines) exigem identificação e contato e vedam engenharia reversa. Não havia identificação registrada disponível. Nenhuma sessão do jogador é usada.
- [POE2 Scout](https://api.poe2scout.com/swagger), [OpenAPI v1](https://api.poe2scout.com/openapi/v1.json). Fonte comunitária adotada para as cotações. Acesso público sem credenciais aos três endpoints de leitura testados, sem limite numérico explícito no esquema. O [repositório](https://github.com/poe2scout/poe2scout) indica MIT para o código. Não inferimos licença para republicar um feed bruto. Os relatórios registram contagens, identificadores e evidência de presença. Reavaliar os termos antes da publicação.
- [poe.ninja](https://poe.ninja/docs/api) permite uso de endpoints documentados de economia. Solicita contato no User-Agent, proxy próprio, cache condicional com ETag e volume moderado. O endpoint de bases genéricas é específico de PoE 1. Adaptador adicional pendente. Não se enviaram endereços pessoais ou privados.

## Aquisição e atualização

`GET /api/market/prices` usa `getMarketPrices()` em `packages/market/index.ts`. As requisições externas são feitas no servidor exclusivamente a `https://api.poe2scout.com/poe2/Leagues`, seguido de `/{liga}/ExchangeSnapshot` e `/{liga}/SnapshotPairs`. O primeiro resultado deve identificar exatamente a liga como atual. O segundo fornece `Epoch` e moeda-base, o terceiro fornece IDs GGG, nomes, volumes dos dois lados e um único ID de snapshot. Os dois últimos endpoints não publicam uma chave temporal comum. `updatedAt` indica a hora de referência aproximada do agregado. `fetchedAt` registra a leitura efetiva.

A API devolve metadados, `prices` com preços utilizáveis, `quotes` com observações e motivos de recusa, `excluded` com itens sem correspondência ou indisponíveis e `warnings` com falhas de atualização. As chaves são geradas por `resourceId` do domínio. Um preço ausente exige informação manual para comparação econômica. Bases preparadas, serviços, acessos e insumos sem histórico podem exigir consulta ao jogador.

O cache local ao processo compartilha consultas simultâneas e atualiza sob demanda após 15 minutos ou o `max-age` maior informado pela fonte. O limite por atualização é de 10 segundos e de 16 MiB por resposta. Após erro, aguarda ao menos cinco minutos e respeita `Retry-After`. Enquanto válida, a leitura anterior fica disponível com aviso. Após quatro horas do horário de referência, cotações automáticas são retiradas de `prices`. Mudança de liga invalida o cache. Reinicie a API ao promover novo catálogo. Defina `MARKET_DISABLED=1` para execução offline. A opção `--use-env-proxy` do Node 24 respeita o proxy do ambiente.

## Estimativa em ex

1. Cruze ID e nome com `getCatalog()` antes de converter. Descarte itens divergentes e consumíveis `use.*` indisponíveis no inventário da versão. A negociação observada não confirma a elegibilidade. Por exemplo, o [post 683 da GGG](https://pathofexile2.com/community/post/683/comment/1453) prevalece sobre a observação de Omen of Chaotic Quantity.
2. Para um recurso R trocado por C, a taxa é o volume de C dividido pelo volume de R no mesmo par e período. Preserve quantidades e moedas em `observations`. C pode ser Exalted ou um intermediário com taxa direta observada para Exalted no mesmo recorte, limitado a Divine e Chaos. Multiplique pela taxa de C em ex. Um Exalted vale uma unidade por definição.
3. Descarte pares com menos de cinco unidades de qualquer lado. É uma heurística de liquidez, sujeita a ajuste. A fonte publica volume, sem a contagem de transações. Um anúncio isolado nunca alimenta a estimativa.
4. Com três taxas válidas, descarte valores abaixo da metade ou acima do dobro da mediana. Se faltarem dois valores concordantes onde havia vários ou se o maior superar o dobro do menor após filtragem, registre conflito e peça preço manual. Esses limites conservadores são escolhas do projeto.
5. Registre mínimo e mediana simples das taxas retidas. A estimativa usa mediana ponderada pelo volume do recurso, com média dos vizinhos em empate de peso acumulado. O preço é uma estimativa de mercado, sem garantia de execução, estoque ou horizonte de venda. Os pares podem ser correlacionados.
6. `applyManualPrices(snapshot, manual)` preserva o snapshot comum e carimba a alteração local. Rejeita números negativos, não finitos e redefinição do padrão ex. Um campo vazio deve ser omitido. Na requisição de planejamento, os preços informados pelo jogador têm precedência.

## Bases e Trade

`POST /api/market/base-search` recebe um objeto com campos opcionais `base`, `itemClass`, `rarity`, `ilvl`, `maxIlvl`, `freePrefixes`, `freeSuffixes`, `sockets`, `quality`, `gemLevel`, `corrupted`, `mirrored` e `modifiers[]` contendo `name`, `min`, `max` e `fractured`. Retorna filtros para conferência, link da liga e aviso de preenchimento manual. O acesso por cliente HTTP à página do Trade retornou desafio 403. Não automatizamos o envio nem a coleta de anúncios. Compare várias ofertas equivalentes e confira disponibilidade antes de registrar a cotação.

## Auditoria e limites

```bash
pnpm exec vitest run tests/market
node --use-env-proxy --import tsx packages/market/audit.ts
```

O segundo comando gera um relatório JSON atualizado de insumos por família a partir de `resourceIds` das ações disponíveis. O relatório histórico [audit.json](../data/reference/market/audit.json) foi gerado em 14/12/2026 às 15h38 UTC para o ID 458937. Havia 409 estimativas, a unidade ex, 121 conflitos, 87 casos de baixa liquidez e uma ausência de taxa após reconciliação. Das 537 entradas distintas declaradas nas 610 ações disponíveis naquele momento, 194 exigiam verificação de preços. O inventário segue em expansão. A contagem não mede cobertura de planos, serviços sem material, bases em estados específicos ou preços futuros. O arquivo [observed.json](../data/reference/market/observed.json) preserva 600 identificações com volume positivo no recorte anterior 458932, com hash e marcação UNVERIFIED, para auditoria cruzada de dados. Nenhum relatório alimenta preços em produção.

Os testes isolam valores sintéticos e cobrem taxas, ordem e escala dos volumes, baixa liquidez, anomalias, rejeição de dados inválidos, divergência do catálogo, liga, falhas, TTL, concorrência, preços manuais e filtros. O backend verificou as duas rotas por injeção HTTP. Falta validação cruzada contínua com uma segunda fonte independente e teste longitudinal dos limiares de liquidez.

## Conferência de 14/12/2026 às 14h01 de Brasília

O comando `pnpm market:audit` recebeu o agregado 458942 de Conquerors of Wraeclast, com horário de referência de 12h00. Houve 407 preços estimados e a unidade ex. A auditoria isolou 124 conflitos, 83 casos de baixa liquidez e um desconhecido. Entre os 537 insumos relacionados a ações com acesso confirmado, 192 não tiveram cotação utilizável. Os resultados mudam com o mercado.

Na geração de compras para alvos naturais, cada iLvl usa uma chave própria. As novas chaves exigem recadastrar a cotação de uma base de plano antigo. Para ofertas específicas, o nome do único e a passiva figuram entre os filtros de conferência. O Trade permanece de consulta manual.

## Compra de uma peça preparada

Na conferência de 14/12/2026, o [OpenAPI v1 do POE2 Scout](https://api.poe2scout.com/openapi/v1.json) enumerou categorias de moedas e únicos. O retorno `Items.GetItemResponse` fornece `CurrentPrice` por tipo, sem atributos, horário e disponibilidade de cada anúncio. A amostra e a dispersão das ofertas comparáveis são desconhecidas. FIN-002 permanece parcial até haver uma fonte permitida de anúncios com esses campos. O aplicativo não envia o texto do jogador ao Trade.

Em **Cotar base**, abra a liga, aplique manualmente os requisitos da etapa e compare peças com a mesma variante, raridade, iLvl, qualidade, encaixes e afixos. O preço em ex é uma declaração manual do jogador. Se colar o texto, o cliente consulta `items/parse`, compara o resultado com o estado de saída da compra e consulta `items/validate`. Rejeita mensagens de ambiguidade, linhas não resolvidas, afixos extras e divergências de tier ou valor fixo. Um tier com intervalo admite os valores validados daquele tier. A ausência de campos de qualidade e encaixes no texto é interpretada como zero. Confira os implícitos, a integridade do texto e a disponibilidade da oferta no jogo. A validação não autentica um anúncio. Sem texto a conferência é inteiramente manual.

A confirmação de posse alimenta o estoque. A primeira compra consome uma unidade e o gasto adicional considera apenas o que faltar. Para repetir após esgotar o estoque é preciso cotar outra unidade. Uma cotação não garante disponibilidade. O custo de uma sequência não estima o gasto até o sucesso.

- As chaves históricas sem prefixo de mercado são reservadas ao reino poe2, liga Conquerors of Wraeclast e modo trade-softcore. Em outro mercado esses três campos antecedem o identificador.
- Uma compra gerada pelo motor fixa a peça pela base, variante quando houver homônimos, preparação, tier e qualidade. A base branca e a mágica de um único afixo têm identificadores diferentes. O nível exigido por um modificador ou informado explicitamente integra a chave. Nos alvos de propriedades sem nível informado, permanece a chave do nível padrão da base ou do tier. Ações de compra com condições especiais usam seus próprios prefixos.
- Uma oferta adicionada na configuração guarda o preço junto da peça. Seu estoque usa `offer-<base>-<SHA-256>` do estado estruturado com propriedades e afixos ordenados, sem texto bruto. Reordenar a lista ou editar o preço não transfere estoque entre peças. O identificador de ação ainda distingue a posição de cada oferta. Chaves antigas por posição são ambíguas e exigem nova confirmação no estoque. Reconfirme também preços antigos de variantes e níveis se a nova chave aparecer sem cotação.

Execute `pnpm exec vitest run tests/market/acquisition.test.ts` para verificar a transição de compra pendente a cotada, edição manual, consumo e recompra do cetro, troca de nível e recusa de peças incompatíveis.
