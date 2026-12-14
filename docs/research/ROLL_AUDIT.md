# Auditoria dos sorteios e da recuperação após Regal

Revisão de 14/12/2026 para o patch 1.0.0 Hotfix 9, catálogo 1.0.0.2.8. Os [22 testes](../../tests/mathematical/rolls.test.ts) verificam a matemática das regras implementadas. Os [pesos](../../data/reference/weights.json) são estimativas da comunidade, sujeitas às [limitações das fontes](WEIGHTS_DATA.md). A conferência por simulação usa esses mesmos dados. Ainda falta medir a distribuição no jogo.

## Condições dos dois controles

As bases são mágicas, de iLvl 55, com apenas a linha inicial. Para isolar as decisões, o teste atribui **1 ex por insumo** à base preparada, ao Perfect Regal Orb, ao Perfect Exalted Orb e ao Omen do lado desejado. As recompras têm preço constante e nenhuma peça descartada gera receita. São cotações de teste. O plano real depende de preço, estoque, disponibilidade, item de partida e opções de recuperação.

| Item | Linha inicial | Alvo restante | Omen | Fonte de pesos estimados |
| --- | --- | --- | --- | --- |
| Rattling Sceptre | +3 aos níveis de todas as habilidades de lacaios | Espírito aumentado em pelo menos 40% | Sinistral Exaltation | [PoE2DB, cetros](https://poe2db.tw/us/Sceptres#ModifiersCalc) |
| Rawhide Boots | Resistência a fogo de pelo menos 26% | Resistência a frio de pelo menos 28% | Dextral Exaltation | [PoE2DB, botas de destreza](https://poe2db.tw/us/Boots_dex#ModifiersCalc) |

O controle lê o catálogo e os pesos diretamente dos arquivos. Enumera os tipos de afixo compatíveis e exclui todos os grupos já ocupados. Aplica o corte de nível 50 das moedas Perfect e a exceção do melhor tier disponível por tipo, conforme [regras investigadas](NATURAL_ROLLS.md). Nessas duas bases, cada tipo restante contribui com exatamente um tier. O controle conta cada inteiro aceitável dentro da faixa do alvo.

No cetro, a compra preparada já bloqueia o grupo de nível dos lacaios, cujos pesos faltam. O tier de Espírito elegível vai de 45 a 50. O peso aceito no Regal é 400 de 14.500, ou **2,758621%**. Em seguida, cada uma das 20 outras linhas possíveis altera o conjunto da próxima rolagem. Se saiu um sufixo, o Sinistral preserva 4.200 de peso entre prefixos, dos quais 400 atendem à meta. Se saiu um prefixo de mana com peso 1.000, a proporção sobe para 400 de 3.200. A chance total na primeira peça soma o acerto no Regal e as segundas chances ponderadas pela probabilidade de cada erro.

Nas botas, o tier de resistência a frio vai de 26 a 30. Só três dos cinco valores atendem à meta. O peso aceito é 600 de 15.300, ou **3,921569%**. Os 400 restantes do mesmo tier bloqueiam outra linha de resistência a frio e levam à troca da peça. Várias linhas de redução da duração de afecções compartilham um grupo. Quando uma delas aparece, todas as opções daquele grupo deixam o denominador da próxima rolagem.

## Comparação independente das decisões

Para cada falha observável `m` com probabilidade incondicional `f(m)`, as opções são reservar a peça, usar o Exalted ou usar o Exalted com Omen. Cada opção `a` custa `c(a)` e tem chance condicional `q(m,a)`. Reservar custa zero e leva à nova compra. A probabilidade de acerto imediato no Regal é `p`. O custo da compra com o Regal vale duas unidades.

O custo médio `V` até o sucesso satisfaz a equação crescente

```text
p V + Σ_m f(m) max_a [q(m,a) V − c(a)] = 2
```

A referência faz 80 passos de bisseção entre zero e `2/p`. Para cada linha escolhe a ação que maximiza o ganho esperado. A chance na primeira peça é `p + Σ_m f(m) q(m,a)`. Seu inverso dá o consumo médio de bases novas quando todas são compradas. O teste compara cada ramo, a soma do gasto esperado, o fluxo de cada material e as próximas etapas em caso de erro.

Com teto de gasto, a referência percorre saldos inteiros desde zero. Para cada falha considera apenas continuações que cabem no saldo e calcula a probabilidade de sucesso acumulada

```text
F(b) = 0                                                              se b < 2
F(b) = p + Σ_m f(m) max_a [q(m,a) + (1−q(m,a)) F(b−2−c(a))]           se b ≥ 2
```

O desempate favorece o menor gasto esperado. Os testes usam 2, 3, 4, 20 e 200 ex. Para medir a chance de uma política fixa de custo, a referência preserva a escolha feita por bisseção mesmo se o orçamento for pequeno. Um caminho cujo próximo gasto ultrapasse o teto não contribui com acertos até aquele saldo.

## Resultados sem estoque

| Métrica calculada no modelo | Cetro | Botas |
| --- | ---: | ---: |
| Acerto na primeira peça seguindo o menor custo | 12,457787% | 9,461749% |
| Custo médio até obter o alvo | 31,665556 ex | 36,576581 ex |
| Chance até 20 ex seguindo o menor custo | 48,585265% | 42,023149% |
| Maior chance até 20 ex | 48,585265% | 42,887358% |
| Gasto médio até acertar ou parar com teto de 20 ex | 15,384794 ex | 15,787027 ex |
| Maior chance até 200 ex | 99,870915% | 99,648852% |

Com esses preços, a rota de custo do cetro usa o Omen em toda recuperação. Nas botas, a decisão pode mudar conforme o grupo removido do conjunto e o saldo disponível. Isso explica a diferença entre os dois objetivos nas botas.

## Simulação com semente

O controle sorteia bilhetes inteiros proporcionais aos pesos e depois sorteia o valor da linha. Um gerador congruencial linear de 32 bits, separado do gerador do produto, produz 100 mil execuções da política de menor custo por base. Cada execução termina ao atingir o objetivo. A proteção de dez mil peças por execução dispara erro se houver censura. Nenhuma execução atingiu esse limite.

| Base | Semente | Sucesso na primeira peça | Gasto médio até acertar | Sucesso até 20 ex |
| --- | ---: | ---: | ---: | ---: |
| Rattling Sceptre | 27439 | 12,224% | 31,70184 ex | 48,588% |
| Rawhide Boots | 61807 | 9,628% | 36,36236 ex | 42,239% |

Os limites de regressão são diferenças absolutas menores que 0,5 ponto percentual na primeira peça e 0,8 ponto percentual até 20 ex, além de desvio relativo menor que 1,8% no gasto médio. A simulação avalia a implementação sob as hipóteses do modelo. As margens de regressão não representam incerteza dos pesos reais.

## Regressões específicas

- A busca ampla atingia o limite de estados ao começar com uma unidade de cada um dos quatro insumos do cetro. O teste agora exige uma rota com preço e gasto adicional médio de 27,720729 ex. O acerto direto economiza os dois recursos de recuperação. Um cetro importado também evita a primeira compra, mantendo o custo das reposições.
- No grupo de alternativas, frio de 28% ou mais e frio de até 27% cobrem os cinco valores do tier. O teste exige duas saídas separadas e chance total de 1.000/15.300. Para frio ou raio de pelo menos 28%, o peso aceito sobe para 1.200.
- Um afixo proibido continua no denominador do Regal. Se ele aparecer, o plano reserva a peça. Com a recuperação desligada, cada falha exige outra compra e a média do cetro sobe para 72,5 ex.

## Reprodução

```bash
AUDIT_ROLLS=1 pnpm exec vitest run tests/mathematical/rolls.test.ts --silent=false --reporter=verbose
pnpm exec vitest run tests/mathematical tests/optimization tests/probability
```
