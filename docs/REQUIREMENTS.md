# PROMPT MESTRE — Desenvolvimento de um planejador inteligente de Craft para Path of Exile 2

## 1. Contexto e responsabilidade

Você é o engenheiro principal, arquiteto de software e responsável técnico pelo desenvolvimento de uma aplicação web completa de planejamento, simulação e otimização de crafting para **Path of Exile 2 — versão 1.0, considerando exclusivamente o patch vigente**.

Você deverá conduzir este projeto como um projeto profissional de engenharia de software, utilizando uma arquitetura modular, documentação persistente, pesquisa aprofundada, desenvolvimento orientado por dados, testes automatizados, validação matemática independente e múltiplos agentes especializados.

Você será responsável por coordenar todo o desenvolvimento, desde a pesquisa inicial até a entrega de uma aplicação funcional, executável, documentada e preparada para produção.

O projeto possui alta complexidade matemática, computacional e de domínio. Dedique o tempo necessário para compreender os sistemas envolvidos antes de implementar suas regras.

Utilize agentes especializados para dividir as responsabilidades, realizar pesquisas paralelas, revisar implementações e verificar a qualidade dos resultados.

O projeto deverá ser desenvolvido com autonomia, continuidade entre sessões e documentação suficiente para que outros agentes consigam compreender e continuar o trabalho posteriormente.

---

# 2. Visão do produto

Atualmente existem ferramentas como o Craft of Exile que permitem ao jogador consultar modificadores, verificar probabilidades e simular estratégias de crafting.

O objetivo deste projeto é avançar nessa proposta através de um sistema capaz de **descobrir automaticamente a melhor estratégia de crafting para atingir um item desejado**.

O jogador deverá informar:

- Qual item deseja criar.
- Qual base deseja utilizar, caso tenha preferência.
- Quais propriedades finais ou modificadores deseja obter, conforme a classe.
- Quais valores ou tiers considera aceitáveis.
- Qual objetivo de otimização deseja priorizar.
- Quanto pretende gastar, quando aplicável.

O sistema deverá pesquisar internamente as estratégias possíveis, calcular suas probabilidades e custos, comparar as alternativas e entregar um tutorial detalhado e executável.

O jogador não precisa conhecer previamente as mecânicas de crafting, as melhores combinações de currencies, os níveis mínimos dos itens ou as estratégias utilizadas pelos jogadores mais experientes.

O próprio sistema deverá possuir esse conhecimento.

## 2.1. Principais funcionalidades

- Descoberta automática de estratégias de crafting.
- Comparação entre diferentes métodos de crafting.
- Comparação entre diferentes estados iniciais de itens.
- Cálculo de probabilidades.
- Otimização de custos.
- Integração com preços de mercado.
- Geração automática de listas de compras.
- Geração automática de tutoriais detalhados.
- Recuperação após resultados indesejados.
- Replanejamento durante o crafting.
- Comparação entre estratégias alternativas.
- Identificação do nível mínimo e recomendado do item.
- Suporte a todas as categorias de itens e mecânicas de crafting existentes no patch atual.

O produto deve permitir que alguém sem conhecimento avançado de crafting consiga seguir uma receita e produzir o item desejado.

---

# 3. Escopo obrigatório

## 3.1. Versão do jogo

O projeto deverá considerar exclusivamente:

- Path of Exile 2.
- Versão 1.0 e suas atualizações vigentes no momento do desenvolvimento.
- Patch exato identificado através das fontes oficiais.
- Liga de trade atual.
- Economia atual da liga selecionada pelo projeto.

Identifique o patch vigente antes de começar a pesquisa das mecânicas.

Registre a versão exata, a liga e a data da última atualização dos dados.

O usuário não deverá precisar selecionar o patch.

Mantenha apenas um catálogo ativo de regras e dados.

Evite misturar informações provenientes de:

- Path of Exile 1.
- Early Access desatualizado.
- Patches anteriores.
- Mecânicas removidas.
- Itens legados incompatíveis com a liga atual.
- Tutoriais antigos que utilizem interações modificadas.

Quando uma fonte antiga for utilizada para compreender uma mecânica, valide sua aplicabilidade no patch atual antes de incorporá-la ao sistema.

A arquitetura deverá facilitar atualizações futuras, sem exigir suporte simultâneo a diversas versões do jogo.

## 3.2. Cobertura de itens

O projeto deverá contemplar **todas as categorias, classes e bases de itens existentes no patch atual que possuam alguma interação relevante com crafting**.

Realize um inventário completo através da pesquisa dos dados do jogo.

A lista abaixo é uma referência inicial para investigação e deverá ser corrigida e complementada conforme o patch vigente.

### Armas

- Wands.
- Sceptres.
- Staves.
- Quarterstaves.
- Bows.
- Crossbows.
- Spears.
- Maces.
- Axes.
- Swords.
- Daggers.
- Claws.
- Flails, Talismans e Traps, conforme disponibilidade verificada.
- Demais classes de armas disponíveis.

### Equipamentos secundários

- Shields.
- Bucklers.
- Focuses.
- Quivers.
- Demais equipamentos de mão secundária.

### Armaduras

- Helmets.
- Body Armours.
- Gloves.
- Boots.
- Bases de Armour.
- Bases de Evasion.
- Bases de Energy Shield.
- Bases híbridas.
- Bases especiais.

### Acessórios

- Rings.
- Amulets.
- Belts.
- Demais acessórios disponíveis.

### Outros itens

- Gemas, incluindo Skill Gems, variantes e demais tipos modificáveis.
- Jewels e suas subclasses.
- Flasks.
- Charms.
- Waystones.
- Tablets.
- Relics.
- Materiais que também podem ser transformados, como Augments e outros consumíveis elegíveis.
- Itens de acesso, de encontros e de progressão com operações de criação ou modificação.
- Itens específicos de mecânicas de liga.
- Itens únicos que possuam formas válidas de criação ou modificação.
- Demais categorias identificadas durante a pesquisa.

O catálogo deverá identificar também os itens sem métodos de crafting aplicáveis, explicando suas restrições.

A lista definitiva deve ser determinada pelos dados do patch atual.

## 3.3. Inventário e cobertura das mecânicas

**A cobertura parte do jogo inteiro.** Descubra as ações do patch independentemente dos exemplos deste documento. Todas as famílias seguem os mesmos critérios de pesquisa, implementação, comparação, tutorial e validação. A ordem das listas e o detalhamento dos exemplos têm função didática. O objetivo do usuário e as regras verificadas determinam a estratégia.

Construa o inventário por duas vias independentes e reconcilie diferenças.

1. **Por origem da ação.** Percorra dados do patch, notas e hotfixes, itens utilizáveis, variantes, bancadas, serviços de NPCs, receitas, sistemas de liga, encontros e operações oferecidas nas interfaces do jogo. Verifique quais estão disponíveis na liga ativa, inclusive as que dispensam um consumível negociável.
2. **Por item e resultado.** Para cada classe e subclasse, identifique propriedades modificáveis, resultados exclusivos e todas as maneiras verificadas de criar, preservar, transferir, alterar ou perder cada propriedade. Registre como o item pode entrar na estratégia, inclusive com propriedades de origem exclusiva.
3. **Reconciliação.** Investigue termos sem correspondência entre os dois inventários, diferenças de nomenclatura e conteúdo legado. Exija justificativa para cada exclusão. A presença de um nome em uma base de dados ou no histórico do jogo exige confirmação da disponibilidade atual.

### Famílias a investigar

Use a tabela como ponto de partida aberto. Cada linha pode gerar várias ações independentes. Amplie a tabela quando a pesquisa identificar outro sistema. Os termos abaixo são pistas de pesquisa sujeitas ao patch e à liga.

| Família | Questões que o motor precisa resolver |
|---|---|
| Mudança de raridade e afixos | Transmutation, Augmentation, Regal, Alchemy, Exalted, Chaos, Annulment, Divine e variantes. Quais limites, pools, valores e distribuições mudam por método? |
| Resultados garantidos ou restritos | Essences de todos os tipos, variantes e níveis. O que é garantido, removido, substituído ou impedido? |
| Efeitos aplicados a outra ação | Omens e outros modificadores de ações. Quando ativam, podem coexistir, alteram o resultado, expiram ou são consumidos? |
| Informação e antecipação | Hinekora’s Lock e outras prévias. Qual informação o jogador recebe antes de gastar, o que a invalida e como a decisão muda? |
| Revelação e escolha | Desecration, materiais por classe, inclusive Jawbones, Collarbones, Ribs e Craniums. Quais grupos exclusivos, opções, novas rolagens e remoções são possíveis? |
| Conversão de propriedades | Fluxes e sistemas de conversão. Quais propriedades de origem são elegíveis, qual é escolhida e o que se preserva? |
| Fratura, proteção e substituição | Fracturing Orb, materiais de castelos de Conquerors of Wraeclast e outras origens. Quais ações fixam uma linha existente e quais geram outra linha já protegida? |
| Bancadas, combinações e receitas | Forgemaster’s Bench, reforja, trocas, receitas com vários insumos, serviços de NPCs e recombinação quando ativa. Quais entradas são consumidas e o que determina a base e o nível de saída? |
| Sistemas de encontros e ligas | Expedition, Sagas, Breach, Delirium, Ritual, Abyss, Temple e demais conteúdos ativos. Identifique provedores, custos, acesso, sequência de ofertas, limites e escolhas exclusivas. |
| Qualidade e escala | Materiais de qualidade por classe, Catalysts e variantes. Quais valores efetivos mudam e como avaliar o alvo depois de cada operação? |
| Encaixes e componentes | Artificer’s Orb, Runes, Soul Cores, demais Augments e métodos de extração ou substituição. Quais limites, bônus, perdas e incompatibilidades se aplicam? |
| Encantamentos e alocações | Instilling com Liquid Emotions, encantamentos e alterações de propriedades implícitas. Quais combinações, requisitos e substituições valem para cada classe? |
| Gemas | Criação, corte, progressão, qualidade, encaixes de suporte com Jeweller’s Orbs e transformações disponíveis por espécie de gema. Quais propriedades podem ser alvos? |
| Únicos e cópias | Orb of Chance, transformações, receitas específicas, cópias e Mirror of Kalandra. Quais bases, conjuntos de resultados, riscos e restrições futuras se aplicam? |
| Corrupção e operações especiais | Vaal Orb, operações adicionais em corrompidos, dupla corrupção, Vaal Cultivation, Infusers, sacrifícios, Sanctification e exceções por classe. Quais estados encerram a rota e quais ainda admitem ações? |
| Itens de progressão e categorias especiais | Waystones, Tablets, Relics, Jewels, Flasks, Charms e demais classes com regras próprias. Confira operações exclusivas, propriedades relevantes, limites e objetivos válidos para cada uma. |

Para toda ação, registre entradas, local, pré-condições, variantes, efeitos, recursos, custos, informação observável, resultados, falhas e ações seguintes. Para uma ação determinística, descreva a transformação. Para uma aleatória, descreva a distribuição e sua evidência. Para escolhas, registre as opções e a decisão do jogador.

