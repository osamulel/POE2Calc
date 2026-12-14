# Recompras e estabilidade numérica

Revisão de 14/12/2026. Os testes usam preços e probabilidades sintéticos para conferir o algoritmo. A qualidade dos pesos coletados e a elegibilidade dos afixos precisam de verificação própria.

## Controle independente

O [teste de recompras](../../tests/optimization/natural-cost.test.ts) oferece três aquisições para cada uma de 15 bases. Duas entram preparadas e a outra exige uma rolagem adicional, até o limite de seis. Cada compra e cada sorteio custam uma unidade. O cenário exige `n` acertos consecutivos, cada um com chance `p`. Após o primeiro erro, a tentativa termina e é preciso comprar outra base. Todas as tentativas desse controle são independentes.

A chance de sucesso por tentativa é `p^n`. O número médio de rolagens pagas em uma tentativa é `R = 1 + p + … + p^(n-1)`. A média total até o sucesso é `(1 + R) / p^n`. Com uma única rolagem, ela se reduz a `2/p`. Para um saldo `b` e uma linha, a chance de acertar até o limite é `1 - (1-p)^floor(b/2)`.

Para várias linhas, o controle avalia uma recorrência por tentativa, separando o primeiro erro de cada sequência. Assim, uma falha na posição `k` custa `1+k`, incluindo a base.

```text
F(b) = 0                                              se b < n+1
F(b) = p^n + Σ(k=1..n) p^(k-1) (1-p) F(b-1-k)        se b ≥ n+1
```

Com `p = 0,029`, saldo 200 e 250 limiares no teste, as médias e as probabilidades do otimizador coincidem com a recorrência dentro da tolerância relativa de 10⁻¹².

| Linhas consecutivas | Custo médio em unidades | Chance até 200 unidades |
| ---: | ---: | ---: |
| 1 | 68,9655 | 94,728636% |
| 2 | 2.412,6040 | 7,905208% |
| 3 | 83.227,7256 | 0,237057% |
| 4 | 2.869.956,0557 | 0,006847% |
| 5 | 98.964.036,4019 | 0,000198% |
| 6 | 3.412.553.013,8590 | 0,0000057% |

O teste também cobre uma base em estoque. Com 1,70 ex, o primeiro sorteio custa 0,10 ex e cada nova tentativa custa 0,40 ex. Cabem cinco tentativas. O fluxo do estoque precisa ser exatamente um, inclusive na política que continua até o sucesso.

## Falha reproduzida e correção

No caso de duas linhas, o cálculo anterior alternava entre aquisições equivalentes por mais de três milhões de avaliações até esgotar o limite de trabalho. O erro veio da subtração de dois custos grandes e próximos. A margem de comparação era calculada a partir do resíduo dessa subtração.

O [avaliador](../../packages/optimization-engine/expected.ts) mede a tolerância pela escala das parcelas que entram na diferença. A transição que permanece no próprio estado tem diferença futura exatamente zero. Se a comparação cair dentro da tolerância, o motor refaz o teste em relação a um estado de retorno frequente `r`. Ao interromper a política na primeira chegada a `r` ou à meta, vale

```text
V(i) - V(r) = gasto médio até a interrupção a partir de i
              - P(meta antes de r | i) × V(r)
```

Essa identidade decorre de separar o gasto anterior ao retorno do gasto que ainda será necessário se ele acontecer. Ela preserva uma economia pequena por tentativa mesmo quando o custo total é muito alto. Uma regressão compara compras de 1 e 1,001 ex com quatro acertos consecutivos de probabilidade 10⁻⁵. Em empate dentro da tolerância, a política anterior é mantida.

## Alcance e limites

O [compilador](../../packages/optimization-engine/model.ts) valida todas as referências, preços e distribuições. A cada avaliação, uma busca a partir do início remove estados sem caminho de entrada. Isso evita que sorteios de uma base sem preço de aquisição consumam o limite de saldos de outra base. No objetivo de custo, a curva é calculada somente nos ramos da política selecionada, preservando todos os resultados com massa positiva dessas ações.

O modo de chance continua comparando as ações acessíveis a cada saldo. Muitos preços fracionários distintos e vários ciclos podem esgotar os [limites de cálculo](../OPTIMIZATION.md). Confira o saldo efetivo e os alertas antes de interpretar a chance. Um percentil ainda fora do horizonte permanece nulo e o cálculo informa a limitação da curva. O custo esperado é obtido separadamente pela resolução do sistema linear. A prévia sem preços pode pedir apenas um limiar de saldo zero, pois descarta as métricas financeiras.

## Reprodução

Execute na raiz com Node 24 e o lockfile do projeto.

```bash
pnpm exec vitest run tests/optimization tests/mathematical tests/probability
pnpm exec eslint packages/optimization-engine tests/optimization/natural-cost.test.ts
pnpm benchmark
```
