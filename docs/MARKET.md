# Mercado de Conquerors of Wraeclast

O backend usa somente dados de PoE 2, com patch e liga em `data/reference/version.json`. A referência é o Exalted Orb. O jogador pode informar um preço manual em ex para cada insumo e base e declarar o que já possui. Mantenha o valor unitário dos recursos em estoque para o cálculo econômico e desconte do gasto adicional apenas as unidades utilizadas. O valor de revenda assumido é zero. A estimativa de recuperação por revenda continua pendente por falta de evidência de liquidez de cada estado de item.

## Fontes e restrições verificadas em 14/12/2026

- [GGG, Currency Exchange](https://www.pathofexile.com/developer/docs/reference#currencyexchange) fornece agregados históricos públicos a cada hora, com a seleção de realm `poe2`. O [changelog](https://www.pathofexile.com/developer/docs/changelog) documenta a transição para o CDN. Não há ordens correntes nem API oficial documentada para buscar anúncios de bases de PoE 2. As [diretrizes](https://www.pathofexile.com/developer/docs#guidelines) exigem identificação e contato e vedam engenharia reversa. Não havia identificação registrada disponível. Nenhuma sessão do jogador é usada.
- [POE2 Scout](https://api.poe2scout.com/swagger), [OpenAPI v1](https://api.poe2scout.com/openapi/v1.json). Fonte comunitária adotada para as cotações. Acesso público sem credenciais aos três endpoints de leitura testados, sem limite numérico explícito no esquema. O [repositório](https://github.com/poe2scout/poe2scout) indica MIT para o código. Não inferimos licença para republicar um feed bruto. Os relatórios registram contagens, identificadores e evidência de presença. Reavaliar os termos antes da publicação.
- [poe.ninja](https://poe.ninja/docs/api) permite uso de endpoints documentados de economia. Solicita contato no User-Agent, proxy próprio, cache condicional com ETag e volume moderado. O endpoint de bases genéricas é específico de PoE 1. Adaptador adicional pendente. Não se enviaram endereços pessoais ou privados.

## Aquisição e atualização

`GET /api/market/prices` usa `getMarketPrices()` em `packages/market/index.ts`. As requisições externas são feitas no servidor exclusivamente a `https://api.poe2scout.com/poe2/Leagues`, seguido de `/{liga}/ExchangeSnapshot` e `/{liga}/SnapshotPairs`. O primeiro resultado deve identificar exatamente a liga como atual. O segundo fornece `Epoch` e moeda-base, o terceiro fornece IDs GGG, nomes, volumes dos dois lados e um único ID de snapshot. Os dois últimos endpoints não publicam uma chave temporal comum. `updatedAt` indica a hora de referência aproximada do agregado. `fetchedAt` registra a leitura efetiva.

A API devolve metadados, `prices` com preços utilizáveis, `quotes` com observações e motivos de recusa, `excluded` com itens sem correspondência ou indisponíveis e `warnings` com falhas de atualização. As chaves são geradas por `resourceId` do domínio. Um preço ausente pode ser completado por uma estimativa de anúncios ou por informação manual. Bases preparadas, serviços, acessos e insumos sem histórico podem exigir consulta ao jogador.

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

## Estimativa automática de bases por anúncios comparáveis

O cliente em [listings.ts](../packages/market/listings.ts) integra duas fontes independentes. Com `BASE_LISTINGS_URL` no ambiente da API, o servidor lê uma captura JSON de um provedor autorizado via HTTPS. Sem configuração, o jogador pode importar uma captura ou preencher os anúncios que consultou. Uma importação nunca altera o cache compartilhado nem aciona uma consulta externa. O preço manual permanece disponível. A estimativa mede preços pedidos, sem comprovar venda, liquidez ou disponibilidade.

### Verificação de fontes em 14/12/2026

- A [referência da GGG](https://www.pathofexile.com/developer/docs/reference#publicstashes) documenta `GET /public-stash-tabs` para PC de PoE 1, Xbox e Sony. O reino poe2 não está disponível para esse fluxo. Os esquemas [Item](https://www.pathofexile.com/developer/docs/reference#type-Item) e [ItemMod](https://www.pathofexile.com/developer/docs/reference#type-ItemMod) incluem campos específicos de PoE 2. A compatibilidade de formato serve para importações autorizadas e independe de acesso ao serviço de abas.
- Na conferência do [catálogo Scout da liga](https://api.poe2scout.com/poe2/Leagues/Conquerors%20of%20Wraeclast/Items), os dois registros com Rattling Sceptre eram únicos, Hand of Weeping Black e The Dark Defiler. Nenhum trazia iLvl e afixos da base preparada. A [documentação do poe.ninja](https://poe.ninja/docs/api) limita BaseType ao PoE 1.
- Não foi identificado provedor público compatível para ativar por padrão. FIN-002 ainda depende de uma fonte contínua autorizada. Nenhum adaptador consulta o Trade automaticamente ou utiliza sessão de jogador.

### Configuração e formato

Configure `BASE_LISTINGS_URL` com o endereço HTTPS de uma captura completa que o operador tenha autorização para consultar. Reinicie a API. O endereço é fixo no servidor e não recebe parâmetros do jogador. O provedor deve remover anúncios retirados, revisar a disponibilidade a cada captura e manter IDs pseudônimos estáveis dentro dela. O cliente exige resposta JSON, proíbe redirecionamentos, limita a leitura a 8 MiB em 8 segundos e compartilha uma requisição em andamento. Uma captura pode ter até 5.000 anúncios. A atualização ocorre sob demanda após cinco minutos ou o `max-age` maior do provedor. Após falha aguarda ao menos um minuto, respeita `Retry-After` e usa o último conjunto válido com aviso até o vencimento. `MARKET_DISABLED=1` desliga consultas externas. Dados locais continuam utilizáveis.

| Campo               | Conteúdo                                                                                                                          |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| league, realm, mode | Valores ativos de [version.json](../data/reference/version.json). Nesta versão, Conquerors of Wraeclast, poe2 e trade-softcore    |
| observedAt          | Instante real da conferência de todo o conjunto em ISO 8601 com fuso. Vence em 30 minutos. Horários futuros são rejeitados        |
| listings            | Lista de objetos com exatamente `id`, `seller`, `text`, `amount`, `currency`. A importação pela interface admite 3 a 100 anúncios |
| id, seller          | Identificadores de anúncio e vendedor, textos de até 200 caracteres, comparados sem distinção de caixa. Evite nomes de conta      |
| text                | Texto copiado de um único item, até 8.192 caracteres, sem dados pessoais, preço ou mensagem de negociação                         |
| amount, currency    | Preço unitário numérico positivo até 1 bilhão, em `exalted` ou `ex`. Outras moedas são excluídas                                  |

Como alternativa a `listings`, o campo `stashes` aceita uma captura completa com abas públicas, `league`, `accountName` pseudônimo e `items`. O [adaptador](../packages/market/public-items.ts) exige itens de reino poe2, verificados e identificados, com `id`, `rarity`, `baseType` e `ilvl`. Lê qualidade em `properties`, encaixes em `sockets`, modificadores em `implicitMods` e `explicitMods` como objetos com `description`. Aceita preço simples em `note` ou, se ausente, no nome da aba, com marcador `~price` ou `~b/o`. Recusa estados especiais, outras famílias de modificadores, flags de linha e preços fracionários escritos como razão. Deltas de abas não são uma captura completa.

### Cálculo e limites

1. Confira liga, modo, reino e horário. Ignore registros inválidos. Colapse anúncios idênticos com o mesmo ID e elimine IDs com versões contraditórias. Na importação pela interface, remova duplicatas antes de enviar.
2. Identifique a base e variante pelo catálogo. Analise o texto e valide o item. Compare iLvl exato, raridade, qualidade, encaixes vazios, estados e conjunto de afixos. Aceite bases normais e mágicas com no máximo um afixo natural de tier conhecido. A preparação com +3 exige o mesmo tier e valor. Linhas extras, não resolvidas e origens especiais reconhecidas excluem a peça. Quando o texto não explicita a origem, o fornecedor ou jogador precisa confirmar a preparação. A captura e o número de vendedores são declarações da fonte.
3. Retenha o preço mínimo de cada vendedor. Exija três vendedores distintos e razão máximo/mínimo de até 2. A mediana simples usa a média dos dois centrais em amostra par. Os limiares são heurísticos e precisam de validação longitudinal.
4. O resultado expõe origem, método, tamanho da amostra, mínimo, máximo, horários de referência e vencimento, avisos e preço em ex. Apenas `estimated` contém preço. `insufficient`, `conflict` e `unavailable` mantêm o valor desconhecido. Os dados individuais e a URL completa não são devolvidos.

Para verificar o fluxo sem rede, execute `pnpm exec vitest run tests/market`. O [exemplo de captura](../tests/market/listing-fixture.ts) é sintético e exclusivo dos testes.

### Da consulta ao custo da receita

Na API, antes da fila, a [geração de compras](../packages/crafting-engine/graph.ts) produz candidatos pelas mesmas regras do planejamento, inclusive variações de nível. O limite é de 96 candidatos entre até 24 bases. A API descarta ofertas explícitas, preços já conhecidos e estados sem compra comparável. Somente o resumo da captura entra na fila e na chave do cache. O worker recusa estimativas expiradas na espera. Os [testes](../tests/api/base-quote.test.ts) cobrem a aplicação do preço ao solver, precedência manual, peça em estoque, vencimento e isolamento dos dados individuais.

Em **Cotar base → Importar anúncios**, confira a liga, o horário e a distinção entre vendedores. Para colagem individual, essa distinção depende da confirmação do jogador. No JSON, a interface atribui pseudônimos e mantém a equivalência entre registros de um mesmo vendedor. Remova dados pessoais do texto livre antes de enviar. Aplique a estimativa para recalcular. O plano local conserva o resumo importado até o próximo recálculo, que verifica a validade. Preços manuais prevalecem. O valor importado fica separado do inventário e das preferências de outros planos.
