# Motor de probabilidade

O módulo puro `packages/probability-engine/index.ts` usa números em ponto flutuante de 64 bits, sem dependências do jogo, do mercado ou de modelos de linguagem. Não infere pesos, frequência de acesso nem distribuição de valores dentro de um tier. Essa decisão pertence à regra verificada no catálogo.

| Operação | Entrada e efeito | Custo de referência |
|---|---|---|
| `assertDistribution` | Verifica cada `p` em [0,1] e soma com tolerância absoluta de 10⁻¹². Rejeita NaN, massa truncada e lista vazia | O(n) |
| `weighted` | Recebe pares `value, weight` e retorna `value, p`. Divide pelo maior peso antes da soma compensada | O(n) |
| `branch` | A segunda distribuição depende do resultado da primeira. Omite ramos com probabilidade zero | O(total de folhas e nós) |
| `condition` | Filtra eventos pela informação observada e renormaliza. Rejeita evento condicionante de massa nula | O(n) |
| `draws` | Enumera sequências ordenadas com reposição opcional. Cada entrada tem identidade posicional | Ao menos o número de sequências |
| `successBy` | Calcula sucesso acumulado após tentativas independentes de mesma chance com `log1p` e `expm1` | O(1) |
| `seededRandom` | Gera números reprodutíveis em [0,1) com Mulberry32 | O(1) por chamada |
| `sample` | Valida a distribuição, sorteia uma opção por faixa cumulativa e preserva o objeto original | O(n) |

`draws` aceita até 64 posições e 50 mil sequências por padrão. Sem reposição existem \(n!/(n-k)!\) sequências de entradas positivas distintas. Com reposição existem \(n^k\). A função rejeita o pedido antes de enumerar se exceder o limite. A ordem dos resultados importa. Agregar por conjunto só é legítimo se nenhuma continuação depender da ordem. A função não implementa restrições adicionais por grupo. Aplique `branch` reconstruindo o conjunto elegível conforme a regra da ação quando uma escolha bloqueia outras.

## Regras para integrar uma ação

1. Obtenha o conjunto elegível do estado atual, incluindo nível, classe, grupos bloqueados e efeitos pendentes. Confirme se o sorteio ocorre entre entradas, entre grupos ou por outro processo.
2. Com peso desconhecido em qualquer membro elegível, registre a lacuna e exclua o cálculo dependente de tal peso. O valor explícito zero é permitido, mas todos os pesos nulos tornam o sorteio inválido.
3. Para transformação certa, forneça uma saída com `p = 1`. Para opções, crie estados observáveis e mantenha as escolhas do jogador como ações distintas. Para substituição aleatória, o estado após remover a linha determina a distribuição da nova linha.
4. O compilador do planejador verifica cada distribuição e normaliza somente o resíduo dentro da tolerância. Rejeita referências inválidas e ignora arestas de massa zero no cálculo. Nunca recalcule chances no frontend.
5. Adicione testes de elegibilidade e de massa. Teste a regra por uma rota até o objetivo e também por estados inválidos. A disponibilidade destes operadores matemáticos não valida automaticamente famílias de craft.

Execute `pnpm exec vitest run tests/probability tests/optimization`. Os testes cobrem condicionamento, reposição, estabilidade para pesos grandes, invariantes geradas por fast-check, repetibilidade, laços, orçamento e política adaptativa.

## Estimativas de adição natural

O [enumerador](../packages/crafting-engine/natural-pool.ts) produz todos os concorrentes por base, iLvl, lado, marca de proteção, grupos ocupados e variante. A seleção de alvos vem depois. Em [natural.ts](../packages/crafting-engine/natural.ts) a massa de um tier é dividida pelo peso total elegível, inclusive os concorrentes que encerram a tentativa. Um único peso ausente impede prever esse sorteio.

Para um valor escalar, [ranges.ts](../packages/probability-engine/ranges.ts) divide a faixa na escala discreta da estatística. Cada segmento tem a fração de posições admissíveis, evitando dupla contagem em metas sobrepostas. Campos compostos sem limites escalares podem ser avaliados por tier. O modelo pressupõe valores internos equiprováveis e competição conjunta dos lados livres. Essas hipóteses permanecem comunitárias. [Cálculo e simulação independentes](research/ROLL_AUDIT.md) verificam as contas condicionais.
