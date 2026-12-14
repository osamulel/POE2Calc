# Jornada do jogador

A primeira decisão do jogador é o que quer obter. O Exile Forge deixa o método de craft para o cálculo. O jogador pode começar com uma base, colar um item ou comparar ofertas. A lista de compras e o assistente usam as ações da mesma estratégia.

## Quem usa e o que precisa conferir

| Situação                       | Decisão do jogador                                          | Ajuda no produto                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Primeiro craft                 | Qual é o menor conjunto de condições que torna o item útil? | Um exemplo editável, valores mínimos e indicação de quais condições são obrigatórias. A prévia separa a meta do item importado.     |
| Já tem materiais               | Quanto mais precisará gastar?                               | Inventário por recurso, ofertas de bases existentes e orçamento em Exalted Orbs. A etiqueta de estoque na compra mostra o desconto. |
| Conhece pools e tiers          | Quais premissas podem mudar a comparação?                   | Grupos, origem e nível dos tiers, fontes das etapas e relatório de exclusões em **Dados e limites da busca**.                       |
| Alterna entre jogo e navegador | Posso prosseguir após este resultado?                       | Etapa ativa, instrução, item observado, custo realizado e próximo passo. O histórico local permite retomar a sessão.                |

São hipóteses de uso para orientar a revisão. Não foram realizadas entrevistas com jogadores.

## Referências consultadas em 14/12/2026

A análise considera a organização da informação exposta nas páginas públicas e na documentação. Os riscos de leitura abaixo são avaliações de projeto. As referências de UX não validam as regras do jogo.