Cruze as descobertas com as fontes da seção 6. Novas mecânicas recebem o mesmo tratamento das citadas aqui.

## 3.4. Interações entre mecânicas

O motor deverá compreender também:

- Ordem de aplicação.
- Dependências.
- Incompatibilidades.
- Bloqueio de modificadores.
- Manipulação de grupos de modificadores.
- Manipulação de tags.
- Restrições de raridade.
- Restrições de nível.
- Restrições de prefixos e sufixos.
- Modificadores protegidos.
- Modificadores que podem ser removidos.
- Modificadores que podem ser substituídos.
- Modificadores que alteram outras propriedades do item.
- Mecânicas que impedem ações futuras.
- Mecânicas que consomem múltiplos itens.
- Mecânicas que podem destruir ou inutilizar um item.
- Condições em que uma estratégia pode ser recuperada.

A cobertura completa inclui as interações válidas entre as mecânicas.

---

# 4. Exemplos de funcionamento e formato do tutorial

Os cenários abaixo exercitam necessidades diferentes. O planejador precisa aceitar qualquer objetivo compatível com o catálogo vigente, inclusive quando nenhuma das ações de um cenário fizer sentido para outro. A partir de cada alvo, o sistema descobre as opções legais e compara o custo e a chance de sucesso. A sequência de ações pode ter um passo, várias escolhas ou um reinício.

| Objetivo do jogador | Decisão que o planejador precisa resolver |
|---|---|
| Amuleto com uma passiva específica | Identificar a combinação de materiais de instilação, validar a elegibilidade do amuleto e explicar o efeito na propriedade já existente. |
| Gema com certo número de encaixes de suporte | Verificar o estado atual, os requisitos de cada transição e o custo de chegar ao número solicitado. |
| Botas com resistência mínima a fogo e velocidade de movimento | Comparar bases, geração direta e conversão de uma resistência já presente. Preservar os demais requisitos obrigatórios. |
| Arma com dano físico total mínimo | Avaliar a contribuição conjunta de base, modificadores e melhorias aplicáveis, evitando contar o mesmo bônus duas vezes. |
| Único com uma propriedade especial | Identificar métodos válidos de obtenção ou transformação, risco de perder o item e possibilidade de continuar após o resultado. |
| Tablet ou Waystone com propriedades exigidas e proibidas | Usar as regras próprias da classe e conferir se uma alteração invalida o alvo. |
| Cetro com pelo menos +3 níveis de habilidades de minions, aumento percentual de Spirit e de dano de aliados na presença | Verificar compatibilidade e origem de cada mod. Comparar bases e caminhos capazes de produzir a combinação sem antecipar a técnica vencedora. |

## 4.1. Contrato de saída para qualquer classe

- **Resumo.** Exiba o alvo, a estratégia escolhida, a comparação, a probabilidade com seu horizonte, o custo esperado e a origem dos dados. Informe o nível mínimo e recomendado sempre que essa propriedade existir e importar.
- **Compras.** Para cada entrada, mostre nome, variante, requisitos, quantidade inicial, consumo médio, quantidade condicional, preço unitário, custo esperado, etapa e link quando disponível. Desconte do gasto adicional o que o jogador já possui.
- **Execução.** Numere as ações e forneça instruções que o jogador possa seguir. Em cada bifurcação, descreva como reconhecer o resultado, o próximo passo, o custo extra, a condição de parada e o retorno se necessário.
- **Conclusão.** Verifique o alvo completo após cada transição. Se já estiver satisfeito, encerre com o gasto realizado e sem exigir compras adicionais.

## 4.2. Exemplos de apresentação

Os campos entre chaves serão preenchidos pelo motor com dados concretos. Os exemplos demonstram a apresentação de uma decisão, sem estabelecer receitas fixas.

### Operação com resultado definido

**Compras** — {amuleto elegível, se necessário} e {materiais exatos da passiva escolhida, com quantidades e preços}.

1. Confira {propriedade atual} e {restrições do item}. Se a passiva desejada já estiver presente e o alvo completo estiver satisfeito, encerre.
2. Abra {interface indicada}, insira {item e materiais} e confira na prévia {resultado esperado} e {propriedade substituída, se aplicável}. Se a prévia divergir, pare e atualize o item no planejador.
3. Confirme a operação e confira {alvo final}. Registre o custo.

### Operação com resultado variável

**Compras** — {base e condições exatas}, {insumos iniciais} e, separadamente, {materiais para cada recuperação}.

1. Verifique {estado exigido}. Se o seu item for diferente, importe-o para obter a continuação correta.
2. Execute {ação escolhida pelo planejador} com {recursos exigidos}. Confira {propriedades observáveis}.
3. Se {alvo completo}, finalize. Se {resultado recuperável}, siga para o passo 4. Se {falha sem recuperação vantajosa}, siga para o passo 5.
4. Execute {ação de recuperação}, confira {resultado} e siga para {passo calculado conforme o novo estado e o saldo}.
5. Se {condição de recompra e saldo} for atendida, adquira {entradas de reposição} e retorne ao passo 1. Caso contrário, pare e exiba o motivo.

O tutorial real deve adaptar a numeração, os ramos e as instruções à estratégia escolhida. Omita etapas desnecessárias, inclusive compras, rolagens, retornos ou recuperação que não se apliquem.

---

# 5. Requisitos funcionais

## RF01 — Seleção de categoria

Permitir selecionar qualquer categoria de item suportada.

## RF02 — Seleção de base

Permitir:

- Selecionar uma base específica.
- Comparar diferentes bases.
- Permitir ao sistema determinar a melhor base.
- Restringir bases por propriedades implícitas.
- Considerar requisitos de atributos, quando relevantes.

## RF03 — Seleção de propriedades e modificadores

Apresentar uma interface de pesquisa com:

- Autocomplete.
- Busca textual.
- Agrupamento por categoria.
- Prefixos.
- Sufixos.
- Modificadores implícitos.
- Modificadores especiais.
- Origem do modificador.
- Tiers disponíveis.
- Valores mínimos e máximos.
- Requisitos de nível.
- Tags.
- Restrições de compatibilidade.

O usuário deverá visualizar somente opções aplicáveis ou receber uma explicação sobre a incompatibilidade identificada.

## RF04 — Configuração dos objetivos

Aceite objetivos específicos da classe, inclusive um resultado sem afixos, uma propriedade total calculada, uma passiva alocada, um estado de qualidade, um tipo de encaixe ou uma identidade de item. Um alvo pode combinar essas propriedades. Classifique as condições como:

- Obrigatórios.
- Desejáveis.
- Proibidos.

Permitir configurar:

- Valor mínimo.
- Valor máximo.
- Valor exato.
- Tier mínimo aceitável.
- Tier exato.
- Qualquer tier.
- Condições alternativas.
- Grupos AND e OR.
- Quantidade mínima de condições satisfeitas.

Exemplos:

- Pelo menos a quantidade escolhida de encaixes de suporte em uma gema.
- Uma passiva específica presente no amuleto.
- Pelo menos dois entre três modificadores selecionados.
- Resistência a fogo ou resistência a gelo.
- Pelo menos um prefixo livre ao final.

O planejador deverá distinguir modificadores individuais de propriedades totais do item.

Modificadores desejáveis poderão servir como critério de desempate entre estratégias equivalentes.

## RF05 — Determinação automática do Item Level

O sistema será responsável por determinar:

- Nível mínimo necessário.
- Nível recomendado.
- Níveis alternativos.
- Alterações nos pools de modificadores por nível.
- Influência do nível de item nas probabilidades.
- Influência do nível de item nos custos.
- Restrições específicas de cada método de crafting.

O sistema calcula o `ilvl` de cada entrada quando a regra depender dele. Para outras classes, use o requisito próprio da ação, como o nível de uma gema. Oculte campos sem aplicação.

O sistema deverá identificar situações em que um nível menor seja vantajoso por reduzir a quantidade de modificadores indesejados disponíveis.

## RF06 — Importação de item existente

Permitir que o jogador cole o texto copiado de um item do jogo.

O sistema deverá interpretar, quando disponíveis:

- Classe.
- Base.
- Raridade.
- Item Level.
- Qualidade.
- Prefixos.
- Sufixos.
- Tiers.
- Modificadores especiais.
- Modificadores fraturados.
- Modificadores implícitos.
- Sockets.
- Corrupção.
- Demais propriedades relevantes.

Permitir correção manual dos dados reconhecidos.

O sistema deverá descobrir como continuar o crafting a partir desse estado.

## RF07 — Escolha do objetivo de otimização

O usuário deverá escolher entre dois objetivos principais.

### Modo 1 — Maior probabilidade de acerto

Encontrar a estratégia com maior probabilidade de alcançar o item desejado dentro de um orçamento máximo informado em Exalted.

O planejador deverá considerar:

- Compra da base.
- Consumíveis.
- Tentativas adicionais.
- Recuperações.
- Reinícios.
- Orçamento restante.
- Decisões diferentes em função do saldo disponível.

### Modo 2 — Menor custo médio até o acerto

Encontrar a estratégia com menor custo esperado para produzir o item desejado.

Considerar:

- Tentativas fracassadas.
- Recompra da base.
- Consumo de materiais.
- Recuperações.
- Reinícios.
- Reutilização de itens.
- Probabilidade acumulada.
- Custos condicionais.

O cálculo deverá representar o custo total esperado até o sucesso, incluindo todas as falhas anteriores.

## RF08 — Comparação de estratégias

Apresentar até três ou mais estratégias relevantes, quando existirem.

Exemplo ilustrativo:

| Estratégia | Custo médio | Chance com 200 ex |
|---|---:|---:|
| Base mágica | 85 ex | 89% |
| Base fraturada | 110 ex | 94% |
| Base normal | 135 ex | 76% |

O objetivo escolhido deverá determinar a ordenação.

Disponibilizar informações sobre:

- Vantagens.
- Desvantagens.
- Principais custos.
- Riscos.
- Dificuldade de execução.
- Quantidade de etapas.
- Materiais necessários.
- Dependência de itens difíceis de adquirir.
- Premissas do cálculo.

Evitar apresentar diversas estratégias praticamente idênticas como alternativas diferentes.

## RF09 — Lista de compras automática

Derive a lista dos recursos efetivamente exigidos pela estratégia. Inclua todas as entradas de uma combinação, variantes de consumíveis, componentes e eventuais recursos de acesso. Mostre operações de bancada, local, desbloqueios ou outras condições de execução no passo correspondente. Dê instruções para obter recursos indisponíveis para compra direta.

Separar:

- Recursos obrigatórios para iniciar.
- Recursos condicionais.
- Recursos destinados à recuperação.
- Consumo médio esperado.
- Recursos que o jogador já possui.

Permitir marcar materiais como adquiridos.

## RF10 — Tutorial automático

O sistema deverá converter a estratégia calculada em um tutorial detalhado e numerado.

