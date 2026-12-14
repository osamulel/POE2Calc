# Auditoria independente dos cálculos

**Data da revisão** 14/12/2026 · **Responsável** Agente 06 · **Tarefa** REV-001

Foram auditados o cálculo de distribuições, os dois objetivos do solver, os gastos da simulação e a tradução de uma política em compras e passos. Os testes são sintéticos, ficam em `tests/mathematical` e não alimentam o catálogo. A conclusão diz respeito aos grafos e às hipóteses abaixo. A validação dos pesos do patch é uma tarefa distinta.

## Reprodução

Na raiz com Node 24 e as dependências do lockfile instaladas, execute

```bash
pnpm exec vitest run tests/mathematical
pnpm exec vitest run tests/mathematical tests/optimization tests/probability
pnpm exec eslint tests/mathematical
pnpm exec tsc --strict --noEmit --target ES2023 --module NodeNext --moduleResolution NodeNext --skipLibCheck --types node tests/mathematical/*.ts
```

Na revisão, os nove casos independentes e o conjunto de 35 testes em cinco arquivos passaram. TypeScript e ESLint passaram no diretório auditado. O conjunto pode aumentar em revisões futuras.

## Referências independentes

- **Sorteios.** Seis bilhetes para três categorias com multiplicidades 2, 3 e 1. O teste conta pares ordenados, com e sem a retirada da categoria sorteada, e condiciona a distribuição a um grupo. A probabilidade de obter B na segunda retirada sem reposição foi 0,35. A probabilidade de A dado que não saiu B foi 2/3.
- **Custo.** O gerador em [reference.ts](../../tests/mathematical/reference.ts) usa semente 623, dois estados transitórios, duas ações por estado, custos inteiros e taxas por desfecho. Cada ação tem chance de absorção de pelo menos 1/4. Nos 80 grafos, o auditor enumerou as quatro políticas estacionárias, totalizando 320, e calculou médias, fluxos e segundos momentos por determinantes 2 × 2. Para cada política, com custo imediato aleatório D e próximo estado T, o segundo momento satisfaz `M(s) = E[D² + 2 D V(T) + M(T)]`. O valor ótimo, as visitas da política escolhida e o desvio padrão coincidiram com os cálculos do motor.
- **Orçamento.** Para cada grafo e saldo inteiro de 0 a 8, a enumeração contou as trajetórias vencedoras em uma árvore de quatro resultados equiprováveis por unidade de saldo. Arestas com custo maior que 1 ocupam os níveis restantes com escolhas indiferentes. Cada ação precisa caber no saldo em todos os ramos com probabilidade positiva. Os 720 casos concordaram quanto à existência da política viável ou à melhor chance. O auditor leu os pontos de troca das políticas e percorreu cada ramo sem chamar as funções de escolha ou débito do solver. Verificou massa final, probabilidade, média, desvio, quatro percentis de gasto até a parada, consumo e saldo.
- **Recuperação.** Um ciclo gratuito com 1/2 de chance de repetir, 1/8 de perder e 3/8 de revelar uma compra por 3 ex resulta em 75% de sucesso com 3 ex, média de duas observações e gasto de 2,25 ex. O risco de falha definitiva exclui essa única política no modo custo. Outro caso verifica débitos em centésimos nas vizinhanças de 0,06 ex.
- **Receitas.** [projection.test.ts](../../tests/mathematical/projection.test.ts) executa todos os ramos de 80 receitas com saldo de 8 ex, recompõe o gasto e verifica o consumo ponderado de cada insumo. [audit.test.ts](../../tests/mathematical/audit.test.ts) contém as verificações dos outros itens.

## Controle de Monte Carlo

Em cada ciclo há uma vitória por 2 ex com probabilidade 1/2, uma recuperação por 3 ex com probabilidade 1/4 ou uma reposição por 5 ex com probabilidade 1/4. Recuperar ou repor reinicia o ciclo. Com 8 ex de referência cabem vitória imediata, uma recuperação seguida de vitória, uma reposição seguida de vitória ou duas recuperações seguidas de vitória. O gasto médio até a vitória é 6 ex e o segundo momento é 69 ex².

| Métrica | Solução analítica | Simulação com semente 314159 |
|---|---:|---:|
| Acerto até 8 ex | 78,125% | 77,852% |
| Gasto médio até a vitória | 6 ex | 6,02202 ex |
| Desvio padrão do gasto | √33 ex | 5,75033 ex |
| Média de tentativas | 2 | 2,00486 |
| Pelo menos uma reposição | 1/3 | 0,33462 |

Foram 50.000 execuções com teto de 4.096 transições e zero censuras. O intervalo reportado de 95% para o acerto, de 77,345% a 78,354%, contém o valor de referência. Esta realização isolada não verifica a cobertura estatística em todas as distribuições. O P50 empírico foi 5 ex e o teórico foi 2 ex. A massa acumulada em 2 ex vale exatamente 50%, de modo que uma pequena oscilação na frequência até esse ponto desloca a mediana para o degrau seguinte. Pelo mesmo motivo o P75 observado foi 8 ex e o teórico, 7 ex.

## Falhas reproduzidas e corrigidas pelos responsáveis

| Cenário | Efeito inicial | Resultado verificado após a correção |
|---|---|---|
| A custa 6 ex com 60%, B custa 4 ex com 45%, saldo de 14 ex | A receita perdia A na segunda revisita, encerrava em B e mostrava 6,2 ex | Na sequência de falhas B → B → A, o consumo médio é 1,55 B e 0,3025 A. A chance é 87,9% e o gasto médio é 8,015 ex |
| Material de 2 ex e cobrança adicional de 2 ex em metade dos desfechos | O valor econômico omitia a cobrança | Valor econômico de 3 ex, incluindo 1 ex esperado de cobrança condicional. Com estoque, o gasto adicional cai para 1 ex |
| Débitos certos de 0,1234567891 e 9.999,8765432109 ex | Um acréscimo de 0,0000000001 ex sobre 10.000 ex mudava a escala e eliminava a rota | Ambos os saldos mantêm chance 1. Regressão no arquivo [solver.test.ts](../../tests/optimization/solver.test.ts) |

## Limites de interpretação

O orçamento efetivo, os avisos de arredondamento e a cobertura do grafo devem acompanhar a indicação de qualidade. A segunda e a terceira estratégias encontradas por exclusões sucessivas não têm garantia de classificação global. Os percentis no modo chance incluem o gasto de execuções que param sem sucesso. O modo custo permite superar o saldo de referência. Os casos gerados aqui não atestam convergência em todos os grafos maiores, adequação dos limites de trabalho para cada classe, calibração de dados de mercado nem seleções aleatórias cuja distribuição no jogo ainda seja desconhecida. A ampliação dessas verificações deve acompanhar a ativação de novas famílias no motor.
