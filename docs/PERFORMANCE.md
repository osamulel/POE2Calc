# Desempenho dos motores

Rode `pnpm benchmark` na raiz. O comando executa `scripts/benchmarks/optimizer.ts` e emite uma linha JSON de ambiente e uma por tarefa. Os dados são sintéticos e definidos no próprio script. Não representam probabilidades ou preços do jogo.

## Medição de 14/12/2026 às 12h22 de São Paulo

Linux x64, Node.js 24.22.3, CPU AMD EPYC 9V74, quatro unidades lógicas disponíveis e limite do ambiente de 16 GiB. Uma execução de aquecimento por tarefa, seguida das repetições indicadas. O cronômetro `performance.now()` mede a chamada na mesma instância do Node. Quantis por posto superior, sem exclusão de outliers. As execuções compartilham recursos da máquina com outras tarefas. P95 em três ou oito observações coincide com o máximo e serve como registro exploratório.

| Caso | Repetições | Contagem | P50 em ms | P95 em ms |
|---|---:|---:|---:|---:|
| Normalização de 50 mil pesos | 20 | 50.000 | 2,565 | 3,708 |
| A/B por custo | 30 | 106 | 0,121 | 0,391 |
| Determinístico de 500 estados por custo | 12 | 500 | 1,240 | 5,741 |
| Cadeia de 120 estados por custo | 8 | 19.440 | 5,303 | 8,412 |
| Cadeia de 500 estados por custo | 3 | 323.500 | 115,237 | 152,476 |
| A/B por chance | 30 | 200 | 0,323 | 1,462 |
| Determinístico de 500 estados por chance | 12 | 500 | 4,618 | 27,061 |
| Cadeia de 120 estados por chance | 8 | 19.320 | 15,004 | 51,688 |
| Cadeia de 500 estados por chance | 3 | 300.500 | 215,410 | 349,108 |
| Monte Carlo com 50 mil ensaios | 8 | 50.000 | 20,776 | 34,608 |

A contagem mede entradas para pesos, ensaios para simulação e avaliações de estados para planejamento. Cada chamada de planejamento solicita uma única política, sem cache de resultados entre chamadas. O script confere que ela possui probabilidade positiva e `optimal` no modelo. Resultados de referência podem diferir com agendamento, compilação JIT e limites da máquina.

## Conjuntos

- **A/B** reproduz a seção 21.3 dos requisitos com saldo de 200 ex. Na simulação o saldo é 12 ex, semente 13, sem parada antecipada e em um único processo.
- **Cadeia estocástica** inclui um estado final. Nos demais, a primeira ação custa 1, avança com chance 0,8 e repete o estado com chance 0,2. As outras duas custam 3 e 5 e avançam com certeza. Saldos de 160 e 600 para 120 e 500 estados.
- **Cadeia determinística** usa os 500 estados sem a ação aleatória e saldo de 1.500 ex.

## Limites da comparação

Esses ensaios caracterizam o cálculo sobre grafos em memória. Não medem a busca de modificadores, a compilação do grafo de itens, o tempo de fila, a serialização completa de receitas, a latência de cache e de rede ou a experiência do navegador. Nenhum deles certifica isoladamente as metas de resposta do produto. Custos irregulares e muitos ciclos gratuitos podem exigir muito mais trabalho. Aumentar a precisão e o número de alternativas também pode ampliar o tempo. Os limites ficam registrados em `OPTIMIZATION.md`.

Não há evidência nesses ensaios para migrar os motores para Rust ou WebAssembly. Antes de uma migração, meça o tempo de cada etapa em grafos representativos da liga, o custo da transferência entre processos, o uso de memória e os percentis sob concorrência. Para perfil local do benchmark use `node --cpu-prof --import tsx scripts/benchmarks/optimizer.ts` em um diretório de trabalho descartável ou configure `--cpu-prof-dir`. Perfis brutos não são parte do catálogo.
