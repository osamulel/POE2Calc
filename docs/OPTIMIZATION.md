# Descoberta e comparação de estratégias

`packages/optimization-engine/index.ts` recebe um grafo observável e finito. O módulo `crafting-engine` escolhe os estados, monta os conjuntos de ações legais e documenta exclusões. O módulo de otimização não consulta o banco, não interpreta nomes de itens e não injeta sequências de ações. Um nó pode representar uma loja, um item parcialmente criado, um conjunto de opções reveladas ou um estado sem continuação. Uma falha que permita recompra precisa de uma aresta legal de retorno. Recursos já usados e novas informações devem permanecer na identidade do estado se influenciarem alguma decisão.

## Contrato

`solve(graph, { objective, budget, maxStrategies?, maxPoints? })` aceita `objective` igual a `cost` ou `chance`, custos em ex e probabilidades em [0,1]. Cada ação possui identificador único dentro de seu nó, custo comum e resultados com destino, probabilidade e custo adicional opcional. Não envie custos ausentes como zero. Um grafo estrutural de prévia sem preços deve usar uma métrica explícita, isolada de qualquer comparação de mercado.

A função retorna `strategies`, `warnings` e `statesEvaluated`. A contagem registra avaliações, incluindo visitas repetidas em saldos e políticas diferentes. O número de estados distintos é o tamanho do grafo. O primeiro plano otimiza o grafo recebido. Os demais buscam diversidade removendo sucessivamente a ação usada no primeiro estado visitado que permite uma alternativa. Cada remoção vale para todas as visitas ao mesmo estado. Essa enumeração não cobre todas as alternativas possíveis nem promete os k melhores planos globais. Se a compra inicial for obrigatória, pode haver receitas distintas com o mesmo primeiro passo.

`optimal` refere-se somente ao objetivo no modelo numérico fornecido, dentro das tolerâncias e dos limites de exploração. Fica falso em alternativas restritas, arredondamento conservador ou limitação do saldo no modo chance. Dados incompletos, elegibilidade parcial, ausência de preços, heurísticas de geração e limites do grafo devem ser apresentados separadamente pelo chamador. O motor numérico não certifica uma recomendação para todo o jogo.

O tutorial começa em `graph.start` com `strategy.effectiveBudget`. Use `choose(strategy, stateId, saldo)` e depois `remainingAfter(strategy, saldo, action.cost, outcome.cost)`. Repita a decisão no destino. `null` sinaliza parada ou sucesso conforme o marcador de meta. Em custo a decisão é estacionária e o saldo serve apenas de referência. Em chance uma mesma linha pode requerer outra ação após o gasto. `usageByAction[estado][ação]` é a quantidade média de visitas desse par. As compras devem incluir todas as ações com fluxo positivo, mesmo as usadas apenas após várias voltas.

## Escolha de base e abrangência

O [gerador](../packages/crafting-engine/graph.ts) filtra os requisitos incompatíveis antes do limite de 24 bases. Em cada busca permite até 440 estados e 4.500 desfechos. O pedido pode reduzir o teto de estados com `maxStates`. Prioriza ofertas, estoque e preços. Se a exploração ampla ficar truncada, uma nova passagem pode considerar só ações financiadas. Para múltiplos afixos naturais sem caminho estrutural, o recorte alternativo usa uma base, adições naturais e agrupa faixas que já satisfazem a mesma meta. O aviso de busca limitada permanece no resultado. Use a faixa da aplicação observada antes de mudar os requisitos.

A [busca guiada](../packages/crafting-engine/guided.ts) recolhe pausas legais antes de `prune`. Reconstrói apenas preparações com desfecho único e certo, preserva a peça em mãos e mantém uma opção por ação terminal. Prioriza menos etapas sem cotação, menor subtotal conhecido e depois menos passos. Essa escolha descreve o caminho até a observação, sem otimizar o acerto desconhecido. A busca secundária conserva variantes observadas na primeira passagem. O grafo numérico exige distribuição completa. Qualquer limite de busca registrado retira a indicação de ótimo da receita.

A chave de estado inclui o item, a origem e os valores de cada linha, reservas de lado, cortes do material, ofertas e taxa do Well, proteções e saldo de estoque. Preços são fixados pelo pedido. Custos pertencem às arestas e o saldo em ex é uma dimensão da política de orçamento. A projeção reduzida evita agrupar linhas de estado distinto. Nesse recorte apenas uma compra mágica gerada é examinada e a auditoria informa a redução.

