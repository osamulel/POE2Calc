# Validação de craft em 14/12/2026

A regressão do Rattling Sceptre passou de **0 para 12 de 12 entradas com a opção do Well**. Cada uma oferece três variantes de Jawbone. A chance de aparecer Spirit no Well continua desconhecida. A escolha, a aplicação da moeda e a compra são eventos separados.

[Revisão independente e matriz de cenários](agents/CRAFT_REVIEW.md) · [Entradas, estados e alternativas antes e depois](agents/craft-sceptre.json) · [Matriz por ação e classe](ITEMS_MATRIX.md) · [Aceite](ACCEPTANCE.md)

## Nova validação em 15/12/2026 UTC

O ponto de partida foi `95ac6da` na `main`. O GPT Astra e seis agentes revisaram arte, fontes, preços, registro das ofertas e testes. Mantivemos o catálogo e os pesos anteriores. Os preços e trios de teste são sintéticos. A decisão do jogador e a disponibilidade ao vivo de uma oferta continuam independentes da estimativa.

- **Compra e orçamento.** O [fluxo do cetro](../tests/e2e/empirico.spec.ts) usa três ofertas de 9, 10 e 11 ex de vendedores distintos para a base mágica +3 iLvl 60. A mediana de 10 ex, a essência de 6,75 ex e os 2 ex da aplicação deixam 21,25 ex de 40. A taxa de 1 ex leva o total gasto a 19,75 ex. Retomar a prévia preserva saldo e uma única observação. O [teste de API](../tests/api/base-quote.test.ts) confere ainda o caso iLvl 55 com um feed simulado e uma alteração manual da cotação. Repetimos a cotação local com Crude Bow e Rough Greaves normais no iLvl 60, sem afixos, qualidade ou encaixes. Para os mesmos preços de teste o cliente reconheceu três vendedores em cada caso e calculou 10 ex.
- **Well.** A mesma tela permite avaliar um arquivo separado. Com 12 sucessos em 30 primeiras ofertas, o resultado sintético é 40%, intervalo de 24,59% a 57,68%. O [controle matemático](../tests/crafting/well-estimate.test.ts) usa bisseção independente. [Arco e botas](../tests/crafting/well-eligibility.test.ts) exercitam o lado Dextral e materiais distintos, com 9 acertos em 30 trios de teste. O servidor verificou o fluxo com 120 ofertas e recusou troca de patch. Essas taxas não são medições do jogo.
- **Arte.** As [capturas e fontes](ICONS.md) documentam a inspeção das imagens reais nos dois tamanhos de tela e a consulta de uma gema selecionada. As falhas de rede, a troca de base e o consentimento são exercitados no [Chromium](../tests/e2e/icons.spec.ts).

**Resultado da rodada.** O build de produção passou nos 19 fluxos em Chromium em 2,3 minutos com `ICON_SCREENSHOTS=1`, incluindo dois testes adicionais com as imagens das CDNs. O Chromium usou um perfil temporário com a autoridade certificadora do ambiente, mantendo HTTPS verificado. A suíte Vitest passou com 410 testes em 40 arquivos, PostgreSQL 17 e Redis 7. Conferimos ainda validação do catálogo, pesos, ações naturais, pesquisa, cobertura, três testes Python de arte, os 11 hashes e dimensões, ESLint, TypeScript, benchmark, smoke e a configuração do Compose. Os testes de interface usaram o servidor Next de produção e a API local. Não houve acesso à conta do jogo.

## Escopo e reprodução da rodada de 14/12

O checkout existente passou para `main` com rastreamento de `origin/main`. O comando `git pull --ff-only origin main` confirmou `8cc61b6`. A única diferença desde `00e2468` era o [pedido de melhorias](PROMPT-MELHORIAS-CRAFT.md). A revisão de QA executou uma cópia isolada do código anterior. A coordenação integrou os contratos, o grafo, as receitas, a API e o assistente. Seis agentes GPT Astra dividiram mecânicas, domínio e importação, mercado, busca, ícones e revisão independente.

