# Fundamentos matemáticos

O grafo finito do motor é a hipótese de trabalho. Uma boa solução numérica não atesta as regras de geração, a disponibilidade dos itens ou as cotações usadas na construção do grafo. Toda probabilidade é condicionada ao estado e ao acesso declarados. Estas fórmulas independem de liga e de patch.

## Sorteios e informação

Ao selecionar exatamente uma entrada em um conjunto elegível \(M(s,a)\) com pesos relativos confirmados, \(P(i\mid s,a)=w_i/\sum_{j\in M(s,a)}w_j\). Condicionar a um subconjunto requer renormalização. Se o jogo primeiro sorteia um grupo, a probabilidade de um membro é a do grupo multiplicada pela chance condicional do membro. Não se deve substituir esse mecanismo por pesos globais sem validação.

Em sorteios dependentes usamos \(P(X,Y)=P(X)P(Y\mid X)\). Ao remover uma opção e sortear de novo, o segundo conjunto depende da primeira remoção. Para opções reveladas, o nó de observação contém o conjunto disponível. O jogador escolhe nesse nó. Maximizar antes de observar pode conceder informação indisponível. Custos de acesso, perda do item e reinício só entram se afetarem alguma transição do modelo.

## Dois objetivos distintos

Seja \(q_i\) a probabilidade do desfecho \(i\), \(t_i\) seu estado seguinte e \(d_i\) o preço inicial da ação somado ao custo inevitável próprio desse desfecho. As somas abaixo percorrem apenas resultados com massa positiva. Cada aresta representa um gasto incremental em Exalted Orbs. Uma compra de base pertence à transição de aquisição. Gastos passados permanecem no histórico.

**Custo médio até o sucesso.** Metas têm valor zero. O valor fora da região em que existe uma política com absorção quase certa é infinito. Dentro dessa região resolvemos

\[
V(s)=\min_a\sum_i q_i\bigl(d_i+V(t_i)\bigr).
\]

Uma política imprópria pode ficar para sempre em um ciclo gratuito. Exigir absorção impede que um laço desses seja proposto como solução de custo zero. Fixada a política, seja \(Q\) a matriz de transições entre estados transitórios. Então \((I-Q)V=c\), com \(c_s=\sum_i q_i d_i\). O fluxo esperado de visitas \(u\) resolve \((I-Q)^\top u=e_{inicial}\). A soma dos usos de uma ação é a soma dos fluxos dos estados que a selecionam. Multiplicar o fluxo pela quantidade de material de cada par estado e ação dá o consumo médio. A variância do custo desde o início pode ser calculada sem subtrair dois segundos momentos grandes

\[
\operatorname{Var}(C)=\sum_s u_s\sum_i q_i(d_i+V(t_i)-V(s))^2.
\]

**Chance com saldo rígido.** O alvo vale 1 em qualquer saldo não negativo. Sem caminho ou sem saldo suficiente, o valor é zero. Reservamos a maior despesa inevitável dentre os desfechos antes de liberar a ação. Uma compra opcional de recuperação deve ser uma ação seguinte, permitindo desistir após observar a falha.

\[
F(s,b)=\max_{a:\max_i d_i\le b}\sum_i q_iF(t_i,b-d_i).
\]

Uma vez escolhida a política, a média de gasto inclui sucessos e paradas sem sucesso. Ela é \(\sum_i q_i(d_i+G(t_i,b-d_i))\) nas ações selecionadas e zero na parada. O valor `spentToSuccess` fica nulo se uma falha terminal for alcançável. O gasto médio até parar nunca é apresentado como custo de obtenção garantida.

## Curva e percentis

No modo custo, a curva mostra a distribuição acumulada do custo até a meta seguindo a mesma política, mesmo quando um desfecho pode superar o saldo de referência. A chance de tal desfecho é zero na soma para aquele orçamento. No modo chance, cada ponto representa o melhor resultado para aquele saldo inicial. Os percentis, por outro lado, descrevem a distribuição de **gasto** da política com o saldo selecionado, contabilizando as falhas. A curva de chance permite procurar o primeiro saldo que alcance uma meta de probabilidade. Ela é uma função em degraus e a amostragem para exibição pode omitir limiares intermediários.

Para tentativas idênticas e independentes, com reinício total, chance \(p>0\) e custo fixo \(c\), temos \(E[N]=1/p\), \(E[C]=c/p\), \(\sigma_C=c\sqrt{1-p}/p\) e \(P(N\le n)=1-(1-p)^n\). Esses resultados servem de controle. No caso sintético da seção 21.3 dos requisitos, A custa 6 e acerta 60%, B custa 4 e acerta 45%. Com 6 ex A tem vantagem. Sem teto, B tem média de 8,8889 ex contra 10 ex de A. Com 10 ex a política adaptativa começa por B, tenta A se necessário e atinge 78% com gasto médio de 7,30 ex até parar.

## Referências e validação

- [Puterman, Markov Decision Processes](https://doi.org/10.1002/9780470316887) detalha programação dinâmica e iteração de políticas.
- [Bertsekas e Tsitsiklis, An Analysis of Stochastic Shortest Path Problems](https://doi.org/10.1287/moor.16.3.580) examina hipóteses de caminhos mínimos estocásticos.
- [Grassmann, Taksar e Heyman](https://doi.org/10.1287/opre.33.5.1107) motivam a eliminação com termos não negativos para evitar cancelamento numérico em cadeias de Markov.
- Os exemplos executáveis estão em `tests/optimization/solver.test.ts` e `tests/probability`. Confira também `PROBABILITY_ENGINE.md`, `OPTIMIZATION.md` e `SIMULATION.md`. A revisão matemática independente é acompanhada em `../TASKS.md`.

## Primeira peça e política de reposição

Defina como fronteira o primeiro sucesso, a reserva ou destruição da peça, ou a parada por falta de saldo. Na receita, somam-se as probabilidades condicionais dos sucessos até essa fronteira. No ramo de abandono só há reinício se a política ainda escolher um passo com o saldo restante. A destruição exige uma marca explícita. Essas métricas não são mutuamente exclusivas, pois uma perda pode ser seguida de recompra.

A média de tentativas usa o fluxo de compras mais a primeira peça quando ela já existe e é utilizada. No modo de chance a soma termina no sucesso ou na parada. Em custo continua até o sucesso. Para o cetro mágico no nível 59 a taxa direta de 400/13.800 implica 34,5 peças em média. Se cada compra custasse 2 ex e cada orbe 1 ex, a média seria 103,5 ex. Com 200 ex caberiam 66 tentativas completas. A [auditoria de ramos](research/ROLL_AUDIT.md) confere o caso em que a despesa varia após a primeira ação.
