# Alcance dos sorteios naturais por classe e base

**Auditoria de 14/12/2026 · [1.0.0 Hotfix 9, Conquerors of Wraeclast](../GAME_VERSION.md)**

O planejador calculou **uma tentativa com pesos comunitários em 1.018 bases de 20 classes**. Em 440 delas o cálculo partiu de uma peça normal de ilvl 83. As outras 578 exigiram uma peça mágica com um afixo já observado. O custo e a chance de obter a peça mágica inicial ficam fora desta comparação.

A [coleta de pesos](WEIGHTS_DATA.md) cobre 1.030 bases, 590 delas parcialmente. A auditoria percorreu todas as 1.316 bases nas 36 classes com algum afixo natural no catálogo. Das 1.303 que admitem o teste, 285 ficaram sem cálculo pelos dois métodos examinados. Esse número inclui 273 bases sem pesos e 12 com pesos parciais, seis cajados e seis varinhas. Outras combinações de método, nível, restrições e afixos exigem testes próprios.

## Como interpretar a matriz

As colunas de **Bloqueadas** até **Pendentes** separam as bases sem repetição. A coluna **Sintéticas** registra verificações adicionais e tem sobreposição com as demais.

- **Bloqueadas** inclui duas AssassinCoin e quatro UltimatumKey sem uso autorizado de Orb of Transmutation no [inventário de ações](../../data/reference/actions.json). As seis versões de Grasping Mail podem gerar linhas adicionais de anéis e o conjunto está incompleto. A [Waystone T16](<https://www.poe2wiki.net/wiki/Waystone_(Tier_16)>) depende de corrupção. O teste verifica que nem pesos manuais liberam essas operações.
- **Normal 83** indica uma aplicação de Orb of Transmutation a uma base normal de ilvl 83, sem afixos. Prefixos e sufixos elegíveis participam do denominador.
- **Magic 83** e **Magic abaixo de 83** indicam uma aplicação de Orb of Augmentation com um dos lados já preenchido. O teste tenta essa alternativa somente se o cálculo da peça normal estiver incompleto. Para cada lado, usa o primeiro tier compatível do catálogo como linha preexistente e exclui os grupos ocupados. A ordem de busca começa no ilvl 83 e desce aos níveis imediatamente anteriores à entrada dos tiers sem peso, respeitando o nível da base. Dez casos usaram ilvl 39 e seis usaram ilvl 44.
- **Pendentes** indica ausência de um conjunto completo nos estados procurados. Os 863 casos de transmutação com pelo menos uma lacuna permaneceram sem chance calculada para essa ação, inclusive quando o afixo desejado tinha todos os pesos.
- **Sintéticas** conta testes separados de transmutação com pesos manuais apenas para as lacunas. A sequência de teste de 1 a 23 se repete na ordem dos tiers faltantes e serve para verificar a aritmética e o rótulo `MANUAL`. Esses resultados ficam fora das 1.018 bases com estimativa. Nenhum peso sintético é salvo no catálogo.

| Classe            | Bases | Bloqueadas | Normal 83 | Magic 83 | Magic abaixo de 83 | Pendentes | Sintéticas |
| ----------------- | ----: | ---------: | --------: | -------: | -----------------: | --------: | ---------: |
| Amulet            |    21 |          0 |         0 |       21 |                  0 |         0 |         21 |
| AssassinCoin      |     2 |          2 |         0 |        0 |                  0 |         0 |          0 |
| Belt              |    15 |          0 |         0 |       15 |                  0 |         0 |         15 |
| Body Armour       |   233 |          6 |       112 |      106 |                  0 |         9 |        115 |
| Boots             |   134 |          0 |       132 |        0 |                  0 |         2 |          2 |
| Bow               |    30 |          0 |         0 |       30 |                  0 |         0 |         30 |
| Buckler           |    34 |          0 |        34 |        0 |                  0 |         0 |          0 |
| CrestShield       |    30 |          0 |         0 |        0 |                  0 |        30 |         30 |
| Crossbow          |    28 |          0 |         0 |       28 |                  0 |         0 |         28 |
| Dagger            |    22 |          0 |         0 |        0 |                  0 |        22 |         22 |
| Focus             |    34 |          0 |         0 |       34 |                  0 |         0 |         34 |
| Gloves            |   134 |          0 |         0 |      132 |                  0 |         2 |        134 |
| Helmet            |   164 |          0 |       162 |        0 |                  0 |         2 |          2 |
| Jewel             |     8 |          0 |         0 |        0 |                  0 |         8 |          8 |
| LifeFlask         |     9 |          0 |         0 |        0 |                  0 |         9 |          9 |
| ManaFlask         |     9 |          0 |         0 |        0 |                  0 |         9 |          9 |
| Map               |    16 |          1 |         0 |        0 |                  0 |        15 |         15 |
| One Hand Mace     |    30 |          0 |         0 |       30 |                  0 |         0 |         30 |
| One Hand Sword    |    23 |          0 |         0 |        0 |                  0 |        23 |         23 |
| Quiver            |    11 |          0 |         0 |       11 |                  0 |         0 |         11 |
| Relic             |     7 |          0 |         0 |        0 |                  0 |         7 |          7 |
| Ring              |    28 |          0 |         0 |       28 |                  0 |         0 |         28 |
| Sceptre           |    15 |          0 |         0 |       15 |                  0 |         0 |         15 |
| Spear             |    30 |          0 |         0 |       30 |                  0 |         0 |         30 |
| Staff             |    14 |          0 |         0 |        0 |                  8 |         6 |         14 |
| Talisman          |    26 |          0 |         0 |       26 |                  0 |         0 |         26 |
| Targe             |    30 |          0 |         0 |        0 |                  0 |        30 |         30 |
| TowerAugmentation |     8 |          0 |         0 |        0 |                  0 |         8 |          8 |
| TowerShield       |    34 |          0 |         0 |        0 |                  0 |        34 |         34 |
| TrapTool          |    22 |          0 |         0 |        0 |                  0 |        22 |         22 |
| Two Hand Mace     |    29 |          0 |         0 |       29 |                  0 |         0 |         29 |
| Two Hand Sword    |    28 |          0 |         0 |        0 |                  0 |        28 |         28 |
| UltimatumKey      |     4 |          4 |         0 |        0 |                  0 |         0 |          0 |
| UtilityFlask      |    13 |          0 |         0 |        0 |                  0 |        13 |         13 |
| Wand              |    14 |          0 |         0 |        0 |                  8 |         6 |         14 |
| Warstaff          |    27 |          0 |         0 |       27 |                  0 |         0 |         27 |
| **Total**         |  1316 |         13 |       440 |      562 |                 16 |       285 |        863 |

## Verificação independente

O [script](../../scripts/validation/natural-classes.ts) lê [catalog.json](../../data/current/catalog.json), [actions.json](../../data/reference/actions.json) e [weights.json](../../data/reference/weights.json). Confere patch, liga, build, hash da origem e a tabela ativada pelo processo. A referência seleciona por classe, ID de base, origem natural, posição e nível. Rejeita IDs de tier repetidos. Foram enumerados 188.555 pares de base e tier, dos quais 40.621 não tinham estimativa disponível.

A ação, o preço de teste de 1 ex e o orçamento de 1 ex isolam uma tentativa em um item fornecido. O teste prioriza um afixo cujos pesos são conhecidos e, em seguida, o maior número de tiers. O numerador soma os pesos de todos os tiers permitidos desse afixo. O denominador soma os pesos de **todos** os resultados elegíveis, inclusive os que falham. Um peso faltante suspende a comparação daquela ação. A referência calcula os dois somatórios diretamente, sem chamar os seletores de candidatos, a normalização ou o solucionador da aplicação.

O pedido passa por `planSchema` e `optimize`. A comparação examina a quantidade de candidatos, os IDs e pesos aceitos, a fonte, os pesos manuais aplicados, os totais e a probabilidade em cada ramo. A tolerância é de 10⁻¹² para probabilidades. Cada receita válida compra uma unidade e gasta 1 ex. A chamada de `advance` percorre o acerto e o erro separadamente. Ambos esgotam o saldo. O acerto também deve preservar a base, o nível e a linha preexistente.

### Exemplos de conferência

| Base e estado de entrada                                                           | Verificação de uma tentativa                                                                                                           |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Rough Greaves normal, ilvl 83                                                      | Para Stun Threshold entram 11 dos 129 tiers elegíveis. O cálculo é 8.800 ÷ 113.550, cerca de 7,75%.                                    |
| Jade Amulet normal, ilvl 83                                                        | Nove dos 212 tiers estão sem estimativa. Conhecer os 13 tiers de mana não resolve a concorrência.                                      |
| Jade Amulet mágico, ilvl 83, sufixo de atributos já presente                       | Restam 81 tiers de prefixos. O cálculo de mana é 13.000 ÷ 72.200, cerca de 18,01%.                                                     |
| Withered Wand mágica, ilvl 44, prefixo de nível de habilidades de caos já presente | Os cinco tiers de inteligência somam 5.000 de 31.750 em 35 candidatos, cerca de 15,75%. A disponibilidade deste caso depende do nível. |

Os [46 testes de integração](../../tests/integration/natural-classes.test.ts) incluem um representante de cada classe autorizada, as exclusões, a desativação explícita de sorteios e a validação dos pesos manuais. A suíte enumera os valores inteiros que atingem 133 a 148 de vida em Rough Greaves, aceitando 7/20 de um tier e 9/20 de outro. Também testa a compra da mesma base em ilvl 1, 29 e 83 com velocidade de movimento como alvo. A base custa 2 ex no cenário e cada transmutação custa 1 ex. Dada a chance por tentativa `p`, os testes comparam o custo médio até o acerto `3/p`, a chance com 9 ex `1 − (1 − p)³` e o gasto esperado até a parada `3 × (1 + (1 − p) + (1 − p)²)`. Três falhas esgotam o orçamento e encerram o tutorial.

## Reprodução e limites

Execute na raiz, com as [dependências de teste](../TESTING.md). A primeira linha executa a suíte curta. As demais percorrem todas as bases. O parâmetro `--jsonl` mostra um registro por ID de base, incluindo o alvo do teste normal, o motivo das exclusões, o tier preexistente de cada alternativa, os níveis, as somas e as chances estimadas. Os casos sintéticos geram somente um indicador de execução na coluna correspondente.

```bash
pnpm exec vitest run tests/integration/natural-classes.test.ts
pnpm exec tsx scripts/validation/natural-classes.ts
pnpm exec tsx scripts/validation/natural-classes.ts --synthetic
pnpm exec tsx scripts/validation/natural-classes.ts --synthetic --jsonl
```

A validação usa o contrato TypeScript, sem interface ou coleta de preços ao vivo. A independência diz respeito à enumeração e às contas. Os dados de entrada são compartilhados com a aplicação. A [hipótese de sorteio por peso](NATURAL_ROLLS.md) e a distribuição interna dos valores ainda dependem de comprovação no jogo. Um caso condicional bem-sucedido não demonstra cobertura de todos os alvos, a frequência real no servidor ou o melhor plano para cada base. Para revisar os limites de origem e de data das estimativas, consulte a [comparação das fontes](WEIGHTS_COMPARISON.md).
