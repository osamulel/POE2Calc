# Desempenho dos motores

Rode `pnpm benchmark` na raiz para obter uma linha JSON por medição. A primeira parte executa grafos sintéticos em [optimizer.ts](../scripts/benchmarks/optimizer.ts). A segunda usa o catálogo ativo e também roda isoladamente com `pnpm exec tsx scripts/benchmarks/crafting.ts`. As entradas completas estão em [crafting.ts](../scripts/benchmarks/crafting.ts). Nenhum caso precisa de servidor, banco ou cotações externas.

## Medição de 14/12/2026 às 14h00 de São Paulo

- Linux x64, Node.js 24.22.3, AMD EPYC 9V74, quatro unidades lógicas disponíveis e limite de 16 GiB. Os recursos da máquina eram compartilhados com outras tarefas. O pico de memória residente do processo inteiro foi de 791,6 MiB, incluindo as duas partes e a thread de trabalho.
- Patch 1.0.0 Hotfix 9, liga Conquerors of Wraeclast, build 1.0.0.2.8, 2.829 bases e 1.100 modificadores de `data/current/catalog.json`. O script registra o `sourceHash`. Os pesos de `data/reference/weights.json`, coletados em 14/12/2026, são estimativas. Todos os preços são fictícios em ex e o estoque inicial é vazio.
- Cada linha das tabelas tem um aquecimento e depois `n` chamadas sequenciais. `performance.now()` mede o tempo transcorrido. Os percentis usam o posto superior sem remover valores extremos. Com menos de 20 amostras, P95 coincide com o máximo. Os tempos variam com a carga e a compilação JIT.
- Os planos passam por `service('optimize')`, incluindo validação, geração de estados, otimização, receitas e serialização JSON em UTF-8. O catálogo já está em memória. O script compara o resumo de todas as repetições ao aquecimento fora do cronômetro e falha se ele variar.

## Planejamento com dados do catálogo

| Cenário             |   n | Estados | Avaliações | Receitas | Bytes de JSON | P50 em ms | P95 em ms |
| ------------------- | --: | ------: | ---------: | -------: | ------------: | --------: | --------: |
| `ice-nova`          |  20 |       4 |          2 |        1 |         4.207 |     0,703 |     1,143 |
| `sceptre-preview`   |  20 |     175 |      2.540 |        3 |        60.444 |    83,144 |   125,179 |
| `sceptre-levels`    |  20 |      13 |      1.285 |        2 |        28.182 |    11,859 |    26,740 |
| `sceptre-55`        |  20 |       6 |        657 |        1 |        16.473 |     1,706 |     6,942 |
| `sceptre-59`        |  20 |       6 |        621 |        1 |        16.384 |     1,408 |     5,616 |
| `recover-55-cost`   |  20 |      66 |     24.437 |        3 |       278.929 |    40,934 |    71,069 |
| `recover-55-chance` |  20 |      66 |     32.773 |        3 |       420.338 |    38,901 |    79,274 |
| `boots-count-6`     |  20 |       9 |         10 |        2 |        18.921 |     6,460 |     9,987 |
| `boots-targets-6`   |   5 |      74 |  1.219.552 |        3 |     1.522.896 | 1.553,395 | 1.647,854 |

Estados são os nós distintos do grafo final. Avaliações contabilizam o trabalho do otimizador, incluindo novas visitas, saldos, políticas alternativas e prévias. A construção de um grafo descartado entra no tempo total, mas seus nós ficam fora dessas contagens. Os bytes cobrem a resposta com todas as receitas.

### Cetro com +3 em habilidades de lacaios e pelo menos 40% de Espírito

O cenário [da captura](../tests/e2e/cetro.spec.ts) pede as duas linhas naturais obrigatórias, com Espírito simples, sem a linha híbrida de Mana. O orçamento é de 200 ex. A prévia por classe permite qualquer base. Sem cotações, o objetivo solicitado é custo e a ordenação considera o número médio de ações. Ela mostra três métodos. A estimativa por peça permanece disponível e as métricas de custo e chance no orçamento ficam em `null`.