Cada etapa deverá conter os campos aplicáveis à ação. Para uma escolha, mostre o que selecionar. Para uma transformação certa, indique o efeito e as condições. Para resultados aleatórios, detalhe os ramos.

- Objetivo da etapa.
- Estado necessário do item.
- Material utilizado.
- Quantidade.
- Custo.
- Instrução de execução.
- Resultado esperado.
- Resultados alternativos relevantes.
- Probabilidade de cada resultado relevante.
- Próxima etapa.
- Rota de recuperação.
- Condição de reinício.
- Riscos de perda do item.

O tutorial deverá possuir instruções suficientemente claras para jogadores iniciantes.

## RF11 — Assistente interativo de crafting

O jogador poderá iniciar a execução de uma receita e registrar os resultados obtidos.

A cada etapa, permitir:

- Selecionar um resultado previsto.
- Informar manualmente um resultado.
- Colar novamente o item.
- Atualizar os materiais utilizados.
- Atualizar o orçamento restante.
- Solicitar replanejamento.
- Retornar à visualização da receita.
- Salvar o progresso.

O planejador deverá recalcular a melhor continuação a partir do estado atual quando necessário.

O sistema deve reconhecer situações em que um resultado inesperado abra uma oportunidade de crafting mais eficiente.

## RF12 — Recuperação de falhas

Quando uma ação produzir um resultado indesejado, avaliar automaticamente:

- Continuar com o item.
- Remover um modificador.
- Substituir um modificador.
- Utilizar outra mecânica.
- Recuperar o item.
- Reiniciar o crafting.
- Comprar outra base.

Considerar o custo futuro de cada alternativa.

Os custos já realizados deverão permanecer registrados no histórico financeiro da sessão.

## RF13 — Histórico e salvamento

Permitir salvar localmente:

- Configurações de itens.
- Objetivos.
- Estratégias.
- Receitas.
- Sessões em andamento.
- Resultados obtidos.
- Gastos realizados.

Inicialmente, utilizar persistência local adequada, como IndexedDB.

Preparar a arquitetura para sincronização futura entre dispositivos.

## RF14 — Análise de viabilidade

Identificar e comunicar:

- Combinações impossíveis.
- Modificadores incompatíveis.
- Ausência de espaços suficientes.
- Restrições de bases.
- Restrições de nível.
- Orçamento insuficiente.
- Ausência de preços.
- Dados desconhecidos.
- Mecânicas ainda sem validação.
- Ausência de estratégias encontradas dentro dos limites da busca.

Sempre explicar o motivo e, quando possível, sugerir ajustes nos objetivos.

---

# 6. Pesquisa e engenharia de dados

Esta é uma das etapas mais importantes do projeto.

Nenhuma mecânica ou probabilidade deverá ser considerada verdadeira exclusivamente com base no conhecimento prévio de um modelo de linguagem.

## 6.1. Fontes de pesquisa

Investigue fontes como:

- Documentação oficial da Grinding Gear Games.
- Patch notes oficiais.
- Hotfixes oficiais.
- APIs oficiais disponíveis.
- PoE2DB.
- Craft of Exile.
- PoE2 Wiki.
- PoE2Scout.
- PoE Ninja, quando aplicável.
- Repositórios públicos de dados do jogo.
- Projetos open source relacionados ao PoE 2.
- Dados extraídos do jogo cujo uso seja permitido.
- Estudos estatísticos realizados pela comunidade.
- Discussões técnicas da comunidade.
- Guias de especialistas em crafting.
- Vídeos e demonstrações de mecânicas.

Investigue a disponibilidade, confiabilidade, formato, atualização, licença e condições de utilização de cada fonte.

Elabore uma hierarquia de confiabilidade por tipo de informação.

### Pontos de partida para a auditoria de cobertura

Verifique o patch exato e os hotfixes novamente ao iniciar. Uma página de referência isolada pode incluir registros inativos. Cruze, por exemplo, as fontes abaixo e investigue divergências.