Mantivemos PoE 2 **1.0.0 Hotfix 9**, Conquerors of Wraeclast, Trade Softcore, build de dados 1.0.0.2.8, conforme a [verificação oficial arquivada](GAME_VERSION.md). A nova consulta à página oficial não forneceu conteúdo suficiente para reconfirmar uma versão posterior. Não houve promoção de catálogo ou alteração de pesos. Os dados de preços, posse, saldo e ofertas nos testes são sintéticos. As verificações não acessam uma conta do jogo.

O [JSON de reprodução](agents/craft-sceptre.json) contém os pedidos completos para compra, mágico e raro com Spirit mínimo 40 e objetivo de chance. Cada `samples[].request` pode ser enviado a `POST /api/planning/optimize`. As seções `before` e `after` trazem projeções do resultado com as ações, os estados após cada resultado e o recorte de auditoria de Desecration, Well e limites. `well.confirmations` registra três escolhas alternativas da mesma prévia. Não some os custos dessas escolhas. A [matriz executável](../tests/integration/craft-matrix.test.ts) varia também o objetivo e o mínimo.

## Receita do cetro

[Comparação e instruções no desktop](ux/well-cetro.png) · [Decisão no Well em tela de 390 px](ux/well-escolhas.png)

| Momento | Regra e decisão | Desembolso do exemplo |
|---|---|---:|
| Compra | Rattling Sceptre mágico, iLvl 60, somente o prefixo de +3 a Minion Skills, qualidade e encaixes zero, sem fratura, corrupção ou espelhamento. Conferir o tooltip, o filtro do Trade e a posse. | 10 ex ou 0 em estoque |
| Preparação | Reforjar 3 × Essence of Command. Usar Greater Essence of Command. O raro preserva +3 e recebe o prefixo de 75–89% de dano dos aliados. Sobra uma vaga de prefixo. | 6,75 ex |
| Alternativa com peso | Ativar Omen of Sinistral Exaltation e usar Greater Exalted Orb. A adição preserva as duas linhas. Um concorrente pode ocupar o último prefixo. | 26,2726 ex |
| Alternativa guiada | Ativar Omen of Sinistral Necromancy e aplicar Preserved ou Ancient Jawbone. O Omen é consumido nesse uso. A terceira vaga fica oculta e reservada. Gnawed também é elegível, sem preço neste cenário. | 2 ex com Preserved ou Ancient |
| Well of Souls | Registrar as três opções reais, tier, valores e custo. Confirmar uma vez. Spirit simples 40% completa as metas. Um híbrido, 39% ou nenhuma linha correspondente deixam o alvo pendente e permitem replanejar. | 1 ex informado no teste de navegador |