Com a base Rattling Sceptre, o cenário de comparação atribui 2 ex a cada variante mágica que já tem +3, com iLvl 55 ou 59, e 1 ex a Perfect Regal Orb. Os casos fixos cotam somente a variante selecionada. Cada compra com afixos naturais tem seu próprio identificador com o sufixo `-ilvl-N`. O script confirma o iLvl da compra na lista de materiais e no plano quando o pedido fixa o nível. A comparação de Perfect Regal Orb retornou 2,7586% no iLvl 55, 2,8986% no 59 e 1,1765% nos níveis 60 e 82. A compra recomendada com essas cotações foi o iLvl 59.

Os dois casos de recuperação fixam iLvl 55, permitem continuar em ramos de falha do Regal e usam 3 ex para o cetro mágico. Perfect Regal Orb, Perfect Exalted Orb e Omen of Sinistral Exaltation custam 1 ex cada.

| Política da primeira receita | Sucesso antes de trocar a peça | Sucesso em 200 ex | Gasto médio em ex |
| ---------------------------- | -----------------------------: | ----------------: | ----------------: |
| iLvl 55, custo               |                        2,7586% |          84,2176% |          108,7500 |
| iLvl 59, custo               |                        2,8986% |          85,6485% |          103,5000 |
| Recuperação, custo           |                       12,4578% |          98,7607% |           47,7198 |
| Recuperação, chance          |                       12,4578% |          98,7607% |           47,1284 |

No objetivo de custo, o gasto médio acompanha as tentativas até o sucesso. No objetivo de chance, inclui o gasto até o sucesso ou a parada com o saldo disponível. A diferença entre os dois valores de recuperação reflete esses critérios.

### Gema e botas

- `ice-nova` parte de uma gema de nível 1 com dois encaixes. A meta exige exatamente três. Lesser Jeweller’s Orb custa 1 ex e consome o orçamento.
- `boots-count-6` pede seis afixos quaisquer em Ornate Greaves com 10 ex. Base, Orb of Alchemy e Exalted Orb custam 1 ex cada, Omen of Greater Exaltation custa 0,5 ex. A primeira rota custa 3,5 ex.
- `boots-targets-6` exige simultaneamente ao menos 30% de velocidade de movimento, 100 de vida, 50% de aumento de armadura e 26% de cada resistência a fogo, frio e raio. A base Ornate Greaves de iLvl 83, Orb of Transmutation, Orb of Augmentation, Regal Orb e Exalted Orb custam 1 ex cada. Orçamento de 200 ex.

**A busca ampla das seis propriedades atingiu o limite.** O motor repetiu a busca priorizando ações com estoque ou preço. A primeira receita contém 69 passos possíveis, incluindo ramificações, e estima 0,0499% de sucesso em 200 ex. O custo médio de 390.003,60 ex até o acerto caracteriza o subconjunto explorado. A medição não certifica ótimo global.

## Consultas, cache e progresso

| Operação           |   n | P50 em ms | P95 em ms |
| ------------------ | --: | --------: | --------: |
| `search-spirit`    |  50 |     0,107 |     0,322 |
| `validate-magic`   |  50 |     0,199 |     0,431 |
| `roll-regal-55`    |  20 |     1,954 |     5,458 |
| `cache-recover-55` | 100 |     2,255 |     4,406 |

A busca por `spirit` em Rattling Sceptre retornou dois modificadores. A validação usa um cetro mágico de iLvl 55 com +3. A verificação de Regal Orb comum pelo contrato `validateAction` inclui a construção do grafo. As 103 entradas elegíveis somam 79.200 de peso, sendo 900 aceitos para Espírito ≥ 40%, ou 1,1364%.

O cache em memória de `localJobs` recebeu o mesmo pedido de recuperação por custo e o mesmo escopo. O ensaio mede a chave, a consulta e o JSON da resposta. Confere o ID reutilizado e que houve somente um cálculo, anterior à medição.

Em duas chamadas adicionais, `run` iniciou uma thread para as seis propriedades das botas e a reutilizou para a recuperação do cetro. A primeira execução incluiu abertura da thread, leitura do catálogo e transferência do resultado. Registrou o aviso de 40% em 795,649 ms e terminou em 2.855,049 ms. A segunda emitiu o aviso em 2,483 ms e terminou em 73,781 ms. Cada caso tem uma observação. Os pedidos são diferentes e os tempos não isolam o custo de inicialização.