Quando falta uma única linha natural obrigatória sem grupo em uma compra gerada, o [comparador de níveis](../packages/crafting-engine/levels.ts) testa mudanças de tier e pisos de moeda. A busca compara o iLvl mínimo e os níveis de maior chance direta por moeda. O preço de uma compra é próprio do nível. Itens existentes, ofertas, pedidos com nível fixo e estados com outros objetivos pendentes ficam fora dessa varredura. O melhor nível de uma aplicação pode diferir do melhor nível de uma sequência de recuperação.

A prévia pode resolver o grafo mais duas vezes excluindo o primeiro tipo de rolagem de cada opção mostrada, inclusive versões adquiridas por fragmentos ou reforja. Isso diversifica os métodos quando várias bases só repetem o mesmo resultado. As alternativas sem preço têm ordenação estrutural. Para comparar economicamente as rotas é preciso preencher as cotações. Consulte os [limites numéricos](research/NUMERICAL_LIMITS.md).

## Algoritmos escolhidos

1. **Pré-processamento.** Validação de custos, massa e referências. Ordenação por identificadores e distribuição estável, indexação numérica dos estados e eliminação de resultados de massa zero. O grafo de entrada fica intacto.
2. **Caso determinístico.** Dijkstra reverso a partir de todas as metas. Com ações certas e custos não negativos, a rota mais barata também satisfaz qualquer saldo viável. Empates usam a ordem estável de fechamento. Cada pai aponta para um nó já fechado e não cria laço gratuito. Aplicamos esta especialização quando a soma inteira é segura e não houve arredondamento de preços.
3. **Caso estocástico de custo.** Um ponto fixo aninhado identifica os estados onde existe uma política própria. Dentro do conjunto candidato, marcamos primeiro as metas e depois cada estado que possui alguma ação inteiramente nesse conjunto com pelo menos um sucessor já marcado. Repetimos com o conjunto menor até estabilizar. As ações testemunhas formam uma política inicial que alcança a meta quase certamente. A iteração de políticas avalia o sistema linear e aceita apenas melhorias estritas. As diferenças usam valores relativos ao estado atual para preservar ganhos raros. A eliminação esparsa acumula termos não negativos. O sistema transposto dá o fluxo para compras, conforme `MATHEMATICS.md`.
4. **Saldo.** Programação dinâmica nos limiares de gasto. Uma fila de prioridade contém os próximos valores em que uma ação passa a caber no saldo ou uma continuação muda. Cada mudança agenda os predecessores com o custo da aresta somado ao limiar. Buscas binárias consultam os últimos valores em saldos menores. As arestas de custo zero são avaliadas juntas no mesmo saldo por iteração de políticas com a opção de parar. Em chance, a preferência primária é aumentar a probabilidade e o desempate local considera o gasto esperado. A análise do modo custo mantém a política de custo fixa ao calcular sua curva.
5. **Métricas.** O fluxo da política adaptativa é propagado em ordem decrescente de saldo. O sistema transposto resolve retornos gratuitos. A distribuição de término alimenta percentis e desvio padrão do gasto. Em custo, a curva de sucesso acumulada fornece os quantis. A desigualdade de Markov dá um horizonte de até vinte vezes o custo médio para buscar o percentil 95, sujeito aos limites de cálculo. Quantis não encontrados permanecem nulos.

## Comparação de abordagens

Com \(n\) estados, \(m\) desfechos positivos, \(B\) saldos visitados, \(k\) iterações e horizonte \(H\), avaliamos as opções a seguir. A coluna de complexidade indica ordem de referência, sem contar a geração de dados.