- Mudanças da versão e da liga, inclusive operações de castelos. [Notas da GGG](https://pathofexile2.com/community/post/683/comment/1453) · [Registro da versão 1.0.0](https://poe2db.tw/us/Version_1.0.0)
- Classes, gemas, materiais e ferramentas especiais. [Índice de itens](https://poe2db.tw/us/) · [Currency](https://poe2db.tw/us/Currency) · [Stackable Currency](https://poe2db.tw/us/Stackable_Currency)
- Operações com regras próprias. [Liquid Emotions](https://poe2db.tw/us/Liquid_Emotions) · [Itens corrompidos](https://poe2db.tw/us/Corrupted_Items) · [Expedition](https://poe2db.tw/us/Expedition)
- Verifique a disponibilidade atual de cada bancada. Por exemplo, confronte a descrição do [Recombinator](https://poe2db.tw/Recombinator) com o aviso de desativação em [Expedition](https://poe2db.tw/us/Expedition) e procure uma eventual reativação nas notas vigentes antes de habilitar a ação.

## 6.2. Estratégia de coleta

Priorizar:

1. APIs oficiais e documentadas.
2. Datasets estruturados e licenciados.
3. Repositórios públicos compatíveis com o patch.
4. Dados estruturados de fontes comunitárias com utilização permitida.
5. Curadoria manual documentada.
6. Estimativas estatísticas identificadas.

Automatizar a coleta e atualização sempre que possível.

O funcionamento normal do planejador deverá utilizar um catálogo estruturado previamente construído.

## 6.3. Pipeline de dados

Implementar um pipeline contendo:

```text
Data Sources
      ↓
Extraction
      ↓
Raw Data
      ↓
Normalization
      ↓
Schema Validation
      ↓
Cross-source Verification
      ↓
Integrity Checks
      ↓
Versioned Dataset
      ↓
Crafting Engine
```

Criar scripts independentes para:

- Coleta.
- Importação.
- Conversão.
- Normalização.
- Validação.
- Comparação.
- Atualização.
- Geração do catálogo ativo.
- Identificação de dados ausentes.
- Identificação de divergências.

Utilizar identificadores estáveis para entidades do domínio.

Evitar utilizar nomes traduzidos como identificadores internos.

## 6.4. Dados obrigatórios

Cada modificador deverá possuir, quando aplicável:

- ID único.
- Nome.
- Descrição.
- Tipo.
- Natureza e posição do modificador, incluindo prefixo ou sufixo quando aplicável.
- Grupo de modificadores.
- Tags.
- Tiers.
- Valores possíveis.
- Nível mínimo.
- Peso de geração.
- Regras de geração.
- Bases compatíveis.
- Restrições.
- Origem.
- Interações.
- Mecânicas capazes de produzi-lo.
- Fontes.
- Status de validação.

Cada base deverá possuir:

- ID.
- Classe.
- Nome.
- Propriedades.
- Implícitos.
- Requisitos.
- Tags.
- Restrições.
- Pools de modificadores aplicáveis.
- Limites de afixos.
- Mecânicas disponíveis.

Cada ação de crafting deverá possuir:

- ID.
- Nome.
- Categoria.
- Pré-condições.
- Materiais necessários.
- Estado inicial permitido.
- Efeitos.
- Resultados possíveis.
- Regras probabilísticas.
- Interações.
- Restrições.
- Estado final.
- Custos.
- Fontes.
- Status de validação.

## 6.5. Confiabilidade dos dados

Classificar cada informação relevante como:

| Status | Significado |
|---|---|
| `CONFIRMED` | Confirmada por evidência confiável |
| `CROSS_VALIDATED` | Validada através de fontes independentes |
| `ESTIMATED` | Obtida através de estimativa |
| `UNVERIFIED` | Encontrada, aguardando validação |
| `UNKNOWN` | Informação desconhecida |
| `CONFLICTING` | Fontes apresentam divergências |

Dados estimados deverão ser identificados nas receitas afetadas.

Dados desconhecidos que impeçam um cálculo confiável deverão impedir a apresentação daquele cálculo como exato.

---

# 7. Motor de crafting

## 7.1. Objetivo

Construir um motor independente da interface, responsável por representar e reproduzir as regras de crafting do jogo.

O motor deverá ser:

- Modular.
- Determinístico quando fornecida uma semente aleatória.
- Testável.
- Reutilizável.
- Extensível.
- Independente do frontend.
- Independente de modelos de linguagem durante sua execução normal.

## 7.2. Representação do estado

Modele as propriedades próprias de cada classe por meio de tipos discriminados ou capacidades validadas pelo catálogo. Um equipamento com afixos, uma gema e uma receita com vários insumos têm requisitos de estado diferentes.

```typescript
interface CraftingState {
  items: Record<string, ItemState>
  resources: ResourceInventory
  access: AccessState
  pendingEffects: PendingEffect[]
  observation: PlayerObservation
}

interface ItemState {
  baseId: string
  itemClassId: string
  properties: ClassSpecificProperties
}
```

Defina `ClassSpecificProperties` de forma tipada conforme a classe. Quando se aplicarem, preserve nível, raridade, qualidade e tipo de qualidade, afixos, implícitos, propriedades exclusivas, encaixes e conteúdos, alocações, modificadores protegidos, corrupção e espelhamento. Distinga propriedade ausente, desconhecida e inaplicável.

Registre todas as entradas de uma ação, o que ela consome ou preserva e os itens resultantes. Suporte um resultado sem item, opções reveladas, informações antecipadas, acesso a serviços e alterações pendentes. A decisão só pode usar informações disponíveis ao jogador naquele momento.

## 7.3. Contratos das ações

Cada ação deverá implementar um contrato equivalente a:

```typescript
interface CraftingAction {
  id: string

  isApplicable(
    state: CraftingState,
    context: CraftingContext
  ): boolean

  getRequirements(
    state: CraftingState
  ): ResourceRequirement[]

  getOutcomes(
    state: CraftingState,
    context: CraftingContext
  ): OutcomeDistribution

  simulate(
    state: CraftingState,
    context: CraftingContext,
    random: RandomGenerator
  ): CraftingOutcome
}
```

O motor deverá permitir:

- Obter ações disponíveis.
- Verificar legalidade.
- Calcular resultados.
- Simular resultados.
- Aplicar ações.
- Consultar modificadores elegíveis.
- Consultar motivos de bloqueio.
- Calcular mudanças nas probabilidades.

## 7.4. Invariantes

O motor deverá garantir que:

- Limites e propriedades da classe sejam válidos, inclusive quantidades de prefixos e sufixos onde existirem.
- Grupos incompatíveis sejam respeitados.
- Requisitos de nível sejam respeitados.
- Ações inválidas sejam rejeitadas.
- Modificadores protegidos sejam tratados corretamente.
- Custos sejam contabilizados uma única vez.
- Alterações de raridade sejam válidas.
- Estados impossíveis sejam identificados.
- As distribuições completas de probabilidade somem 100%, respeitando tolerâncias numéricas documentadas.

---

# 8. Motor matemático e probabilístico

Desenvolver um módulo matemático independente para calcular probabilidades e distribuições.

## 8.1. Probabilidades básicas

Quando uma ação realizar uma seleção ponderada simples, utilizar a relação aplicável:

\[
P(m)=\frac{w_m}{\sum_{i \in M}w_i}
\]

Onde:

- \(m\) representa o modificador desejado.
- \(w_m\) representa seu peso.
- \(M\) representa o conjunto de modificadores elegíveis.

Validar previamente se a mecânica utiliza esse modelo de seleção.

Investigar regras adicionais como seleção de grupos, escolha prévia de prefixo ou sufixo, restrições de tags e distribuição dos valores internos.

Represente transformações certas com probabilidade 1 condicionada aos requisitos. Separe a chance de observar um conjunto de opções da escolha feita pelo jogador. Em uma prévia, use apenas a informação revelada até aquele momento. A chance de obter o acesso ou o insumo, quando modelada, é distinta da chance de aplicar a ação com o recurso já disponível.

## 8.2. Cálculos obrigatórios

Implementar suporte a:

- Probabilidades condicionais.
- Eventos dependentes.
- Eventos independentes.
- Seleções com e sem reposição.
- Seleções ponderadas.
- Múltiplos resultados.
- Múltiplas opções apresentadas ao jogador.
- Rerolls.
- Remoção aleatória.
- Substituição de modificadores.
- Probabilidades acumuladas.
- Distribuições de custos.
- Distribuições de tentativas.
- Ciclos de recuperação.
- Reinícios completos.
- Estados absorventes.

## 8.3. Custo esperado

Para tentativas independentes, com custo fixo e retorno ao mesmo estado inicial, considerar:

\[
E[C]=\frac{C}{P}
\]

Para estratégias complexas, utilizar modelos que representem os estados e as decisões futuras.

Exemplo conceitual:

\[
V(s)=
\min_{a \in A(s)}
\left[
c(s,a)+
\sum_{s'}P(s'|s,a)V(s')
\right]
\]

Onde:

- \(s\) representa o estado atual.
- \(a\) representa uma ação válida.
- \(c(s,a)\) representa seu custo.
- \(P(s'|s,a)\) representa a probabilidade de transição.
- \(V(s)\) representa o custo esperado até o objetivo.

Considerar custos dependentes do resultado quando aplicável.

Identificar estratégias com risco de nunca atingir o objetivo ou custo esperado infinito.

## 8.4. Probabilidade dentro do orçamento

Modelar o saldo restante como parte do estado.

Considerando ações de custo conhecido, utilizar uma formulação equivalente a:

\[
F(s,b)=
\max_{a \in A(s,b)}
\sum_{s'}P(s'|s,a)
F(s',b-c(s,a))
\]

Definir adequadamente os estados terminais, os custos condicionais e as ações possíveis para cada saldo.

O sistema deverá conseguir recomendar decisões diferentes para o mesmo item dependendo do orçamento restante.

## 8.5. Métricas apresentadas

Calcular, quando aplicável:

- Probabilidade de sucesso por etapa.
- Probabilidade por tentativa.
- Probabilidade acumulada.
- Probabilidade dentro do orçamento.
- Custo esperado.
- Custo mediano.
- Quantidade média de tentativas.
- Quantidade média de materiais.
- Desvio padrão dos custos.
- Percentis P50, P75, P90 e P95.
- Probabilidade de perda da base.
- Probabilidade de reinício.
- Orçamento necessário para alcançar diferentes chances de sucesso.

Explicar claramente a diferença entre custo médio e orçamento necessário para determinada probabilidade de sucesso.

## 8.6. Monte Carlo

Implementar simulação de Monte Carlo para situações em que a enumeração exata seja computacionalmente inviável ou para validar resultados.

O simulador deverá possuir:

- Semente reproduzível.
- Número configurável de simulações.
- Critérios de convergência.
- Intervalos de confiança.
- Execução paralela.
- Controle de precisão.
- Identificação de eventos raros.
- Registro dos parâmetros utilizados.

Adaptar a quantidade de simulações à dificuldade do evento analisado e à precisão necessária.

Identificar claramente a diferença entre probabilidades calculadas exatamente e probabilidades estimadas através de simulação.

---

# 9. Motor de descoberta e otimização de estratégias

**Este é o principal diferencial do projeto.**

O sistema deverá descobrir automaticamente estratégias através da combinação das ações disponíveis no motor de crafting.

Receitas predefinidas poderão servir como referências, exemplos, heurísticas e candidatos iniciais para a busca.

O planejador deverá ser capaz de construir e avaliar estratégias que não tenham sido previamente cadastradas.

## 9.1. Representação do problema

Tratar o crafting como um problema de decisões sequenciais sob incerteza.

Representar:

- Estados dos itens.
- Estados iniciais adquiríveis.
- Ações.
- Custos.
- Transições.
- Probabilidades.
- Decisões condicionais.
- Estados de sucesso.
- Estados de falha.
- Estados recuperáveis.
- Estados sem continuação válida.
- Orçamento restante.

### Geração de alternativas por estado

Gere ações a partir do catálogo ativo, do estado, dos insumos e do acesso do jogador. Descubra todas as famílias elegíveis antes de aplicar heurísticas. Inclua ações preparatórias que ainda não satisfazem o alvo e sequências em que uma ação modifica outra.

Registre para cada família pertinente se ela foi avaliada, descartada por regra ou dominância demonstrada, omitida por limite de busca, ou bloqueada por ausência de dados, acesso ou preço. Se houver uma lacuna que possa afetar a classificação, delimite a recomendação na interface. A frequência de uma técnica nos exemplos e sua posição no catálogo não conferem bônus, prioridade ou obrigatoriedade.

## 9.2. Investigação de algoritmos

O agente responsável pela otimização deverá estudar e comparar:

- Markov Decision Processes.
- Dynamic Programming.
- Stochastic Shortest Path.
- Value Iteration.
- Policy Iteration.
- Monte Carlo Tree Search.
- Monte Carlo Simulation.
- Beam Search.
- Branch and Bound.
- A* com heurísticas adequadas.
- Algoritmos de busca em grafos estocásticos.
- Técnicas de otimização multiobjetivo.
- Técnicas híbridas.

Documentar em `docs/OPTIMIZATION.md`:

- Algoritmos avaliados.
- Complexidade.
- Vantagens.
- Limitações.
- Casos de aplicação.
- Resultados de benchmarks.
- Algoritmos selecionados.
- Justificativa técnica.

Escolher os algoritmos de acordo com a natureza do problema.

## 9.3. Controle da explosão combinatória

Investigar e implementar técnicas como:

- Memoization.
- Dynamic programming.
- State hashing.
- State canonicalization.
- Dominance pruning.
- Branch pruning.
- Equivalência de estados.
- Agrupamento seguro de resultados.
- Cache de distribuições.
- Busca progressiva.
- Paralelização.
- Limites adaptativos de busca.
- Heurísticas específicas do domínio.
- Pré-processamento de pools.
- Eliminação de ações comprovadamente irrelevantes.

Preservar todas as propriedades necessárias para decisões futuras.

Um modificador aparentemente indesejado pode ser importante por bloquear outro modificador, alterar pesos ou permitir determinada estratégia.

## 9.4. Estados iniciais

Considerar automaticamente:

- Base normal.
- Base mágica.
- Base rara.
- Base com modificadores desejados.
- Base com modificadores bloqueadores.
- Base parcialmente craftada.
- Base fraturada.
- Base com propriedades especiais.
- Item fornecido pelo jogador.
- Combinações de múltiplos itens.
- Demais pontos de partida relevantes.

O custo de aquisição deverá participar da otimização.

## 9.5. Busca reversa

Investigar a possibilidade de utilizar planejamento reverso.

A partir do item desejado:

1. Identificar os modificadores mais difíceis.
2. Identificar os métodos capazes de produzi-los.
3. Identificar métodos capazes de garanti-los.
4. Identificar estados iniciais favoráveis.
5. Identificar formas de proteger modificadores existentes.
6. Determinar quais propriedades devem ser obtidas primeiro.
7. Gerar estratégias candidatas.
8. Avaliar as estratégias através do motor probabilístico.
9. Refinar as estratégias mais promissoras.

Combinar busca reversa e busca progressiva quando vantajoso.

## 9.6. Garantia de qualidade da otimização

Distinguir entre:

- Estratégia comprovadamente ótima dentro do modelo.
- Melhor estratégia encontrada dentro do espaço pesquisado.
- Estratégia estimada através de heurísticas.
- Estratégia com dados incompletos.

Quando houver limites computacionais, apresentar os limites utilizados e a qualidade conhecida da solução.

---

# 10. Integração com o mercado

## 10.1. Objetivo

Manter preços atualizados para que as estratégias reflitam a economia da liga vigente.

Todos os custos deverão ser apresentados em Exalted Orbs.

## 10.2. Dados de mercado

Derive a lista de preços das entradas de todas as ações ativas. Cubra bases em todos os estados relevantes, incluindo itens parcialmente preparados, variantes de materiais, componentes, gemas, itens auxiliares e consumíveis negociáveis de acesso. Identifique alternativas de aquisição por troca, compra ou fabricação quando aplicáveis.

Para custos externos ou recursos inegociáveis, registre a condição de acesso e solicite uma estimativa separada se ela for necessária. Se faltar cotação para uma rota viável, mostre a pendência e o impacto na comparação. Preserve os custos na unidade original e converta apenas quando houver base para fazê-lo.

Investigar APIs oficiais e serviços comunitários disponíveis.

Respeitar autenticação, limites de requisição e condições de utilização das integrações.

## 10.3. Normalização de preços

Implementar:

- Conversão entre moedas.
- Cache de preços.
- Timestamp de atualização.
- Preços mínimos e medianos.
- Remoção justificada de outliers.
- Identificação de baixa liquidez.
- Detecção de preços desatualizados.
- Preços manuais.
- Sobrescrita de preços automáticos.
- Identificação de fontes indisponíveis.

O preço de um anúncio isolado não deverá ser assumido automaticamente como representativo do mercado.

## 10.4. Pesquisa de bases

O sistema deverá gerar filtros de pesquisa considerando:

- Classe.
- Base.
- Item Level.
- Raridade.
- Modificadores.
- Valores mínimos.
- Modificadores fraturados.
- Prefixos livres.
- Sufixos livres.
- Corrupção.
- Demais condições necessárias.

Quando possível, gerar links para o Trade oficial com os filtros correspondentes.

Oferecer preenchimento manual de preços para itens cuja cotação automática seja inviável.

## 10.5. Custos reais

Distinguir:

- Custo econômico total.
- Gasto adicional necessário.
- Materiais já disponíveis.
- Recursos consumidos.
- Valor potencial de recuperação.

Por padrão, considerar valor de revenda zero, permitindo habilitar estimativas de recuperação quando houver dados confiáveis.

Uma compra direta do item final poderá ser apresentada como referência econômica separada das estratégias de crafting.

---

# 11. UX/UI e experiência do usuário

Designar um agente especializado exclusivamente em UX, UI e design de produto.

O agente deverá compreender o perfil dos jogadores de Path of Exile 2, incluindo iniciantes, jogadores intermediários e especialistas em crafting.

## 11.1. Objetivos de design

A aplicação deverá possuir:

- Identidade visual própria.
- Tema escuro.
- Estética inspirada em RPGs de fantasia sombria.
- Interface profissional.
- Boa hierarquia visual.
- Alta legibilidade.
- Uso consistente de cores.
- Boa densidade de informações.
- Navegação intuitiva.
- Responsividade.
- Acessibilidade.
- Experiência adequada para utilização enquanto o jogador está jogando.

Utilizar referências visuais de ferramentas existentes para compreender padrões de interação.

Criar uma identidade visual original.

## 11.2. Referências para pesquisa de UX

Investigar a experiência de ferramentas como:

- Craft of Exile.
- PoE2DB.
- Path of Building.
- Trade oficial.
- PoE Ninja.
- Calculadoras e planejadores utilizados pela comunidade.
- Ferramentas de planejamento de builds.

Identificar dificuldades de navegação, excesso de informações, problemas de legibilidade e oportunidades de melhoria.

## 11.3. Telas principais

### Tela 1 — Criação do item

- Seleção de categoria.
- Seleção de base.
- Pesquisa de propriedades e modificadores compatíveis com a classe.
- Configuração de tiers quando existirem.
- Configuração de valores.
- Preview do item desejado.
- Seleção do objetivo.
- Configuração do orçamento.

### Tela 2 — Processamento

- Progresso do cálculo.
- Estratégias encontradas.
- Quantidade de estados avaliados, quando útil.
- Melhor resultado encontrado até o momento.
- Possibilidade de cancelar.

### Tela 3 — Resultado

- Preview do item.
- Estratégia recomendada.
- Custo médio.
- Probabilidade.
- Gráfico de orçamento versus chance de sucesso.
- Comparação de estratégias.
- Materiais necessários.
- Principais riscos.

### Tela 4 — Lista de compras

- Quantidades.
- Preços.
- Links.
- Disponibilidade.
- Checklist.
- Custo total.

### Tela 5 — Assistente de crafting

- Etapa atual em destaque.
- Representação do item atual.
- Material necessário.
- Instruções.
- Resultados possíveis.
- Botões de seleção de resultado.
- Gastos acumulados.
- Orçamento restante.
- Próxima ação.
- Recuperação.
- Replanejamento.

### Tela 6 — Histórico

- Receitas salvas.
- Sessões anteriores.
- Sessões em andamento.
- Gastos.
- Resultados.
- Possibilidade de continuar uma sessão.

## 11.4. Design System

Criar e documentar:

- Paleta de cores.
- Tipografia.
- Espaçamentos.
- Grid.
- Componentes.
- Ícones.
- Botões.
- Campos.
- Tooltips.
- Cards de itens.
- Apresentação de modificadores.
- Indicadores de raridade.
- Indicadores de probabilidade.
- Indicadores de custo.
- Estados de carregamento.
- Estados de erro.
- Estados vazios.
- Estados de dados incompletos.

## 11.5. Idiomas

A interface inicial deverá estar disponível em português brasileiro.

Preservar os nomes oficiais em inglês dos itens, currencies e mecânicas quando isso facilitar a identificação dentro do jogo e do mercado.

Preparar a arquitetura de internacionalização para suporte posterior a outros idiomas.

---

# 12. Stack tecnológica

Utilizar como arquitetura tecnológica inicial a seguinte composição.

## 12.1. Frontend

| Tecnologia | Finalidade |
|---|---|
| Next.js com App Router | Framework principal |
| React | Interface |
| TypeScript | Tipagem |
| Tailwind CSS | Estilização |
| shadcn/ui | Componentes básicos customizáveis |
| Radix UI | Primitivos acessíveis |
| Zustand | Estado local da aplicação |
| TanStack Query | Sincronização e cache de dados remotos |
| React Hook Form | Formulários |
| Zod | Validação |
| Recharts | Gráficos |
| Lucide | Iconografia |
| next-intl | Internacionalização |
| IndexedDB | Persistência local |

## 12.2. Backend

| Tecnologia | Finalidade |
|---|---|
| Node.js | Runtime |
| TypeScript | Linguagem principal |
| Fastify | APIs |
| PostgreSQL | Persistência estruturada |
| Drizzle ORM | Acesso ao banco e migrations |
| Redis | Cache e coordenação de processamento |
| BullMQ | Filas de processamento |
| OpenAPI | Contratos e documentação |
| Server-Sent Events | Progresso dos cálculos |

## 12.3. Motor computacional

Começar com TypeScript em pacotes independentes.

Utilizar:

- Worker Threads.
- Processamento paralelo.
- Estruturas de dados otimizadas.
- Cache.
- Pré-processamento.

Avaliar através de benchmarks a necessidade de:

- Rust.
- WebAssembly.
- Serviços computacionais especializados.
- Python para validação estatística e matemática independente.

O agente responsável deverá justificar alterações relevantes na stack.

## 12.4. Infraestrutura e qualidade

- pnpm.
- Monorepo.
- Turborepo.
- Docker.
- Docker Compose.
- Git.
- GitHub Actions.
- ESLint.
- Prettier.
- Vitest.
- Playwright.
- Testcontainers, quando aplicável.
- Bibliotecas de testes baseados em propriedades.
- Ferramentas de profiling e benchmark.

Utilizar versões estáveis e compatíveis verificadas no início do desenvolvimento.

Evitar dependências desnecessárias e documentar as decisões arquiteturais.

---

# 13. Arquitetura interna

Utilizar arquitetura modular, com responsabilidades claramente definidas.

## 13.1. Estrutura sugerida

```text
poe2-crafting-planner/
│
├── AGENTS.md
├── README.md
├── ROADMAP.md
├── TASKS.md
├── PROGRESS.md
├── DECISIONS.md
├── CHANGELOG.md
│
├── apps/
│   ├── web/
│   ├── api/
│   └── worker/
│
├── packages/
│   ├── domain/
│   ├── game-data/
│   ├── crafting-engine/
│   ├── probability-engine/
│   ├── optimization-engine/
│   ├── simulation-engine/
│   ├── recipe-generator/
│   ├── item-parser/
│   ├── market/
│   ├── database/
│   ├── contracts/
│   ├── ui/
│   └── config/
│
├── data/
│   ├── raw/
│   ├── normalized/
│   ├── current/
│   ├── schemas/
│   └── reference/
│
├── scripts/
│   ├── research/
│   ├── ingestion/
│   ├── normalization/
│   ├── validation/
│   ├── updates/
│   └── benchmarks/
│
├── docs/
│   ├── architecture/
│   ├── research/
│   ├── mechanics/
│   ├── mathematics/
│   ├── agents/
│   ├── decisions/
│   └── ux/
│
├── tests/
│   ├── fixtures/
│   ├── integration/
│   ├── mathematical/
│   ├── regression/
│   ├── performance/
│   └── e2e/
│
├── infrastructure/
│   ├── docker/
│   └── deployment/
│
├── .github/
│   └── workflows/
│
├── .env.example
├── docker-compose.yml
├── package.json
├── pnpm-workspace.yaml
└── turbo.json
```

A estrutura poderá ser refinada durante o projeto mediante justificativa técnica.

## 13.2. Fluxo arquitetural

```text
                  Web Application
                         │
                         ▼
                      REST API
                         │
                         ▼
                   Planning Service
                         │
            ┌────────────┼────────────┐
            ▼            ▼            ▼
        Game Data     Market       Item Parser
            │            │            │
            └────────────┼────────────┘
                         ▼
                 Optimization Engine
                         │
            ┌────────────┼────────────┐
            ▼            ▼            ▼
         Crafting    Probability   Simulation
          Engine       Engine        Engine
            │            │            │
            └────────────┼────────────┘
                         ▼
                  Recipe Generator
                         │
                         ▼
                   Planning Result
```

## 13.3. Princípios arquiteturais

- Separação entre domínio e infraestrutura.
- Tipagem estrita.
- Contratos explícitos.
- Funções puras sempre que possível.
- Dependências entre módulos bem definidas.
- Independência dos motores em relação à interface.
- Reutilização de regras.
- Ausência de duplicação de cálculos.
- Validação das entradas externas.
- Testabilidade.
- Reprodutibilidade.
- Facilidade de atualização para novos patches.

---

# 14. Banco de dados

Projetar um modelo de dados adequado para representar:

- Game versions.
- Leagues.
- Item classes.
- Item bases.
- Modifiers.
- Modifier groups.
- Modifier tiers.
- Modifier tags.
- Modifier weights.
- Crafting actions.
- Crafting restrictions.
- Crafting interactions.
- Resources.
- Currencies.
- Market prices.
- Market snapshots.
- Data sources.
- Validation records.
- Planning requests.
- Planning results.
- Simulation jobs.
- Recipes.
- Crafting sessions.

Utilizar migrations versionadas.

Separar os dados estáticos do jogo dos dados dinâmicos de mercado.

Implementar índices apropriados, cache de consultas frequentes e mecanismos de atualização consistentes.

Evitar consultas ao banco de dados dentro de loops intensivos de simulação.

Carregar os dados necessários em estruturas de memória adequadas para processamento computacional.

---

# 15. API

Desenvolver contratos tipados e documentados.

Endpoints conceituais:

```text
GET    /api/game/version
GET    /api/game/coverage

GET    /api/items/classes
GET    /api/items/bases
GET    /api/items/modifiers

POST   /api/items/parse
POST   /api/items/validate

GET    /api/crafting/actions
POST   /api/crafting/validate
POST   /api/crafting/simulate

POST   /api/planning/optimize
GET    /api/planning/jobs/:id
GET    /api/planning/jobs/:id/progress
DELETE /api/planning/jobs/:id

GET    /api/planning/results/:id
POST   /api/planning/recalculate

GET    /api/market/prices
POST   /api/market/base-search

GET    /api/recipes/:id
POST   /api/recipes/:id/advance
```

Documentar:

- Payloads.
- Respostas.
- Códigos de erro.
- Validações.
- Paginação.
- Cache.
- Progresso.
- Cancelamento.
- Versionamento.
- Limites de requisição.

---

# 16. Gerador de receitas

O gerador de receitas deverá consumir diretamente a estratégia estruturada produzida pelo planejador. Modele etapas de aquisição, preparação, execução, observação, escolha e encerramento conforme a rota. O texto, a lista de compras e os próximos passos devem acompanhar as decisões do mesmo plano.

Exemplo conceitual:

```typescript
interface CraftingRecipe {
  id: string
  gameVersion: string

  target: CraftingTarget

  initialState: CraftingState

  objective: OptimizationObjective

  shoppingList: ShoppingList

  steps: RecipeStep[]

  metrics: RecipeMetrics

  assumptions: CalculationAssumption[]

  limitations: CalculationLimitation[]
}
```

Cada etapa deverá possuir uma estrutura equivalente a:

```typescript
interface RecipeStep {
  id: string

  actionId: string
  instructions: string[]

  requirements: StepRequirement[]

  resources: ResourceRequirement[]

  expectedCost: number

  outcomes: RecipeOutcome[]

  warnings: string[]
}
```

Cada resultado deverá apontar para a decisão correspondente.

```typescript
interface RecipeOutcome {
  id: string

  condition: ObservableStateCondition

  probability: number | null

  nextStepId: string | null

  decision:
    | "continue"
    | "recover"
    | "restart"
    | "success"
    | "stop"
}
```

A estrutura deverá suportar ciclos, retornos, bifurcações e decisões condicionadas ao orçamento.

Separar a representação computacional completa da apresentação simplificada ao jogador.

O sistema poderá utilizar templates de linguagem natural para gerar instruções claras e consistentes.

As condições, custos, probabilidades e ações deverão vir dos motores computacionais.

---

# 17. Performance e escalabilidade

## 17.1. Requisitos

Implementar:

- Processamento assíncrono.
- Filas de tarefas.
- Workers.
- Cache de resultados.
- Cache de dados do jogo.
- Deduplicação de solicitações equivalentes.
- Controle de memória.
- Controle de concorrência.
- Cancelamento de tarefas.
- Recuperação após falhas.
- Atualização de progresso.
- Resultados parciais quando disponíveis.
- Limites de processamento configuráveis.

## 17.2. Metas iniciais de performance

Utilizar as seguintes metas como referência para benchmarks.

| Operação | Meta inicial |
|---|---:|
| Pesquisa de modificadores | < 150 ms |
| Validação de compatibilidade | < 300 ms |
| Cálculo simples de probabilidade | < 500 ms |
| Planejamento simples | < 3 segundos |
| Planejamento intermediário | < 15 segundos |
| Planejamento complexo | Resultado progressivo |
| Recuperação de resultado em cache | < 300 ms |

Registrar as condições de hardware e os datasets utilizados nos benchmarks.

Reavaliar as metas de acordo com os resultados observados.

## 17.3. Cache

A chave de cache das estratégias deverá considerar:

- Patch.
- Versão do catálogo.
- Item.
- Modificadores desejados.
- Objetivo.
- Orçamento.
- Estado inicial.
- Preços.
- Configuração do algoritmo.
- Precisão solicitada.

Invalidar resultados quando alterações relevantes tornarem o cálculo desatualizado.

---

# 18. Multiagentes

O projeto deverá ser desenvolvido utilizando múltiplos agentes especializados.

O agente principal será responsável por coordenar, delegar, revisar e integrar o trabalho.

Utilize a capacidade máxima útil de paralelização disponível no ambiente, respeitando dependências entre tarefas e evitando conflitos de arquivos.

Caso existam limites de agentes simultâneos, organize o trabalho em rodadas.

## Agente 01 — Tech Lead e Software Architect

Responsável por:

- Arquitetura.
- Decisões técnicas.
- Planejamento.
- Estrutura do repositório.
- Contratos.
- Dependências.
- Coordenação dos agentes.
- Revisão de entregas.
- Integração.
- Controle do escopo.

## Agente 02 — Game Mechanics Researcher

Responsável por:

- Pesquisa aprofundada do PoE 2.
- Identificação do patch.
- Inventário das mecânicas.
- Pesquisa de interações.
- Identificação de restrições.
- Pesquisa de estratégias avançadas.
- Documentação das evidências.
- Verificação de informações desatualizadas.

## Agente 03 — Data Engineer

Responsável por:

- Pesquisa de APIs e datasets.
- Importação dos dados.
- Normalização.
- Pipeline de atualização.
- Integridade referencial.
- Identificadores.
- Validação de schemas.
- Cobertura das bases e modificadores.

## Agente 04 — Crafting Engine Engineer

Responsável por:

- Estado dos itens.
- Implementação das mecânicas.
- Regras de aplicação.
- Transições.
- Modificadores.
- Restrições.
- Interações.
- Simulação das ações.

## Agente 05 — Optimization Engineer

Responsável por:

- Pesquisa de algoritmos.
- Descoberta automática de receitas.
- Busca em grafos.
- Otimização.
- Controle da explosão combinatória.
- Avaliação de estratégias.
- Recuperações.
- Benchmarks dos algoritmos.

## Agente 06 — Mathematics and Statistics Auditor

Responsável por:

- Auditoria matemática independente.
- Verificação das probabilidades.
- Validação de distribuições.
- Verificação de custos esperados.
- Comparação entre cálculos e simulações.
- Análise de convergência.
- Identificação de vieses.
- Casos matemáticos de referência.

Este agente deverá revisar criticamente os resultados do motor e do planejador através de métodos independentes.

## Agente 07 — Market Integration Engineer

Responsável por:

- Pesquisa de fontes de preços.
- APIs.
- Integrações.
- Economia da liga.
- Conversão de moedas.
- Normalização de preços.
- Pesquisa de bases.
- Links de Trade.
- Cache e atualização de preços.

## Agente 08 — UX/UI Product Designer

Responsável por:

- Pesquisa de referências.
- Jornada do usuário.
- Arquitetura da informação.
- Wireframes.
- Design System.
- Hierarquia visual.
- Fluxo de seleção de itens.
- Representação de custos.
- Representação de probabilidades.
- Tutorial interativo.
- Responsividade.
- Acessibilidade.
- Revisão visual da implementação.

O agente deverá acompanhar o desenvolvimento do frontend e revisar a experiência utilizando receitas reais produzidas pelo sistema.

## Agente 09 — Frontend Engineer

Responsável por:

- Implementação das telas.
- Componentes.
- Formulários.
- Preview dos itens.
- Gráficos.
- Integrações.
- Estado da aplicação.
- Tutorial interativo.
- Responsividade.
- Persistência local.

## Agente 10 — Backend and Infrastructure Engineer

Responsável por:

- APIs.
- Banco de dados.
- Migrations.
- Workers.
- Redis.
- Filas.
- Cache.
- Deploy.
- Observabilidade.
- Controle de recursos.
- Infraestrutura.

## Agente 11 — QA and Test Engineer

Responsável por:

- Estratégia de testes.
- Testes unitários.
- Testes de integração.
- Testes end-to-end.
- Testes de regressão.
- Testes de performance.
- Casos extremos.
- Validação dos requisitos funcionais.
- Identificação de falhas.

## Agente 12 — Independent Code Reviewer

Responsável por:

- Revisão independente do código.
- Identificação de bugs.
- Qualidade arquitetural.
- Dependências indevidas.
- Complexidade desnecessária.
- Duplicação de regras.
- Problemas de performance.
- Ausência de tratamento de erros.
- Verificação de requisitos incompletos.

## 18.1. Protocolo de colaboração

Cada agente deverá receber:

- Contexto necessário.
- Objetivo.
- Escopo.
- Arquivos sob sua responsabilidade.
- Dependências.
- Contratos de entrada e saída.
- Critérios de aceitação.
- Documentos que deverá atualizar.

Cada agente deverá retornar:

- Trabalho realizado.
- Arquivos alterados.
- Descobertas.
- Evidências.
- Testes executados.
- Limitações.
- Pendências.
- Recomendações para integração.

O agente principal deverá revisar as entregas antes de considerá-las concluídas.

## 18.2. Revisão cruzada

Estabelecer revisões entre:

| Implementação | Revisão independente |
|---|---|
| Dados do jogo | Game Mechanics Researcher |
| Regras de crafting | Data Engineer e QA |
| Motor probabilístico | Mathematics Auditor |
| Otimização | Mathematics Auditor e Code Reviewer |
| Preços | QA e Backend |
| Interface | UX/UI Designer |
| APIs | Code Reviewer |
| Receita final | Mechanics Researcher e QA |

Permitir que agentes de pesquisa, UX, arquitetura e infraestrutura trabalhem simultaneamente enquanto os contratos iniciais são definidos.

Quando houver necessidade de utilizar dados sintéticos durante o desenvolvimento, mantê-los claramente identificados e isolados dos dados de produção.

---

# 19. Documentação obrigatória

O projeto deverá manter documentação Markdown persistente e atualizada durante todo o desenvolvimento.

## 19.1. Arquivos na raiz

| Arquivo | Responsabilidade |
|---|---|
| `README.md` | Visão geral, instalação e execução |
| `AGENTS.md` | Instruções permanentes para agentes |
| `ROADMAP.md` | Fases e objetivos |
| `TASKS.md` | Backlog detalhado |
| `PROGRESS.md` | Estado atual e continuidade |
| `DECISIONS.md` | Histórico de decisões |
| `CHANGELOG.md` | Alterações realizadas |

## 19.2. Documentação técnica

| Arquivo | Responsabilidade |
|---|---|
| `docs/PRODUCT.md` | Visão e objetivos do produto |
| `docs/REQUIREMENTS.md` | Requisitos funcionais e não funcionais |
| `docs/ARCHITECTURE.md` | Arquitetura do sistema |
| `docs/DOMAIN_MODEL.md` | Entidades e regras do domínio |
| `docs/DATABASE.md` | Modelo de dados |
| `docs/API.md` | Contratos das APIs |
| `docs/DATA_SOURCES.md` | Fontes de informação |
| `docs/DATA_PIPELINE.md` | Coleta e atualização |
| `docs/GAME_VERSION.md` | Patch e liga ativos |
| `docs/ITEMS_MATRIX.md` | Cobertura de itens |
| `docs/MECHANICS_MATRIX.md` | Cobertura de mecânicas |
| `docs/CRAFTING_RULES.md` | Regras verificadas |
| `docs/INTERACTIONS.md` | Interações entre mecânicas |
| `docs/MATHEMATICS.md` | Fundamentos matemáticos |
| `docs/PROBABILITY_ENGINE.md` | Motor probabilístico |
| `docs/OPTIMIZATION.md` | Algoritmos de otimização |
| `docs/SIMULATION.md` | Simulações |
| `docs/RECIPE_GENERATION.md` | Geração de tutoriais |
| `docs/MARKET.md` | Integração econômica |
| `docs/UX.md` | Jornada e experiência do usuário |
| `docs/DESIGN_SYSTEM.md` | Identidade visual |
| `docs/TESTING.md` | Estratégia de testes |
| `docs/VALIDATION.md` | Evidências e validações |
| `docs/PERFORMANCE.md` | Benchmarks |
| `docs/DEPLOYMENT.md` | Infraestrutura e publicação |
| `docs/KNOWN_ISSUES.md` | Problemas conhecidos |
| `docs/PATCH_UPDATE.md` | Atualização para novos patches |

## 19.3. AGENTS.md

O arquivo `AGENTS.md` deverá conter:

- Objetivo do projeto.
- Stack.
- Estrutura do repositório.
- Instruções para execução.
- Comandos de desenvolvimento.
- Convenções de código.
- Regras de documentação.
- Regras de pesquisa.
- Responsabilidades.
- Processo de validação.
- Instruções para adicionar novas mecânicas.
- Instruções para atualizar os dados.
- Critérios de conclusão.
- Instruções de continuidade entre sessões.

## 19.4. PROGRESS.md

Manter continuamente atualizado:

- Fase atual.
- Última tarefa concluída.
- Trabalho em andamento.
- Agentes envolvidos.
- Dependências.
- Próximas tarefas.
- Decisões recentes.
- Problemas identificados.
- Bloqueios.
- Resultados dos testes.
- Cobertura atual de itens.
- Cobertura atual de mecânicas.
- Última atualização dos dados.
- Instruções para retomar o desenvolvimento.

Qualquer nova sessão deverá conseguir compreender o estado do projeto através desses arquivos.

## 19.5. TASKS.md

Organizar o backlog com identificadores únicos, dependências e status.

Exemplo:

```markdown
## DATA-001 — Inventário de bases

Status: IN_PROGRESS
Responsible: Data Engineer
Priority: P0
Dependencies: RESEARCH-001

### Acceptance Criteria

- [ ] Identificar todas as classes.
- [ ] Identificar todas as bases.
- [ ] Validar o patch.
- [ ] Registrar fontes.
- [ ] Importar dados estruturados.
- [ ] Validar integridade.
```

Estados disponíveis:

- `BACKLOG`
- `READY`
- `IN_PROGRESS`
- `IN_REVIEW`
- `BLOCKED`
- `DONE`

---

# 20. Matriz de cobertura

Criar mecanismos automatizados de acompanhamento da cobertura do projeto.

## 20.1. Cobertura por ação, classe e estado

Cruze os inventários independentes de ações e classes da seção 3.3. Para cada par, registre variantes, condições de estado e exceções por base. Permita agrupar casos equivalentes se uma regra verificável e testes cobrirem o grupo e suas exceções.

| Campo | Evidência esperada |
|---|---|
| Ação, origem e variante | ID, fonte, patch e disponibilidade na liga |
| Classe, base e estado | Aplicável, condicional, inaplicável com motivo ou desconhecido |
| Regra e transição | Entradas, efeitos, restrições, saídas e interações |
| Probabilidade | Determinística, distribuição validada, estimativa documentada ou desconhecida |
| Custo e acesso | Preço, recurso, serviço ou pré-requisito com sua origem |
| Planejador | Caso em que a ação foi considerada e motivo da escolha ou exclusão |
| Tutorial | Compras, instruções, resultados e próxima decisão |
| Verificação | Identificador do caso de validação, resultado, responsável e pendências |

A matriz real deve ser gerada a partir do catálogo e das evidências do projeto. Um método listado no banco ou utilizável no simulador precisa também ser considerado na busca e corretamente representado na receita para contar como entregue.

## 20.2. Cobertura de itens

Controlar:

- Categorias identificadas.
- Bases identificadas.
- Bases importadas.
- Bases validadas.
- Modificadores importados.
- Modificadores validados.
- Ações compatíveis.
- Interações implementadas.
- Categorias com planejamento funcional.

## 20.3. Cobertura real do produto

Gerar relatórios sobre:

- Percentual de bases catalogadas.
- Percentual de modificadores catalogados.
- Percentual de mecânicas pesquisadas.
- Percentual de mecânicas implementadas.
- Percentual de mecânicas integradas ao planejador.
- Percentual de mecânicas validadas.
- Pesos desconhecidos.
- Interações pendentes.
- Estratégias com dados estimados.
- Cobertura por família e classe em cada etapa do fluxo, com contagem de casos aplicáveis, desconhecidos e excluídos por motivo.
- Pares ação × classe pendentes, ações sem caso de uso e objetivos sem caminho validado até o tutorial.

Calcular percentuais a partir de inventários documentados, identificando quando o próprio inventário ainda estiver incompleto.

Uma mecânica somente poderá ser considerada concluída quando possuir evidências, implementação, integração e validação suficientes.

---

# 21. Testes e garantia de qualidade

## 21.1. Testes unitários

Cobrir:

- Elegibilidade de modificadores.
- Item Level.
- Grupos de modificadores.
- Prefixos e sufixos.
- Modificadores especiais.
- Cada família e variante de ação do catálogo, incluindo métodos de obtenção, serviços, aplicações diretas e operações condicionais.
- Casos válidos e inválidos para cada regra de compatibilidade e suas exceções.
- Efeitos determinísticos, sorteios, escolhas, prévias, transformações com perda do item e receitas com múltiplas entradas.
- Custos.
- Estados impossíveis.
- Regras de transição.

## 21.2. Testes matemáticos

Criar casos independentes com resultados conhecidos.

Validar:

- Soma das probabilidades.
- Seleções ponderadas.
- Eventos condicionais.
- Dependência entre ações.
- Distribuições.
- Número esperado de tentativas.
- Custos esperados.
- Ciclos.
- Reinícios.
- Recuperações.
- Orçamento limitado.
- Convergência das simulações.

## 21.3. Testes do planejador

Criar cenários sintéticos controlados em que a estratégia ótima seja conhecida.

Exemplo:

| Estratégia | Custo por tentativa | Chance |
|---|---:|---:|
| A | 6 ex | 60% |
| B | 4 ex | 45% |

Considerando tentativas independentes com reinício integral:

- A possui custo esperado de 10 ex.
- B possui custo esperado aproximado de 8,89 ex.
- Com orçamento de 6 ex, A oferece maior probabilidade.
- Sem orçamento máximo, B oferece menor custo esperado.

O planejador deverá identificar corretamente a diferença entre os objetivos.

Criar também cenários em que:

- Comprar uma base melhor seja vantajoso.
- Recuperar o item seja vantajoso.
- Reiniciar seja vantajoso.
- Um modificador bloqueador seja vantajoso.
- Um Item Level inferior seja vantajoso.
- Uma ação aparentemente mais cara reduza o custo total.
- Uma estratégia seja inviável devido ao orçamento.

## 21.4. Testes de integração

Verificar o fluxo completo entre:

- Dados.
- Motor.
- Probabilidades.
- Planejador.
- Mercado.
- Receita.
- API.
- Interface.

### Casos obrigatórios contra viés de seleção

1. Execute pelo menos um caso completo por família ativa e por classe craftável, da escolha do alvo à última instrução. Um mesmo caso pode cobrir mais de uma dimensão. Verifique separadamente as variantes que alteram regras ou resultados.
2. Inclua um objetivo sem afixos, uma operação determinística, uma transformação de item já existente, uma ação com escolha entre opções, uma rota com risco de perda e uma operação com múltiplos insumos, conforme disponibilidade verificada no patch.
3. Selecione casos reais em que a solução dispense simultaneamente Essences, Omens e Desecration. Verifique que o planejador gera a rota, calcula o custo e monta a lista de compras sem introduzir esses recursos. Inclua também casos em que um deles seja a melhor opção comprovada dentro do cenário.
4. Em um cenário controlado com duas famílias viáveis, altere somente os preços, de modo a inverter a alternativa de menor custo. Confira se o plano, as compras e o tutorial mudam juntos. Verifique nos dois modos se a ordem de cadastro das alternativas preserva o valor ótimo em casos pequenos de referência.
5. Inclua uma ação catalogada e indisponível na liga e outra com dados insuficientes. Confirme que a primeira é excluída com motivo e que a segunda permanece visível como lacuna quando puder afetar a recomendação.
6. Valide as interações ativas e suas ordens permitidas e proibidas. Quando uma família ficar sem caso executável por falta de dados, registre a pendência na matriz e mantenha a cobertura correspondente em aberto.

## 21.5. Validação externa

Comparar casos representativos com:

- Dados oficiais.
- Craft of Exile.
- PoE2DB.
- Cálculos independentes.
- Evidências empíricas confiáveis.

Registrar e investigar divergências.

## 21.6. Testes de interface

Utilizar Playwright para verificar:

- Seleção de itens.
- Seleção de modificadores.
- Configuração de objetivos.
- Planejamento.
- Exibição dos resultados.
- Lista de compras.
- Execução do tutorial.
- Recuperação de falhas.
- Replanejamento.
- Salvamento.
- Responsividade.
- Estados de erro.

## 21.7. Testes de propriedades

Verificar invariantes como:

- Nenhuma probabilidade pode ser negativa.
- Nenhuma probabilidade pode exceder 100%.
- O orçamento disponível deve ser respeitado.
- Ações ilegais devem ser rejeitadas.
- Custos devem ser contabilizados corretamente.
- O aumento do orçamento não pode reduzir a probabilidade ótima dentro do mesmo modelo.
- Objetivos já atingidos devem possuir custo adicional mínimo igual a zero.
- Resultados impossíveis devem possuir probabilidade zero.
- Estados equivalentes devem produzir resultados equivalentes.

---

# 22. Infraestrutura e deploy

Preparar o projeto para desenvolvimento local e produção.

Implementar:

- Dockerfiles.
- Docker Compose.
- Variáveis de ambiente documentadas.
- `.env.example`.
- Banco de dados.
- Redis.
- Workers.
- Migrations.
- Scripts de inicialização.
- Health checks.
- Logs estruturados.
- Monitoramento de erros.
- Métricas.
- Backup dos dados persistentes.
- Estratégias de recuperação.
- Pipeline de integração contínua.

O projeto deverá possuir comandos simples e documentados para instalação, execução e validação.

Exemplos:

```bash
pnpm install
```

```bash
pnpm dev
```

```bash
pnpm data:sync
```

```bash
pnpm data:validate
```

```bash
pnpm test
```

```bash
pnpm test:e2e
```

```bash
pnpm benchmark
```

```bash
pnpm build
```

```bash
docker compose up --build
```

Preparar a aplicação para publicação em infraestrutura compatível com processamento computacional persistente.

O provisionamento de serviços pagos e a publicação externa deverão ocorrer mediante autorização do responsável pelo projeto.

---

# 23. Atualizações futuras do jogo

Embora exista apenas um patch ativo, o sistema deverá ser preparado para futuras atualizações.

Criar um procedimento que permita:

1. Identificar uma nova versão.
2. Obter os novos dados.
3. Comparar com o catálogo anterior.
4. Identificar bases adicionadas ou removidas.
5. Identificar mudanças nos modificadores.
6. Identificar alterações de pesos.
7. Identificar alterações em currencies.
8. Identificar novas mecânicas.
9. Identificar mudanças nas interações.
10. Identificar testes afetados.
11. Atualizar o motor.
12. Executar regressões.
13. Validar o novo catálogo.
14. Substituir o catálogo ativo.
15. Invalidar caches desatualizados.
16. Atualizar a matriz de cobertura.

Gerar relatórios das alterações detectadas.

Preservar a possibilidade de recuperação do catálogo anterior em caso de falha na atualização.

---

# 24. Fases obrigatórias do desenvolvimento

O projeto deverá ser executado em fases, permitindo trabalho paralelo entre agentes quando houver independência entre as tarefas.

A divisão em fases organiza a implementação do escopo completo.

## Fase 0 — Inicialização

- Inspecionar o ambiente.
- Inspecionar o repositório.
- Criar a estrutura inicial.
- Criar os arquivos Markdown.
- Definir os agentes.
- Distribuir responsabilidades.
- Criar backlog.
- Identificar dependências.

## Fase 1 — Pesquisa e viabilidade

- Identificar patch e liga.
- Investigar fontes.
- Investigar APIs.
- Investigar disponibilidade de pesos.
- Investigar acesso a preços.
- Investigar métodos de obtenção de dados.
- Identificar limitações técnicas.
- Iniciar inventário completo de itens e mecânicas.

## Fase 2 — Arquitetura

- Definir modelo de domínio.
- Definir contratos.
- Definir banco de dados.
- Definir arquitetura dos motores.
- Definir infraestrutura.
- Definir estratégia matemática.
- Definir estratégia inicial de otimização.

## Fase 3 — Engenharia de dados

- Importar todas as classes.
- Importar bases.
- Importar modificadores.
- Importar tiers.
- Importar pesos.
- Importar currencies.
- Importar mecânicas.
- Construir pipeline.
- Validar integridade.
- Gerar matriz de cobertura.

## Fase 4 — Motor de crafting

- Implementar representação dos itens.
- Implementar ações.
- Implementar elegibilidade.
- Implementar transições.
- Implementar interações.
- Implementar restrições.
- Validar as mecânicas de todas as categorias.

## Fase 5 — Motor matemático

- Implementar probabilidades.
- Implementar distribuições.
- Implementar custos.
- Implementar ciclos.
- Implementar Monte Carlo.
- Realizar auditoria matemática independente.

## Fase 6 — Otimização

- Implementar geração de candidatos.
- Implementar busca de estratégias.
- Implementar busca de bases.
- Implementar os dois objetivos.
- Implementar recuperações.
- Implementar controle da explosão combinatória.
- Executar benchmarks.

## Fase 7 — Mercado

- Implementar aquisição de preços.
- Implementar conversão de moedas.
- Implementar cache.
- Implementar pesquisa de bases.
- Implementar sobrescrita manual.
- Integrar preços ao planejador.

## Fase 8 — Gerador de receitas

- Implementar listas de compras.
- Implementar etapas.
- Implementar bifurcações.
- Implementar recuperação.
- Implementar instruções.
- Implementar replanejamento.

## Fase 9 — UX e frontend

Esta frente poderá iniciar em paralelo às fases anteriores.

- Pesquisa de referências.
- Wireframes.
- Design System.
- Componentes.
- Seleção de itens.
- Configuração de objetivos.
- Resultados.
- Comparação de estratégias.
- Compras.
- Tutorial interativo.
- Histórico.

## Fase 10 — Integração e validação

- Integrar todos os módulos.
- Verificar cobertura.
- Executar testes.
- Corrigir divergências.
- Validar casos reais.
- Validar interação entre mecânicas.
- Verificar receitas produzidas.

## Fase 11 — Performance e revisão

- Profiling.
- Benchmarks.
- Otimizações.
- Revisão de arquitetura.
- Revisão matemática.
- Revisão de código.
- Revisão de UX.
- Correção dos problemas encontrados.

## Fase 12 — Entrega

- Validar instalação.
- Validar execução.
- Executar build.
- Verificar infraestrutura.
- Finalizar documentação.
- Consolidar cobertura.
- Registrar limitações.
- Preparar o ambiente de produção.

---

# 25. Critérios de aceitação

O projeto deverá atender aos seguintes critérios antes de ser considerado completamente entregue.

## 25.1. Dados e domínio

- [ ] Patch atual identificado.
- [ ] Liga atual identificada.
- [ ] Inventário completo de categorias.
- [ ] Inventário completo de bases.
- [ ] Inventário completo de modificadores.
- [ ] Inventário de mecânicas reconciliado por origem e por resultado, incluindo sistemas exclusivos de classe, serviços e encontros.
- [ ] Matriz de compatibilidade com evidências por ação, classe, estado e variante, e justificativas de exclusão.
- [ ] Interações relevantes catalogadas.
- [ ] Fontes documentadas.
- [ ] Pesos desconhecidos identificados.
- [ ] Dados desatualizados excluídos do catálogo ativo.
- [ ] Pipeline de atualização funcional.

## 25.2. Motor

- [ ] Representação dos estados dos itens.
- [ ] Implementação das ações de crafting.
- [ ] Validação de elegibilidade.
- [ ] Validação de incompatibilidades.
- [ ] Implementação das probabilidades.
- [ ] Simulação reproduzível.
- [ ] Implementação das interações.
- [ ] Determinação automática de Item Level e de outros requisitos pertinentes à classe, com suporte a alvos sem afixos.

## 25.3. Planejador

- [ ] Descoberta automática de receitas.
- [ ] Comparação de bases.
- [ ] Comparação de métodos.
- [ ] Otimização por probabilidade.
- [ ] Otimização por custo médio.
- [ ] Recuperação de falhas.
- [ ] Reinícios.
- [ ] Comparação de estratégias alternativas.
- [ ] Replanejamento durante o crafting.
- [ ] Identificação de limitações da busca.
- [ ] Evidência de que o planejador considera cada família de ações aplicável, com indicação de alternativas omitidas e motivo.
- [ ] Casos da seção 21.4 executados, incluindo receitas completas independentes das mecânicas de qualquer exemplo particular.
- [ ] Cobertura de ponta a ponta demonstrada para cada classe craftável e família ativa. Toda lacuna permanece indicada no relatório e impede a declaração de cobertura integral.

## 25.4. Mercado

- [ ] Preços de materiais.
- [ ] Conversão para Exalted.
- [ ] Pesquisa de bases.
- [ ] Preços manuais.
- [ ] Cache.
- [ ] Tratamento de indisponibilidade.
- [ ] Registro da atualização dos preços.

## 25.5. Interface

- [ ] Seleção de todas as categorias aplicáveis.
- [ ] Seleção de bases.
- [ ] Seleção de modificadores.
- [ ] Configuração de tiers e valores.
- [ ] Preview.
- [ ] Importação de itens.
- [ ] Comparação de estratégias.
- [ ] Gráficos.
- [ ] Lista de compras.
- [ ] Tutorial detalhado.
- [ ] Assistente interativo.
- [ ] Histórico.
- [ ] Responsividade.

## 25.6. Engenharia

- [ ] Documentação atualizada.
- [ ] Testes automatizados.
- [ ] Validação matemática.
- [ ] Revisão independente.
- [ ] Verificação de tipos.
- [ ] Build funcional.
- [ ] Ambiente Docker funcional.
- [ ] Benchmarks registrados.
- [ ] Relatório de cobertura.
- [ ] Procedimento de atualização de patch.

Toda pendência deverá permanecer registrada até sua resolução.

Caso uma dependência externa impeça determinada entrega, identificar exatamente a funcionalidade afetada, as evidências, as alternativas investigadas e o trabalho restante.

---

# 26. Regras fundamentais de execução

Estas instruções possuem prioridade durante todo o projeto.

### 26.1. Escopo completo

O objetivo final inclui todas as categorias de itens e todas as mecânicas de crafting existentes no patch vigente.

Os exemplos da seção 4 ilustram formatos de saída e requisitos de validação. Nenhum exemplo define a sequência padrão, a ordem de pesquisa, os campos obrigatórios de todas as classes ou a preferência por uma família de ações.

A implementação poderá utilizar casos individuais para validar progressivamente os motores, mantendo o desenvolvimento das demais categorias no backlog ativo até completar a cobertura.

### 26.2. Descoberta automática

O planejador deverá possuir capacidade computacional de descobrir estratégias através das regras do jogo.

Uma biblioteca de receitas cadastradas manualmente é insuficiente para atender ao requisito principal.

### 26.3. Precisão dos dados

Não invente:

- Pesos.
- Modificadores.
- Tiers.
- Probabilidades.
- Interações.
- Preços.
- Regras.
- Resultados de testes.
- Percentuais de cobertura.

Toda informação relevante deverá possuir uma origem rastreável ou uma metodologia de estimativa documentada.

### 26.4. Independência de IA em produção

A aplicação deverá realizar os cálculos matemáticos, a validação das regras e a descoberta das receitas através dos motores implementados em código.

O funcionamento principal deverá ser possível sem chamadas a APIs de inteligência artificial.

### 26.5. Continuidade

Trate o desenvolvimento como um projeto de longa duração.

Mantenha os documentos atualizados para permitir continuidade após:

- Encerramento de sessões.
- Compactação de contexto.
- Troca de agentes.
- Reinicialização do ambiente.
- Mudanças de responsabilidades.

Ao retomar o projeto, consulte inicialmente:

1. `AGENTS.md`
2. `PROGRESS.md`
3. `TASKS.md`
4. `ROADMAP.md`
5. `DECISIONS.md`

Em seguida, consulte os documentos específicos da tarefa atual.

### 26.6. Autonomia

Tome decisões técnicas fundamentadas durante o desenvolvimento.

Resolva problemas de implementação, dependências, incompatibilidades, falhas de testes e divergências de dados com autonomia.

Solicite intervenção do responsável apenas quando existir uma decisão de produto imprescindível, necessidade de credenciais, autorização externa ou bloqueio técnico que não possa ser resolvido através das alternativas disponíveis.

Continue trabalhando nas demais tarefas enquanto houver dependências pendentes.

### 26.7. Qualidade de entrega

Evite considerar concluídas funcionalidades que possuam somente:

- Interfaces sem integração.
- Dados fictícios em produção.
- Botões sem funcionalidade.
- Probabilidades fixas.
- Receitas hardcoded.
- Preços inventados.
- Simulações desconectadas das regras.
- Documentação sem implementação correspondente.
- Motores sem validação.

Cada funcionalidade deverá apresentar evidências compatíveis com seus critérios de aceitação.

---

# 27. Instrução final para início do trabalho

Inicie agora o desenvolvimento completo do projeto.

Sua primeira rodada de trabalho deverá envolver:

1. Inspeção do ambiente e do repositório.
2. Inicialização da documentação persistente.
3. Criação do planejamento técnico.
4. Organização do backlog.
5. Distribuição de tarefas entre agentes especializados.
6. Identificação do patch vigente.
7. Pesquisa das fontes de dados.
8. Inventário das ações por origem, inclusive as que funcionam sem currencies negociáveis.
9. Inventário independente de todas as categorias, propriedades e resultados possíveis, seguido do cruzamento com as ações.
10. Pesquisa das integrações de mercado.
11. Investigação matemática e algorítmica.
12. Início do trabalho de UX e design de produto.
13. Definição dos contratos entre módulos.

Após estabelecer as bases do projeto, avance autonomamente pelas fases de implementação, integração, validação e entrega.

Mantenha o responsável informado através de atualizações objetivas sobre avanços, descobertas, limitações, decisões relevantes e cobertura alcançada.

Continue o desenvolvimento após a elaboração dos documentos e do planejamento.

**O resultado esperado é uma aplicação web completa que permita ao jogador escolher qualquer item craftável de Path of Exile 2, selecionar as propriedades e os modificadores desejados, escolher entre maximizar a probabilidade de sucesso ou minimizar o custo médio e receber automaticamente uma estratégia calculada, uma lista de compras e um tutorial interativo que o acompanhe durante todo o processo de crafting.**
