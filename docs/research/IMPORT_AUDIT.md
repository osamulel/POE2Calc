# Auditoria da importação de itens

**PoE 2 · 1.0.0 Hotfix 9 · Conquerors of Wraeclast · 14/12/2026**

O [RF06](../REQUIREMENTS.md#rf06--importação-de-item-existente) pede leitura do item copiado, correção manual e continuação do craft. A revisão também cobre a distinção entre meta individual e propriedade total de RF04, os níveis de RF05 e os nomes em português e inglês da seção 11.5.

Foram usados o [catálogo instalado](../../data/current/catalog.json), o [registro de fontes](../../data/reference/sources.json) e textos sintéticos escritos para exercitar o contrato. Não houve coleta de textos de jogadores, importação de pacotes de tradução ou validação por captura do cliente. O [vocabulário em português](../../packages/item-parser/language.ts) reúne apelidos manuais e frases reconhecidas. Os nomes ingleses e IDs do catálogo seguem como referência. A cobertura localizada é parcial.

## Falhas reproduzidas e comportamento após a correção

| Caso                                                | Resultado verificado                                                                                                                                                                                                                                                              |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Map Fragments identifica duas classes               | A base distingue Head of the King de Simulacrum. Uma classe reconhecida em português também limita as bases elegíveis.                                                                                                                                                            |
| Nome próprio de raro coincide com outra base        | A última linha de nome identifica a base. Um item mágico pode conter o nome da base entre palavras adicionais. Essas palavras não geram afixos.                                                                                                                                   |
| Shrine Sceptre e Two-Stone Ring têm variantes       | A habilidade concedida ou o implícito identificado distingue variantes. Sem evidência suficiente, a resposta tem `item: null`, as bases candidatas em `choices`, aviso e texto para revisão.                                                                                      |
| A propriedade do item informa Spirit total          | `Spirit: 140 (augmented)` não cria um prefixo. A linha explícita `40(39-44)% increased Spirit` identifica o T5 com valor 40.                                                                                                                                                      |
| Um híbrido ocupa duas linhas                        | Com cabeçalho de um prefixo, 36% de Espírito e +43 de Mana formam um único LocalIncreasedSpiritAndMana7. Com dois cabeçalhos compatíveis, são dois afixos. Sem evidência da divisão, ambas as linhas ficam em revisão.                                                            |
| Uma linha contém dano mínimo e máximo               | Todos os números e faixas devem caber no mesmo tier. Um dano de 22 a 999 falha mesmo quando o mínimo de 22 seria permitido.                                                                                                                                                       |
| Faixas em ordem decrescente, sinal e casas decimais | Uma redução de 24 em 25–23 é válida. O sinal negativo de uma linha com `-#` é verificado antes de guardar a magnitude. A vírgula decimal é aceita e o valor escalar precisa corresponder à unidade interna.                                                                       |
| Cabeçalho incompatível com o tier, lado ou valor    | O bloco inteiro fica em `unresolved`. Um cabeçalho comprovado de prefixo ou sufixo sem leitura inequívoca reserva uma posição em `unknownAffixes`. Linhas livres desconhecidas não permitem determinar o número de afixos.                                                        |
| Linha com dois-pontos ou anterior ao Item Level     | Propriedades conhecidas recebem tratamento próprio. Linhas desconhecidas continuam visíveis para revisão mesmo sem ilvl. Colagens com cabeçalhos repetidos são recusadas.                                                                                                         |
| Nível de gema confundido com requisito              | O campo de nível na seção de requisitos é separado do nível da gema.                                                                                                                                                                                                              |
| Implícito copiado com um valor concreto             | O [motor de metas](../../packages/crafting-engine/targets.ts) compara a observação com um padrão disponível na própria base, valida os limites numéricos e mantém a meta de nível da habilidade independente. Texto arbitrário e implícitos de outra variante não validam o alvo. |

O [leitor](../../packages/item-parser/index.ts) separa identificação, fratura, qualidade, encaixes, habilidade concedida, alocação, corrupção, espelhamento e santificação. Implícitos e componentes de encaixe ficam separados dos prefixos e sufixos. O [reconhecimento de modificadores](../../packages/item-parser/modifiers.ts) verifica a classe, a base, o ilvl quando informado, os lados e as faixas do texto de cada tier. A presença de uma palavra como “Enchanting” no nome próprio de um afixo não muda sua origem.

## Reprodução do caso do cetro

Uma entrada mínima para o campo de importação é a seguinte.

```text
Classe do Item: Cetros
Raridade: Mágico
Cetro Chocalhante
--------
Nível do Item: 55
+3 ao Nível de todas as Habilidades de Lacaios
```

O teste usa uma meta de pelo menos +3 níveis e outra de pelo menos 40% na linha simples de Espírito. A entrada fornece o prefixo T2 de lacaios. Ainda falta o prefixo de Espírito. Com orçamento de 1 Exalted e preço de teste de 1 para Perfect Regal Orb, o planejador encontra 21 tiers elegíveis. O peso favorável de 400 sobre 14.500 resulta em **2,75862% estimados**. O preço é uma entrada de teste. A [análise das probabilidades](NATURAL_ROLLS.md) descreve a hipótese de sorteio e as lacunas dos pesos. O grupo de lacaios já ocupado dispensa estimar o peso inicial de +3.

Há outro cenário com um cetro raro contendo +3, 40% de Espírito e 70% de dano aumentado de aliados na presença. A leitura reconhece os três prefixos e conserva a fratura indicada na linha de Espírito. Uma meta de Espírito **total** exigiria outra regra para reunir contribuições da base, da linha simples e de híbridos.

## Verificação automatizada

Execute `pnpm exec vitest run tests/integration/parse-acceptance.test.ts` para reproduzir os [testes de aceitação](../../tests/integration/parse-acceptance.test.ts). Duas verificações geram entradas a partir do catálogo local.

- Dos 2.829 registros de base, 2.791 têm nome único dentro da classe e foram identificados pelo ID. Os demais 38 pertencem a conjuntos de nomes repetidos. Sem linha diferenciadora, o teste exige a presença da variante certa na lista e proíbe escolher uma arbitrariamente.
- Para cada combinação de modificador e tier, o teste escolhe uma base elegível e substitui as faixas publicadas por seus dois extremos, repetindo esse procedimento mesmo nos valores fixos. Verifica o leitor de blocos diretamente, com a base já definida. Foram 5.598 verificações em 2.799 combinações com texto legível. Doze textos contendo `[]` não permitem criar o exemplo e ficam fora dessa verificação.
- Em 5.454 extremos foi obtido o ID esperado. Os outros 144 ficaram em revisão, com 142 colisões de AssassinCoin e dois extremos de Accuracy em que o texto de uma essência coincide com o natural. Não houve atribuição a um ID errado. A conferência não mede a precisão sobre colagens reais.
- A execução conjunta do teste de aceitação, contratos e servidor da API, regressões de revisão, identificação e serviços, Desecrated, motor e seleção de afixos naturais passou em 115 casos.

## Limites da importação

O contrato de afixos tem um único campo escalar. O parser conserva o ID e o tier de um híbrido confirmado, valida todas as parcelas e deixa o valor escalar vazio. Os valores individuais dessas parcelas não persistem no objeto de afixo. O nome de um componente encaixado também não pode ser inferido somente a partir de seu efeito.

O [editor de importação](../../apps/web/components/inputs.tsx) permite corrigir os campos e afixos reconhecidos e exige revisão quando há avisos ou linhas pendentes. Consumidores da API também precisam conferir esses campos antes de entregar o item ao planejamento. Em particular, uma linha livre desconhecida pode afetar os espaços disponíveis. Para uma base ambígua é preciso fornecer o implícito ou selecionar manualmente a variante. Sem texto avançado, a soma visual de várias contribuições pode não expor a divisão entre afixos. O texto gerado no jogo em diferentes idiomas, classes e estados especiais ainda exige amostras reais para ampliar essa cobertura.