| Abordagem | Custo de referência | Uso, vantagem e limitação |
|---|---|---|
| MDP com caminho mínimo estocástico | O(n + m) para representar | Modelo escolhido para observações e reinícios. Requer estado suficiente para as decisões futuras |
| Dijkstra reverso | O(n² + m) nesta implementação | Exato para custos não negativos determinísticos. Compartilha continuações e metas. Não resolve escolhas aleatórias |
| Iteração de políticas | Até O(k(n³ + m)) com eliminação densa | Resolve ciclos e custo até a meta. A estrutura esparsa reduz o trabalho frequente. O número de políticas pode ser exponencial |
| Iteração de valores | O(km) | Operações simples. Em problemas sem desconto a convergência pode ser lenta ou depender da inicialização, sobretudo com laços gratuitos |
| Programação dinâmica por saldo | Aproximadamente O(B m log B) sem transições gratuitas, mais avaliação dos ciclos gratuitos quando houver | Distingue decisões por saldo. Muitos custos diferentes podem criar muitos limiares. A estrutura de histórico evita uma tabela completa por fração de ex |
| A* e branch and bound | Pior caso exponencial no horizonte de geração | Podem usar limites admissíveis para podas. A soma de custos mínimos por objetivo pode contar duas vezes uma ação comum. Sem prova de admissibilidade não usamos a poda |
| Busca em feixe | O(H × largura × ramificação), além da ordenação | Limita memória de geração. Pode remover bloqueadores e preparações importantes. Não aplicada no solver |
| Monte Carlo e MCTS | O(simulações × passos × custo da transição) | Simulação valida uma política no módulo separado. Uma árvore amostral permitiria busca progressiva, mas pode ignorar ramos raros. Não usada para certificar ótimo |
| Fronteira de Pareto e híbridos | Dependem do número de pontos não dominados, potencialmente exponencial | Comparar horizontes é útil. Os dois objetivos são resolvidos separadamente para preservar a interpretação. A especialização determinística e a programação dinâmica compõem o método híbrido atual |

A busca reversa implementada identifica caminhos certos e estados quase certamente resolvíveis. Planejamento reverso por tags e identificação de bloqueadores dependem da construção de estados e das evidências do catálogo. O solver não funde dois estados com afixos diferentes só porque têm o mesmo progresso imediato. Comparações empíricas estão em `PERFORMANCE.md` e abrangem os caminhos implementados. As alternativas da tabela sem implementação foram avaliadas analiticamente.

## Precisão, limites e falhas

- O compilador aceita até 500 estados, 5.000 resultados, 8 estratégias e custos finitos de 0 a 10¹² ex. A API ou o gerador podem impor limites menores. `maxStrategies` começa em 3 e `maxPoints` em 10 mil, podendo chegar a 20 mil.
- A escala de saldo começa com 10 casas e diminui se o maior custo ultrapassar 10¹⁴ unidades inteiras. Se necessário para um saldo grande, apenas zeros comuns a todos os preços podem ser removidos sem perda. Acima de 5×10¹⁴ unidades, limitamos o saldo efetivo e registramos o aviso. A malha de preços independe do orçamento. Débitos quebrados são arredondados para cima e o saldo para baixo, com ajuste de quatro épsilons relativos para resíduos binários. O cálculo da expectativa usa preços originais. Em chance, com arredondamento, os percentis referem-se à malha conservadora e o desvio padrão fica nulo.
- O motor tolera erro absoluto de 10⁻¹² na massa de entrada. Melhorias usam tolerância numérica de 64 épsilons relativos. Erros de probabilidade ou massa de término superiores a 10⁻⁸ interrompem o cálculo. Uma chance arredondada para 100% não garante ausência de risco em eventos muito raros.
- Há limites de 400 mil alterações de histórico, 500 mil posições pendentes para o fluxo e 25 milhões de unidades internas de trabalho. O planejador reserva parte do trabalho para calcular fluxos. Quando o horizonte excede a capacidade, a curva informa o saldo efetivo menor. Se a distribuição de uma cauda saturar numericamente, a execução pode usar o último ponto verificável e emitir aviso. A curva para exibição é amostrada em até 81 pontos, sem substituir a política.
- Sem plano, verifique os avisos. Falta de uma política própria para custo, falta de saldo para chance e busca interrompida são situações distintas. Um limite computacional não prova impossibilidade. Estratégias já resolvidas sobrevivem à interrupção das seguintes.

## Fontes

- [Dijkstra, A note on two problems in connexion with graphs](https://doi.org/10.1007/BF01386390)
- [Hart, Nilsson e Raphael, A Formal Basis for the Heuristic Determination of Minimum Cost Paths](https://doi.org/10.1109/TSSC.1968.300136)
- [Bertsekas e Tsitsiklis, An Analysis of Stochastic Shortest Path Problems](https://doi.org/10.1287/moor.16.3.580)
- [Puterman, Markov Decision Processes](https://doi.org/10.1002/9780470316887)
