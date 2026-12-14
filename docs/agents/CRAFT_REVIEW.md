# Revisão independente de craft · 14/12/2026

Catálogo local PoE 2 1.0.0 Hotfix 9, Conquerors of Wraeclast, Trade Softcore. Node 24.22.3. A revisão usa o [catálogo de ações](../../data/reference/actions.json), os tiers ativos e a [análise de revelação](../research/REVEAL.md). Preços, itens observados, opções e saldo são sintéticos. O teste não mede frequência de ofertas reais.

## Reprodução do cetro

Extraí a revisão 8cc61b6 com git archive em diretório isolado antes de testar alterações. Executei optimize(planSchema.parse(q)) em ordem de objetivo (chance, cost), mínimo de Spirit (omitido, 40) e partida (mágico em mãos, raro em mãos, compra sem preço). A entrada comum tem classId Sceptre, baseId Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre1, baseLevel 60, budget 40, owned vazio. As metas required são IncreaseSocketedGemLevel.natural.068310b5da7e ≥ 3, AllDamage.natural.80efc54cfc7a ≥ 75 e LocalIncreasedSpiritPercent.natural.29684b3e9579 (grupo puro) com o mínimo da rodada. Preços em ex por unidade:

| Recurso | ex |
|---|---:|
| essence-of-command | 2,25 |
| omen-of-sinistral-exaltation | 20 |
| greater-exalted-orb | 6,2726 |
| omen-of-sinistral-necromancy, ancient-jawbone e preserved-jawbone | 1 cada |

1. Compra pendente de Rattling Sceptre mágico iLvl 60, somente GlobalMinionSpellSkillGemLevelWeaponPrefix3 (+3), sem proteção ou melhorias. A partida em mãos pula essa despesa.
2. Três Essence of Command viram uma Greater, 6,75 ex. Fica raro com o prefixo +3 e o prefixo NearbyAlliesAllDamage6 (75–89). A versão anterior registrou tier 3 sem valor exato. A entrada rara é a saída dessa ação.
3. Omen of Sinistral Exaltation e Greater Exalted Orb custam mais 26,2726 ex. Uma tentativa requer 33,0226 ex ou 43,0226 ex com compra a 10 ex. Sobram 6,9774 ex em posse. Faltam 3,0226 ex comprando. Um erro mantém a meta pendente.

Antes, nenhum dos 12 planos incluía Jawbone. A transição exigia uma única meta de linha oculta e não chegava à poda. Com objetivo chance e peça em mãos, a alternativa sem Omen custava 6,2726 ex no raro e tinha 600/31.500 (1,9048%). A direcionada tinha 600/11.400 (5,2632%). Em ambos os casos há saldo para uma tentativa e a comparação usa pesos estimados. Com compra sem preço ou objetivo cost, as prévias dependiam de compra ou recompra sem cotação. Para Spirit livre aparecia também Exalted Orb comum direcionado (13,55% por tentativa sem preço). Com mínimo 40, Greater direcionado. Nenhuma prévia incompleta demonstra custo ótimo.

### Conferência independente de Greater direcionado

Filtrei os prefixos naturais da base pelos níveis 35 a 60 inclusive, excluindo o grupo de dano ocupado. Somei diretamente os pesos do snapshot por ID, sem usar o sorteio do motor.

| Grupo | Tiers por sufixo do ID e peso | Soma |
|---|---|---:|
| IncreasedMana | 6 a 9, 1.000 cada | 4.000 |
| LocalIncreasedSpiritAndMana | 4, 5, 6 com 600, 400, 200 | 1.200 |
| LocalIncreasedSpiritPercent | 5 e 6 com 400 e 200 | 600 |
| NearbyAlliesAdded{Cold,Fire,Lightning,Physical}Damage | 5, 6, 7 com 500, 500, 400 por tipo | 5.600 |

Apenas 45–50 e 51–55 puros contam integralmente nos dois mínimos. Cada concorrente restante tem fração válida zero. Essa conta não informa chances no Well.

## Matriz adicional

Execute pnpm exec vitest run tests/integration/craft-matrix.test.ts. O servidor Fastify usa jobs locais e mercado desativado. Todas as peças têm iLvl 82. Para cada grupo o teste usa o primeiro tier elegível de um único atributo com valor mínimo conhecido.

