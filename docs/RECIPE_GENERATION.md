# Da estratégia ao tutorial

O gerador em [packages/recipe-generator](../packages/recipe-generator/index.ts) traduz o resultado da busca sem reconstruir probabilidades no navegador. A receita nasce do pedido, do grafo da mesma revisão e da política selecionada. Uma lista de instruções por ação pertence à regra do jogo. A ordem, os materiais para a rota inteira e as decisões após cada resultado dependem do cálculo.

## Dados e execução

1. O [motor](DOMAIN_MODEL.md) registra a entrada, as saídas com probabilidade e a quantidade de estoque depois de cada ação. O mapa de detalhes usa o par de identificadores de estado e ação. Preserva nome, instruções, pré-requisitos, fontes, recursos e avisos.
2. O [otimizador](OPTIMIZATION.md) fornece a política, os limiares de saldo, o custo, as visitas esperadas, a curva de chance e os limites numéricos. No modo de custo, o saldo de referência mede a chance dessa política. No modo de chance, o saldo efetivo restringe a execução.
3. `recipeFrom` percorre as decisões alcançáveis a partir do início. A chave de uma etapa é o par estado e ação, de modo que ciclos não gerem tutoriais infinitos. Uma segunda passagem recolhe ações visitadas em saldos menores que podem faltar na primeira travessia. As referências numéricas exibidas correspondem à primeira visita.
4. Cada ramo tem probabilidade, nome do resultado, eventual débito condicional, estado sucessor e indicação de conclusão. `advance` confere a escolha da política para o saldo informado, debita os gastos e consulta novamente a política. Uma etapa só pode ser seguida se ainda corresponder à decisão legal para esse saldo.
5. O assistente exibe **continuar**, **recuperar**, **recomeçar**, **concluir** ou **parar**. A classificação de recuperação serve à navegação. A próxima ação vem do estado e do saldo. Uma perda pode levar à compra de outra peça. O estoque daquela tentativa já foi consumido.
6. Se o custo efetivo mudar no modo de chance, a interface pede outro cálculo com o saldo observado. Para resultados que não aparecem na lista, use **Outro resultado ou item diferente**, revise o estoque, cole a peça ou reinicie sem ela. O histórico registra evento, custo, observação e horário. A correção de um gasto anterior exige informar o saldo restante atualizado.

## Pausa por observação

O [gerador guiado](../packages/recipe-generator/index.ts) inclui as compras e o uso do material até um estado parcial. O resultado único representa a aplicação da moeda. A última etapa tem `complete: false` e `decision: stop`. Para o Well, a origem da linha revelada só é aplicada após [confirmação do servidor](API.md#observações-metas-e-saldo). O assistente persiste a oferta antes dessa confirmação. Quando falta peso em uma adição natural elegível, o jogador precisa reimportar o afixo. A pausa não cria uma probabilidade de sucesso da peça.

A cotação em **Cotar base** e a confirmação da posse são decisões distintas. A interface mostra o custo de uma execução até a primeira bifurcação, ou até a pausa. Uma base sem preço nem estoque deixa o total em aberto. O campo de gasto efetivo debita o valor confirmado uma vez. O log registra também o estado da peça e o replanejamento usa os materiais restantes.

## Tentativa, perda e saldo

- `firstAttempt` mede a chance até o primeiro sucesso, abandono, destruição ou parada na peça inicial efetivamente usada. Inclui ramos de recuperação na mesma peça. Em uma prévia, usa a política estrutural da prévia.
- `restartChance` mede a chance de iniciar outra peça após a primeira. `destructionChance` mede a chance de perder a primeira peça por destruição explícita. Reservar uma peça preserva o item sem atribuir preço de revenda.
- `expectedAttempts` usa as visitas esperadas às compras mais o primeiro item se utilizado. A soma é limitada pelo saldo no objetivo de chance. Em cenários que não permitem reconhecer a fronteira da tentativa, a informação pode ser omitida.
- A seção de rolagem mostra os pesos, limites e as demais opções na mesma peça. O iLvl comparado é o da compra se a política reservar o item importado. Na recuperação, diferentes ramos podem consumir o mesmo recurso em etapas mutuamente exclusivas. A média de consumo usa o fluxo de cada ramo.
- A [API](API.md) exige o saldo corrente ao avançar no modo de chance. Em um reinício, os recursos já utilizados saíram do estoque. Uma falha em um Regal pode exigir um novo cálculo conforme o afixo observado.

## Comparação e compras

| Campo | Interpretação |
|---|---|
| `quantity` em uma etapa | Unidades consumidas em uma execução da ação |
| `owned` | Parte coberta pelo estoque na visita ao respectivo estado |
| `initial` | Unidades adicionais no trecho obrigatório até a primeira bifurcação, inclusive |
| `expected` | Soma das unidades multiplicadas pelo número médio de visitas a cada ação |
| `extra` | Demanda adicional média além da compra inicial, depois de descontar o estoque |
| `additional` | Desembolso médio pelo recurso. Pode ser desconhecido |
| `knownMinimum` | Soma somente dos preços conhecidos da compra inicial. Permite detectar orçamento insuficiente mesmo na prévia |
| `economicCost` | Gasto esperado mais o valor dos recursos consumidos do estoque. Fica desconhecido se faltar preço, inclusive para ouro |
| `conditionalCost` | Débitos cobrados apenas em determinados resultados, ponderados por visitas e probabilidade |

O consumo médio pode ser fracionário. A lista de conferência distingue a compra inicial do uso condicional. Marcar uma compra não consome estoque nem duplica um débito. A confirmação da etapa reduz o inventário da sessão. O inventário global continua servindo de ponto de partida para outras simulações.

Na falta de uma política precificada, o serviço tenta descrever caminhos pelo número esperado de operações, com métricas monetárias e chance no orçamento ausentes. O tutorial com teto de gastos fica bloqueado até a cotação. Em custo médio, uma prévia pede o débito real de cada passo pendente. Falta de caminho gera análise de viabilidade e um registro de restrições. O alvo já alcançado dispensa etapas.

O serviço prefere, entre políticas encontradas de mesma probabilidade, custo e orçamento efetivo, a que garante mais condições desejáveis em **todos** os seus finais de sucesso. A busca de alternativas por exclusão não esgota todas as políticas empatadas.

## Observações e escolhas

- **Well of Souls** aceita três ofertas observadas, com tier e valor, e confirmação explícita da tarifa complementar em ex, inclusive zero. Cada escolha admitida vira uma ação. O preço anterior à observação fica fora do custo adicional. Uma oferta ainda não vista não pode ser usada para projetar um afixo concreto.
- **Scroll of Wisdom** encerra a projeção no pedido de nova leitura. O item identificado terá suas propriedades conferidas pelo jogador.
- **Reshape Gems** exige gema elegível, prévia da tarifa do NPC e estoque de ouro. A saída registra a gema bruta. **Orb of Extraction** exige conferência dos componentes não vinculados e destrói a peça. As duas operações encerram a projeção da peça de origem.
- **Dupla corrupção** usa uma estimativa comunitária para a sobrevivência. A instrução alerta sobre destruição e pede confirmação do resultado. Nenhum efeito interno aleatório da corrupção é garantido.

## Reproduzir

Execute `pnpm exec vitest run tests/mathematical/projection.test.ts tests/crafting tests/integration tests/regression`, `pnpm data:research` e `pnpm test:e2e`. Os [casos de QA](VALIDATION.md) verificam alterações de preço, compra, recuperação, gasto e retomada. A [auditoria matemática](agents/MATH_AUDIT.md) compara o consumo do tutorial com uma enumeração independente.
