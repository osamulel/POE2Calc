# Simulação de políticas

`packages/simulation-engine/index.ts` avalia uma política já construída sobre um grafo de ações observáveis. Pode validar o planejador por amostragem ou avaliar uma política proposta quando enumerar todas as trajetórias for inviável. A simulação não preenche dados de jogo ausentes. Ela é separada da operação de simular um único clique de crafting na API.

```ts
import { solve, type Graph } from '../packages/optimization-engine/index.js'
import { simulateParallel } from '../packages/simulation-engine/index.js'

async function conferir(graph: Graph, budget: number) {
  const { strategies, warnings } = solve(graph, { objective: 'chance', budget })
  if (!strategies.length) return { warnings }
  return simulateParallel(graph, strategies[0]!, {
    seed: 139,
    trials: 20000,
    minTrials: 2048,
    maxSteps: 4096,
    precision: 0.02,
    workers: 2,
  })
}
```

`simulate` executa em um processo. `simulateParallel` distribui lotes entre 1 e 8 Worker Threads, com 2 por padrão. Os parâmetros obrigatórios são `seed`, um inteiro seguro, e `trials`, de 1 a 1 milhão. O índice global de cada ensaio é somado à semente e misturado com a função final de MurmurHash3 antes de inicializar Mulberry32. A aritmética do gerador usa 32 bits. Sementes equivalentes módulo 2³² geram a mesma sequência. Cada sorteio combina duas saídas para obter 53 bits de resolução. O código usa números pseudoaleatórios para reprodutibilidade, sem finalidade criptográfica.

Em cada visita, `choose` usa a observação e o saldo atual. Uma amostra seleciona o desfecho conforme a distribuição do grafo. O gasto soma a tarifa comum e o custo condicional. `remainingAfter` replica a regra de saldo do otimizador. Resultados voltam em ordem de índice, preservando o mesmo resultado com um ou mais workers. Os testes em `tests/probability/simulation.test.ts` verificam essa equivalência.

## Horizonte e observação

- `successByBudget` mede sucesso com gasto total até o saldo efetivo inicial. `goalReached` conta metas atingidas mesmo depois dessa referência no modo de custo. Em chance a execução para sem comando quando o saldo não admite continuação útil.
- `cost` e `steps` incluem média, desvio amostral e percentis de gasto e número de ações. `attemptActions` permite contar tentativas por IDs explícitos. `lossStates` e `restartActions` identificam perda de base ou reinício em qualquer etapa. Sem essas marcações os campos relacionados ficam nulos.
- `maxSteps` limita cada trajetória a 4.096 ações por padrão, configurável até 10 mil. O limite total é de 25 milhões de transições. Uma trajetória censurada torna as médias e estimativas pontuais nulas no relatório. O intervalo de probabilidade abrange as duas classificações extremas das observações incompletas.
- `rareOrUnresolved` sinaliza menos de 30 sucessos ou menos de 30 insucessos observados. Esse indicador operacional pede atenção às caudas. Zero acertos observados não demonstra probabilidade zero. Ao atingir o máximo de ensaios, examine `converged` e o intervalo antes de inferir precisão.

## Intervalo e parada adaptativa

Sem `precision` executamos o total solicitado. Com precisão alvo, avaliamos lotes fixos de 2.048 ensaios, com último lote possivelmente menor. A parada antecipada exige o mínimo de ensaios, ausência de censura e meia largura do intervalo menor ou igual à precisão. O centro empírico pode ser assimétrico em relação às extremidades do intervalo.

O intervalo é obtido por inversão do limite binomial de Chernoff em cada cauda. Para \(n\) trajetórias independentes, proporção observada \(x\) e \(K\) pontos de verificação previstos, buscamos os extremos em \(p\) tais que

\[
n\left[x\log(x/p)+(1-x)\log((1-x)/(1-p))\right]\le\log(2K/0{,}05).
\]

São 55 passos de bisseção por extremo. A alocação de erro entre as duas caudas e os \(K\) pontos usa a desigualdade da união. Sob a hipótese de ensaios independentes, a cobertura simultânea é de ao menos 95%, mesmo ao parar nos lotes previstos. Com número fixo de ensaios, \(K=1\). O intervalo estima variabilidade das amostras para uma política fixa. Falhas do catálogo, incerteza de preço, erro do modelo e viés de escolha entre políticas não estão incluídos. Médias de custos e quantis empíricos não recebem garantia de cobertura.

Referência de fundamento estatístico em [Chernoff, A Measure of Asymptotic Efficiency for Tests of a Hypothesis Based on the Sum of Observations](https://doi.org/10.1214/aoms/1177729330). O teste de convergência não substitui a auditoria independente.

## Conferência independente de sorteios

Execute `AUDIT_ROLLS=1 pnpm exec vitest run tests/mathematical/rolls.test.ts` para reproduzir a [auditoria de cetro e botas](research/ROLL_AUDIT.md). São 100 mil simulações com semente por cenário, além de enumeração da distribuição e comparação dos dois objetivos. A amostragem usa os pesos comunitários. Ela mede o erro da implementação no modelo escolhido. Não constitui coleta de eventos do jogo.