| Base e partida | Verificação |
|---|---|
| Crude Bow raro, precisão 551 | Preserved Jawbone + Dextral Necromancy para AdditionalArrows 175. Na oferta pré-existente, a meta é destreza 31. |
| Rough Greaves raras, velocidade 35 | Preserved Rib + Dextral Necromancy para resistência a frio 41. Na oferta pré-existente, a meta é resistência a fogo 41. |
| Rough Greaves mágicas com velocidade 35 e zero encaixes | Vida 140 e um encaixe com Regal e Artificer's Orb. Comparar preços ausentes, saldo de 5 ex e limite de dois estados. Na variante rara com vida já presente, o encaixe custa exatamente 3 ex. |
| Stocky Mitts raras, vida 140 fraturada e destreza 34 proibida | Uma única linha removível. Annulment custa 2 ex e preserva vida em 1/1 resultado. |
| Iron Ring raro, resistência a fogo 41 | Mesmo ID e valor em três origens. A meta genérica aceita todas. A restrita a natural só aceita confirmação natural. |

### Conferência de estado e saldo

Nos dois casos de Well iniciados com o material, a aplicação custa 2 + 1 ex e reserva um sufixo. O saldo passa de 5 para 2 ex. O POST de prévia distingue as três escolhas. O teste retoma a peça com as ofertas gravadas, recusa substituir opções, escolher com saldo zero, usar índice 3 ou misturar lados. A confirmação custa 1 ex e deixa 1 ex. Um erro mantém a meta pendente e não libera reaplicação imediata. O sucesso replanejado exige zero passos. Os cenários com oferta já presente começam com 3 ex e pagam só 2 ex. A API usa localJobs com optimize injetado para separar o contrato HTTP do tempo de inicialização do worker.

Nas botas mágicas a política paga 2 ex no Regal. Só compra o encaixe em caso de vida suficiente. Com probabilidade estimada de 20/2.151, o desembolso esperado é 2 + 3 × 20/2.151 ≈ 2,027894 ex, e o ramo completo custa 5 ex. Com dois estados a auditoria indica limite.

### Comparação com o motor integrado

Repeti as entradas originais serializadas, incluindo o raro legado sem campo de origem, alternando a ordem das duas revisões no mesmo processo. Cada linha mostra estados avaliados e tempo mediano em ms de cinco execuções após um aquecimento, sem HTTP ou renderização. O ambiente tinha carga concorrente. As diferenças de tempo são indicativas.

| Objetivo | Spirit | Partida | Estados antes → depois | ms antes → depois |
|---|---|---|---:|---:|
| chance | livre | mágico | 40 → 40 | 52 → 37 |
| chance | livre | raro | 15 → 15 | 19 → 46 |
| chance | livre | compra | 126 → 142 | 26 → 69 |
| chance | 40 | mágico | 40 → 40 | 54 → 67 |
| chance | 40 | raro | 15 → 15 | 27 → 41 |
| chance | 40 | compra | 109 → 125 | 30 → 30 |
| cost | livre | mágico | 222 → 282 | 53 → 91 |
| cost | livre | raro | 167 → 211 | 45 → 53 |
| cost | livre | compra | 126 → 142 | 36 → 24 |
| cost | 40 | mágico | 221 → 281 | 72 → 76 |
| cost | 40 | raro | 169 → 213 | 43 → 59 |
| cost | 40 | compra | 109 → 125 | 29 → 63 |

Todos os 12 casos passaram de zero para três alternativas guiadas pelo Well. A integração final também exibe separadamente os sorteios naturais sem pesos completos. Gnawed aceita iLvl até 64, Preserved não tem esse teto e Ancient aplica corte de nível de modificador 40. Cada uma usa Sinistral Necromancy, mantém as duas linhas e pausa com um prefixo oculto. Preserved ou Ancient com Omen custam 2 ex no raro e 8,75 ex desde o mágico. Gnawed ficou sem preço neste cenário. A compra sem cotação preserva o subtotal conhecido. A distribuição de ofertas continua desconhecida e não entra no ranking. A validação usa opções sintéticas sem renovação.

## Resultado

20/20 testes passaram em tests/integration/craft-matrix.test.ts. ESLint do arquivo sem alertas. As 12 combinações do cetro usam o contrato do planejador diretamente para evitar exceder a cota HTTP de 24 planos por minuto durante a suíte. Incluem a verificação de 43,0226 ex com saldo de 44, bloqueio da sequência direcionada com saldo de 40 e 33,0226 ex em estoque. As outras oito verificações abrangem a API para arco, botas e luvas e a avaliação direta de metas para anel. A retomada da API usa o estado serializado do item. A [validação integrada](../CRAFT_VALIDATION.md) complementa esta rodada com a persistência e a migração no navegador.