As amostras locais ficaram abaixo das metas numéricas da [seção 17.2](REQUIREMENTS.md) para busca, validação, probabilidade, planejamento simples e intermediário e cache. A thread informou progresso de execução e entregou as receitas ao final. **A entrega progressiva de receitas parciais continua sem comprovação.** Fila em produção, rede, Redis, banco, concorrência de clientes e renderização no navegador estão fora desses tempos.

## Grafos sintéticos de referência

| Operação                   |   n | Contagem | P50 em ms | P95 em ms |
| -------------------------- | --: | -------: | --------: | --------: |
| `weighted-50k`             |  20 |   50.000 |     4,185 |     6,298 |
| `A-B-cost`                 |  30 |      106 |     0,238 |     0,953 |
| `deterministic-500-cost`   |  12 |      500 |     2,044 |    10,914 |
| `chain-120-cost`           |   8 |   19.440 |     5,972 |    26,966 |
| `chain-500-cost`           |   3 |  323.500 |   239,193 |   263,032 |
| `A-B-chance`               |  30 |      200 |     0,212 |     0,550 |
| `deterministic-500-chance` |  12 |      500 |    11,568 |    23,066 |
| `chain-120-chance`         |   8 |   19.320 |    15,369 |    21,711 |
| `chain-500-chance`         |   3 |  300.500 |   210,020 |   324,346 |
| `monte-carlo-50k`          |   8 |   50.000 |    35,297 |    57,286 |

A contagem mede entradas na normalização de pesos, ensaios na simulação e avaliações de estados nos demais casos. Cada solução pede uma política com probabilidade positiva e `optimal` no modelo.

- A/B reproduz a seção 21.3 com saldo de 200 ex. Na simulação o saldo é de 12 ex, semente 13, 50 mil ensaios em um processo.
- A cadeia estocástica inclui um estado final. Em cada outro estado uma ação de custo 1 avança com probabilidade 0,8 e repete com 0,2. As outras custam 3 e 5 e sempre avançam. Os saldos são de 160 e 600 para 120 e 500 estados.
- A cadeia determinística mantém as duas últimas ações em 500 estados e saldo de 1.500 ex.

Os limites de cálculo estão em [OPTIMIZATION.md](OPTIMIZATION.md). Para investigar uso de CPU, rode `node --cpu-prof --cpu-prof-dir=/tmp --import tsx scripts/benchmarks/optimizer.ts`. Antes de decidir sobre Rust ou WebAssembly, compare o tempo de construção do grafo, solução, transferência e serialização em condições de carga controlada.

## Comparação da integração de craft em 14/12/2026

Duas execuções de `pnpm benchmark` no mesmo ambiente Linux de quatro CPUs, com Node 24.22.3, usando o código de `8cc61b6` e a integração de craft. A carga concorrente variou. Os valores não demonstram ganho ou perda de velocidade em produção. O [teste independente](agents/CRAFT_REVIEW.md) alterna as duas versões para a regressão específica de três condições.

| Caso | n | P50 anterior → atual em ms | P95 anterior → atual em ms | JSON anterior → atual em bytes |
|---|---:|---:|---:|---:|
| Prévia dos cetros com duas metas | 20 | 102,224 → 71,940 | 141,728 → 106,290 | 60.444 → 78.944 |
| Cetro iLvl 55 com recuperação e saldo | 20 | 103,299 → 67,472 | 163,912 → 97,651 | 420.338 → 563.455 |
| Ice Nova | 20 | 2,285 → 1,652 | 2,948 → 5,835 | 4.207 → 4.301 |
| Botas com seis afixos por quantidade | 20 | 4,135 → 3,484 | 6,922 → 9,011 | 18.921 → 19.585 |
| Botas com seis metas de afixo | 5 | 3.079,827 → 1.833,289 | 3.272,929 → 2.534,764 | 1.522.896 → 3.234.338 |

O último caso manteve 74 estados no grafo reduzido, 1.219.552 avaliações, três estratégias e a indicação de busca parcial. A resposta aumentou para 3,23 MB sem compressão. Entre os campos adicionais estão os concorrentes de Exalted, os estados das condições e as origens. O pico do processo de benchmark passou de 666,3 para 753,4 MiB. A thread fria das botas passou de 3.154,876 para 3.357,340 ms. O armazenamento de receitas extensas e o tráfego para celular merecem medição antes de uma implantação pública.