| Fonte                                                                                                                                                                   | Observação e risco de uso                                                                                                                                                                                               | Decisão para o planejador                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [Craft of Exile, PoE 2](https://www.craftofexile.com/?game=poe2)                                                                                                        | As áreas Calculator, Simulator e Emulator separam intenções. Importação, iLvl e opções avançadas convivem na calculadora. Para quem busca um item, a escolha prematura de método aumenta o esforço inicial.             | Agrupar a criação em base, metas e objetivo de otimização. Calcular o iLvl e apresentar a estratégia a partir do alvo.                 |
| [PoE2DB, botas de força](https://poe2db.tw/us/Boots_str#ModifiersCalc)                                                                                                  | Filtros de tags, prefixos, sufixos e níveis ajudam a pesquisar um conjunto grande. O aviso sobre pesos ausentes é importante para interpretar as tabelas. Uma lista inteira de tiers ocupa muito espaço durante o jogo. | Busca textual e por categoria no seletor. Mostrar níveis, grupo e tags sob demanda. Expor a falta de pesos antes da decisão de gastar. |
| [Path of Building 2, recursos da versão 0.26.0](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/blob/v0.26.0/README.md#features)                         | Resumo lateral e detalhamento do cálculo oferecem duas profundidades. A documentação descreve códigos de cor de suporte. A cor isolada dificulta reconhecer uma limitação.                                              | Manter a prévia próxima da edição e descrever restrições e estados também em texto.                                                    |
| [poe.ninja, Economy](https://poe.ninja/poe2/economy) e [Builds](https://poe.ninja/poe2/builds)                                                                          | A navegação pública separa economia, builds e árvore. Uma consulta de preços fora do fluxo pode perder o contexto do item.                                                                                              | Mercado em diálogo. Exibir fonte, hora em Brasília e unidade ao lado dos ajustes.                                                      |
| [Maxroll, planejador de PoE 2](https://maxroll.gg/poe2/planner)                                                                                                         | A área de ferramentas distingue o planejador, builds da comunidade e estratégias de farm. Misturar esses destinos competiria com o cálculo atual.                                                                       | Navegação principal curta, com catálogo para consulta e histórico para retomada.                                                       |
| [Trade oficial](https://www.pathofexile.com/trade2/search/poe2/Conquerors%20of%20Wraeclast) e [referência da GGG](https://www.pathofexile.com/developer/docs/reference) | O acesso HTTP ao Trade pediu JavaScript e cookies. A referência pública não documenta o envio de uma consulta de ofertas. Não houve inspeção autenticada ou validação de filtros preenchidos automaticamente.           | Fornecer filtros legíveis ao lado do link da liga, avisar que a aplicação é manual e pedir um preço confirmado pelo jogador.           |

## Estrutura e wireframes

As telas são estados da rota principal. A versão do jogo e a liga vêm da API. A área de mercado opera sobre a seleção atual. O catálogo pode preencher o formulário e o histórico pode recuperar uma sessão salva localmente.

```text
Criação
  Planejador      Catálogo      Histórico             Liga    Mercado
  Planejador de craft                                  Importar item
  ┌──────────────────────────────────────┐  ┌──────────────────────┐
  │ 1 Item base             Ofertas      │  │ Prévia do item       │
  │   Categoria          Base            │  │ Arte da categoria    │
  │ 2 Propriedades          Agrupar      │  │ Nome e requisitos    │
  │   Propriedade  Valor  Prioridade  ×  │  │ Metas e restrições   │
  │   + Adicionar propriedade            │  └──────────────────────┘
  │ 3 Objetivo de otimização             │   Calcular estratégia
  │   Custo ou chance       Orçamento    │   Salvar     Inventário
  └──────────────────────────────────────┘

Processamento
  Operação atual     Progresso informado pelo serviço      Cancelar
                              ↓
Resultado
  Comparação de rotas           Alvo e nível
  Custo, chance e distribuição  Compras e tutorial
  Etapas e resultados           Limitações e fonte
  Critérios e exclusões
        ↓                             ↓
Compras                         Assistente
  □ Recurso e etapa               Etapa, requisitos e insumos
    Estoque e consumo médio       Resultado observado e gasto
  Total adicional                 Item atual e saldo
  Filtros do Trade                Replanejar ou seguir
                                      ↓
Histórico
  Busca     Configuração ou sessão     Data    Gasto    Abrir
```

No celular, o jogador percorre uma coluna. Na criação, a ordem do formulário é a mesma do desktop. O objetivo e o orçamento vêm antes do resumo para que a conferência seja a última decisão antes de calcular. A etapa ativa do assistente aparece antes do saldo e do item atual.

```text
Criação em tela estreita          Etapa ativa
Marca             Mercado         Voltar à estratégia
Planejador Catálogo Histórico     Assistente     Ver gastos
Importar item                     Número  Ação       Preço
Categoria ▾                       Conferir os requisitos
Base ▾                            Separar o material
Propriedade             ×         Seguir as instruções
Valor ✎       Prioridade ▾        Gasto efetivo       ex
Adicionar propriedade             Escolher o resultado
Objetivo e orçamento              Relatar divergência
Prévia do item                    Estado atual e saldo
Calcular estratégia               Replanejar
```

## Fluxos e linguagem

1. **Criação.** Escolher a categoria e a base ou usar **Comparar bases**. Ao mudar de categoria, conferir as propriedades novamente. Em **Adicionar propriedade**, buscar por nome, grupo ou tag. Filtrar por propriedades, prefixos ou sufixos e definir a prioridade. Para aceitar duas entre três condições obrigatórias, usar **Agrupar**, atribuir o mesmo grupo às três e selecionar mínimo 2. Mínimo e máximo iguais pedem valor exato. T1 é o melhor tier. O nível de requisito exibido na prévia difere do Item Level usado na geração de afixos.
2. **Importação.** Colar o texto copiado do jogo, verificar base e variante, iLvl, raridade e propriedades reconhecidas. Revisar as linhas ambíguas antes de usar o item. Nomes oficiais em inglês favorecem a busca no cliente e no Trade.
3. **Processamento.** Conferir cotações e inventário, enviar a solicitação, acompanhar o cálculo e permitir cancelamento. O serviço fornece o progresso e o resultado final. A comparação parcial de estratégias durante o cálculo permanece pendente.
4. **Resultado.** Em menor custo médio, o saldo serve de referência para calcular a chance da política de custo. Em maior chance, o saldo restringe as ações e o gasto médio inclui execuções sem sucesso. A curva em degraus preserva os limiares de custo. Uma prévia sem preços permite preencher a lacuna e recalcular. Confira as alternativas omitidas antes de interpretar a classificação.
5. **Compras e execução.** Marcar uma caixa ajuda a conferir a compra. O débito financeiro ocorre ao registrar a etapa. Conferir item, recurso e instrução, escolher o resultado observado e registrar o gasto. Uma divergência exige atualizar o item e o saldo antes de prosseguir. Um alvo já atingido encerra a rota com gasto adicional zero.
6. **Retomada.** Salvar a configuração ou o plano e continuar a execução no mesmo navegador. A retomada depende do IndexedDB disponível e do armazenamento preservado nesse dispositivo. Conferir a revisão do jogo e a idade das cotações ao abrir uma sessão antiga.

## Critérios de revisão

Em cada largura, verificar se o usuário consegue identificar a meta, o horizonte da probabilidade, o estado do preço e a decisão seguinte. Conferir o foco de teclado, o fechamento dos diálogos e o retorno ao contexto anterior. Testar texto de modifier extenso, preço ausente, estoque integral, saldo insuficiente e interrupção. Registrar separadamente falhas de interface, lacunas do motor e indisponibilidade das fontes. Ver também [sistema visual](DESIGN_SYSTEM.md), [mercado](MARKET.md) e [matriz de cobertura](ITEMS_MATRIX.md).

## Revisão da implementação em 14/12/2026

A revisão usou capturas de tela e interações pelo Playwright em Chromium, com a aplicação local e a API em execução. O motor gerou as receitas. Para testar o preenchimento de preços ausentes, cada contexto isolado recebeu uma cotação manual de teste de **2 ex** por recurso pendente. Esse valor é fictício. Os demais preços vieram do snapshot disponível. As capturas foram inspecionadas durante a revisão e descartadas.

| Cenário                            | Observação reproduzível                                                                                                                                                                                                                                                                                                                                               |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Criação e diálogos                 | Em 320, 360, 390, 430, 601, 768, 820, 912, 1.024, 1.280, 1.366, 1.440 e 1.920 px de largura, a página de criação, **Mercado** e **Adicionar propriedade** não exigiram rolagem horizontal do documento.                                                                                                                                                               |
| Notebook                           | Com três metas, a ação de cálculo passou a caber na primeira tela em 1.280 × 720 e 1.366 × 768 após a compactação vertical. A captura em 1.440 × 900 mostrou prévia e formulário lado a lado. Em **Categoria**, Enter abriu o diálogo e Escape devolveu o foco ao botão.                                                                                              |
| Receita em 1.280 × 720 e 390 × 844 | Ornate Greaves com velocidade de movimento ≥ 30%, vida ≥ 30 e pelo menos um encaixe. No modo de menor custo, a prévia pediu o preço da base mágica. Após recalcular, foi possível conferir o gráfico e a lista, marcar um material e completar três etapas com a base, Lesser Essence of the Body e Artificer's Orb. O histórico mostrou a conclusão após recarregar. |
| Estoque e retomada em 320 × 640    | Com uma unidade de cada insumo, o gasto adicional caiu para zero e o valor econômico permaneceu positivo. Após a primeira etapa, recarregar, abrir a sessão **Em andamento** e usar **Replanejar** com o item atual preservou o gasto e gerou duas etapas restantes. Ao final, **Ver gastos** mostrou as três ações e o replanejamento.                               |
| Saldo de 1 ex em 1.366 × 768       | Em **Maior chance de acerto**, duas rodadas de cotação manual levaram a **Nenhuma estratégia calculada**, com opção de mudar o alvo ou consultar os preços. Há uma oportunidade de sinalizar cedo que a aquisição inicial já ultrapassa esse saldo.                                                                                                                   |

Em 320 × 640, o editor bloqueou o salvamento com mínimo de 30 e máximo de 20. Ao igualar os limites em 30 e escolher T1 exato, o resumo do intervalo e do tier apareceu na prévia sem encobrir o seletor de prioridade. Essa verificação cobre a representação do objetivo. A viabilidade da combinação depende do cálculo. Em 390 × 844, após os ajustes da interface, o preço apareceu inteiro na comparação e a transição de etapa voltou a mostrar o título e as primeiras instruções.

A revisão verificou o fluxo no navegador e a leitura da receita. Não houve compra real, execução no cliente do jogo ou medição empírica de probabilidades. Ainda são necessários testes com leitores de tela, dispositivos móveis físicos e jogadores. Em uma tela estreita, compras e início do tutorial podem ficar várias telas abaixo da comparação. Avaliar com jogadores um atalho para essas ações junto ao resumo de custos.

## Revisão do cetro, de botas e de únicos

Em **Rolagens naturais** a pessoa escolhe se aceita estimativas, fixa o nível de compra e pode informar pesos por tier de uma base específica. O formulário diferencia propriedades simples de híbridas. A comparação apresenta chance na primeira peça ou com o orçamento indicado. A tela de resultado conserva o detalhe da primeira tentativa depois da precificação.

As ações de compras e tutorial antecedem as instruções longas no celular. O filtro de resultados informa quantas opções correspondem à busca e mostra a continuação de cada uma. A [revisão de UX](agents/UX_REVIEW.md) verificou foco, rolagem, reinício e recuperação. A importação e as ofertas permitem selecionar o nome de um único observado, com filtros do Trade para conferir a identidade e a passiva.