A rota direcionada com Exalted custa **43,0226 ex por tentativa** comprando, ou **33,0226 ex** com a base em estoque. Com saldo de 40 ex, faltam 3,0226 ex na compra. A rota sem Omen ainda pode caber. Com o raro em mãos, os pesos estimados dão 600/11.400 (5,2632%) com direcionamento e 600/31.500 (1,9048%) sem ele. Na entrada sem recompra cotada há uma tentativa financiada. Os concorrentes e as frações aceitas constam da [enumeração independente](agents/CRAFT_REVIEW.md#conferência-independente-de-greater-direcionado). Nenhuma das duas razões se aplica ao Well.

No iLvl 60, Gnawed e Preserved admitem T8 a T3 de Spirit simples. Para o mínimo de 40%, T5 serve apenas com 40–44 e T4 e T3 servem integralmente. Ancient aplica o piso de nível de modificador 40 e deixa T4 e T3. A [pesquisa de mecânicas](research/REVEAL.md) registra fontes, limites e as restrições por lado. O custo conhecido da compra até a pausa foi de 18,75 ex. Com a decisão confirmada passou a 19,75 ex, restando 20,25 ex. Uma oferta sem preço deixa o total em aberto.

Na entrada de compra sem cotação com mínimo de 40%, o resultado contém três prévias econômicas incompletas, três guias de Jawbone e seis guias de rolagem natural. Estes últimos partem de outra peça mágica que já tem Spirit. Depois da essência, cada variante de Exalted, com ou sem Omen, pode tentar obter +3. Faltam os pesos dessa família e o plano pede reimportação. A diferença entre as entradas evita atribuir a essas variantes a chance de Spirit calculada na peça que já tinha +3.

Na [captura do navegador](ux/well-cetro.png), só a Preserved recebeu cotação entre as Jawbones. A Greater Exalted Orb sem Omen cabe nos 40 ex e aparece com 1,9% e 23,0226 ex. A sequência direcionada de 43,0226 ex excede o saldo. Na [revisão por contrato](agents/CRAFT_REVIEW.md), a Ancient também recebeu preço de teste.

## Diagnóstico por requisito

| Área | Antes e depois | Implementação e prova |
|---|---|---|
| Geração e poda | A aplicação inicial só era gerada para uma meta isolada. Uma linha oculta também não alcançaria sucesso numérico sem uma distribuição. Agora o motor identifica o lado, confere grupos, nível, capacidade, origem e proteção e recolhe pausas antes da poda. O filtro de preços e a busca reduzida preservam as preparações. | [Grafo](../packages/crafting-engine/graph.ts), [caminhos guiados](../packages/crafting-engine/guided.ts), [otimização](OPTIMIZATION.md). Um teto de dois estados sinaliza busca parcial. |
| Desecration | A meta genérica pode ser atendida por uma linha equivalente revelada. Origem natural obrigatória exclui essa opção. A vaga oculta é substituída pela linha escolhida. Uma tentativa repetida, grupo ocupado, classe errada, lado cheio ou tier incompatível não passa pela validação. | [Regras](../packages/crafting-engine/desecration.ts), [contrato](../packages/contracts/well.ts), [assistente](../apps/web/components/well.tsx), [testes](../tests/crafting/well-eligibility.test.ts). |
| Mercado | O antigo texto de disponibilidade confundia a compra com seu efeito. Agora há cotação manual na etapa, conferência do item, estoque por identidade, gastos da tentativa e bloqueio de saldo. Ofertas antigas por posição pedem reconfirmação. | [Identidade](../packages/crafting-engine/acquisition.ts), [conferência](../packages/market/acquisition.ts), [cotação](../apps/web/components/base-quote.tsx), [testes](../tests/market/acquisition.test.ts). |
| Pesquisa | A substring contínua não encontrava fragmentos invertidos. Agora todos os termos precisam aparecer no mesmo candidato. A ordenação prioriza o campo exato, a frase e os fragmentos, nessa ordem. | [Busca](../apps/web/lib/modifiers.ts), [testes de termos](../apps/web/lib/modifiers.test.ts), [edição por teclado](../tests/e2e/busca.spec.ts). |
| Origem e estado | O nome do bônus não comprova procedência. O texto original, valores, origem e fratura sobrevivem à importação, ao histórico e às decisões. Uma linha híbrida ocupa uma única vaga. | [Modelo](DOMAIN_MODEL.md), [parser](../packages/item-parser/modifiers.ts), [metas](../packages/crafting-engine/targets.ts), [casos de origem](../tests/integration/origins.test.ts). |
| Arte | Ilustrações de categoria podiam representar outra peça. O manifesto associa IDs e variantes a 1.899 caminhos distintos. Na revisão inicial havia 2.829 IDs mapeados, 2.829 imagens ausentes e zero ambiguidades. O nome e um símbolo neutro permanecem visíveis. | [Importador](../scripts/icons/import_icons.py), [componente](../apps/web/components/item-art.tsx), [direitos e capturas](ICONS.md). Consulte a revisão de 15/12 acima. |

## Outras classes e recuperação

- **Crude Bow e Rough Greaves** passaram pelo fluxo HTTP de Dextral Necromancy. O arco usa Jawbone e as botas usam Rib. O lado oposto cheio não bloqueia a vaga de sufixo. A escolha custa 1 ex após aplicar 3 ex em recursos. O servidor rejeita trocar opções já registradas ou exceder o saldo.
- **Rough Greaves** com velocidade, vida e encaixe preservam a preparação. O Regal custa 2 ex e só o ramo de acerto compra o encaixe de 3 ex. A probabilidade estimada do ramo é 20/2.151. O [navegador](../tests/e2e/planejador.spec.ts) conclui um segundo caso com Ornate Greaves, velocidade T2 de pelo menos 30%, vida, encaixe e retomada após recarregar por 6 ex.
- **Stocky Mitts** preservam vida fraturada ao remover a única linha elegível. **Iron Ring** distingue o mesmo bônus natural, revelado e sem procedência confirmada. **Jade Amulet** com peso ausente oferece confirmação da aplicação e reimportação, sem chance artificial.
- A [regressão no navegador](../tests/e2e/cetro.spec.ts) recupera uma falha após Regal, retoma uma oferta antes de escolher e abre uma sessão antiga com preço por posição. Na sessão antiga, o teste confirma que 39% de Spirit não encerra a meta de 40%, que o saldo permanece em 19 ex e que o histórico continua em 21 ex após recarregar.

## Cobertura e limites

A [evidência de Necromancy](../tests/integration/validated-necromancy.json) marca oito pares até a linha oculta. Cinco já tinham evidência. A cobertura passou de 3.549 para **3.552 pares verificados em 488 das 865 ações**. Restam 367 ações sem cenário verificado e 10 indisponíveis. A matriz não afirma cobertura integral de interações.

O guia usa uma preparação determinística por variante e lado até uma observação que possa resolver as condições restantes. Se uma etapa aleatória anteceder essa preparação, replaneje com o resultado observado. Uma rolagem com pesos incompletos pode aparecer como guia separado mesmo que outra base tenha uma estratégia estimável. A geração conjunta de ofertas, as linhas exclusivas sem equivalência e a renovação por Abyssal Echoes permanecem em aberto. A [cotação de bases](MARKET.md) depende de anúncios informados ou de um provedor configurado. A [arte](ICONS.md) usa referências externas com controles de privacidade.

## Como reproduzir a validação

O ambiente desta rodada usa Node 24.22.3, pnpm 11.25.0 e Python 3. A suíte de integração usa as variáveis `TEST_DATABASE_URL` e `TEST_REDIS_URL` apontando para instâncias locais isoladas de PostgreSQL 17 e Redis 7. [Como testar](TESTING.md) descreve a preparação. Nenhum preço de exemplo foi adicionado ao catálogo.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Encerre o servidor de desenvolvimento antes do build. Execute o smoke em outro terminal enquanto o serviço web estiver ativo.

```sh
pnpm data:validate
pnpm data:weights
pnpm data:natural
pnpm data:coverage
python3 scripts/icons/import_icons.py --check
python3 scripts/icons/test_icons.py
pnpm typecheck
pnpm lint
pnpm test
pnpm benchmark
pnpm build
ICON_SCREENSHOTS=1 pnpm test:e2e
pnpm smoke http://127.0.0.1:3000
```

Na rodada de 14/12, a validação de catálogo e pesos passou com sete testes Python. O ensaio de adições naturais manteve 291 de 552 combinações com distribuição estimável. O teste separado do importador de arte verificou arquivos sintéticos, colisões e cache. TypeScript, ESLint, **381 testes em 32 arquivos** sem omissões, build e smoke local passaram. Os dois testes HTTP que incluem inicialização de uma thread usaram limite de 30 segundos após excederem o padrão de 5 segundos sob carga. O tempo limite do produto não foi alterado.

A execução completa no build de produção passou nos **15 fluxos do Chromium em 1,9 min**. O Playwright iniciou web e API locais com mercado externo desativado. Conferimos a comparação de rotas a 1.440 px e as três escolhas a 390 px. A [grade de revisão](ICONS.md) foi atualizada em 15/12 com as imagens reais a 1.280 e 390 px. As verificações não incluem aparelhos físicos. A sessão antiga é inserida no IndexedDB apenas no navegador de teste. O catálogo, a validação, o planejamento e a confirmação usam a aplicação.

A [comparação de desempenho](PERFORMANCE.md#comparação-da-integração-de-craft-em-14122026) inclui as mesmas consultas nas duas revisões. A resposta de seis metas das botas passou de 1,52 para 3,23 MB sem compressão. A cobertura da busca continua explicitamente parcial nesse cenário.
