# Prompt de implementação para o POE2Calc

Você é o GPT Astra responsável por coordenar a implementação no POE2Calc (Exile Forge). Use multiagentes para implementar as cinco melhorias, testar e entregar as mudanças com evidências. Comece reproduzindo o cetro. O objetivo principal é tornar o planejador confiável para crafts de diferentes classes, mecânicas e estados. O cetro é um teste de regressão obrigatório. Preserve a interface em pt-BR e os nomes oficiais em inglês disponíveis para busca.

## Contexto e preparação

Este pedido parte da revisão `00e2468`, com catálogo PoE 2 1.0.0 Hotfix 9, Conquerors of Wraeclast, Trade Softcore, em 14/12/2026. Confira o HEAD e o catálogo atuais. Registre o que já foi resolvido desde essa revisão. Se o patch mudou, preserve o caso histórico como teste com dados versionados e valide a versão ativa separadamente.

Leia [AGENTS.md](../AGENTS.md), PROGRESS.md, TASKS.md, ROADMAP.md, DECISIONS.md e [as instruções do frontend](../apps/web/AGENTS.md). Consulte os requisitos, o relatório de aceite e as referências de cada seção. Reproduza antes de corrigir. Guarde a entrada da API, o estado após cada ação, as alternativas geradas e os motivos de descarte. Use dados locais determinísticos nos testes. Registre fontes, versão, data e limites de uso dos dados externos.

## Coordenação com multiagentes

O Astra coordena as frentes, define os contratos comuns, integra as mudanças e executa o aceite final. Delegue a investigação em paralelo e divida a implementação de acordo com os arquivos afetados.

| Frente | Responsabilidade | Evidência esperada |
| --- | --- | --- |
| Mecânicas e dados | Confirmar regras, elegibilidade, interações, opções do Well e procedência dos ícones. | Matriz por patch com fontes, condições, resultados e lacunas. |
| Motor e domínio | Investigar geração, poda, equivalência de metas, contratos de afixo, estados intermediários e políticas de recuperação. | Transições e testes unitários e de integração reproduzíveis. |
| Mercado e orçamento | Investigar aquisição, identidade das ofertas, estoque, custos e impacto na comparação de rotas. | Casos de preço ausente, preço observado, oferta incompatível e recompra. |
| Interface e execução guiada | Implementar busca, rótulos de modificador, imagens, cotação e retomada da receita. | Testes de navegador com as etapas e resultados visíveis. |
| QA e revisão independente | Reproduzir o relato, conferir os cálculos e testar outras classes e famílias de craft. | Comparação independente das rotas, cobertura, falhas encontradas e testes executados. |

Se houver menos agentes disponíveis, distribua as frentes em rodadas e preserve a revisão independente. Identifique um responsável por arquivo compartilhado. Feche os contratos de estado, ação, preço e origem antes de integrar a interface. Cada agente deve devolver os arquivos alterados, comandos, resultados, suposições e pendências. O coordenador confere de ponta a ponta após juntar as mudanças.

## P0 obrigatório — Confiabilidade para outros crafts

Use o mesmo mecanismo de geração e validação para qualquer base e estado cobertos pelo catálogo. A correção do cetro deve sair das regras de classe, base, iLvl, grupos, vagas, origem permitida, proteções e estados intermediários. Exclua condicionais baseadas no nome do Rattling Sceptre, em Spirit ou na combinação exata das três metas. Quando uma mecânica tiver exceção real, registre a regra e a evidência com seu escopo.

### Onde investigar

Partindo de cada estado intermediário, rastreie separadamente a elegibilidade da ação, a geração de resultados, a avaliação das metas, os filtros de cobertura, a poda por alcançabilidade, a cotação e o limite computacional. Em `buildGraph()`, examine a seleção de bases, `prune()`, o grafo sem preços e a busca secundária que prioriza ações com estoque ou preço. Verifique em que ponto cada alternativa desaparece. Confira se o ID do estado preserva tudo que muda ações futuras, inclusive afixos, origens, vacância, proteção, opções já observadas, estoque e custo aplicável. Relacione o diagnóstico aos módulos de transição, metas e otimização. [graph.ts](../packages/crafting-engine/graph.ts) · [targets.ts](../packages/crafting-engine/targets.ts) · [optimization-engine](../packages/optimization-engine/)

### Comportamento a implementar

1. Gere ações a partir do estado da peça e das regras versionadas. Permita etapas que preparam condições para cumprir uma meta mais à frente, como mudar a raridade, liberar uma vaga, direcionar um lado ou aplicar uma linha oculta antes de revelar. Uma etapa pode ser útil mesmo que nenhuma meta mude imediatamente.
2. Use o estado real para distinguir ação ilegal, ação legal com resultado conhecido, ação legal pendente de observação, ação legal com distribuição desconhecida, rota sem cotação e busca interrompida por limite. Devolva à API e à interface o motivo verificável quando a situação afetar a decisão. Afirmações de inviabilidade exigem evidência de regra ou busca conclusiva dentro do escopo indicado.
3. Compare rotas que já podem ser avaliadas no mesmo item, patch, saldo e objetivo. Quando faltar distribuição, mantenha a alternativa legal no fluxo guiado com uma pausa de observação. Quando faltar só o preço, preserve o plano e a aquisição pendente. Preserve caminhos de recuperação legais e reavalie a partir do resultado confirmado. Impeça que ramos desconhecidos ou buscas parciais apareçam como garantia, chance zero ou prova de melhor rota.
4. Verifique consistência entre motor, API, tutorial, compras e histórico. Depois de cada clique, mostre o efeito confirmado, as metas restantes, o saldo e a próxima opção legal. Aplique o custo uma vez e preserve a situação após recarregar ou replanejar. Valide a opção observada no servidor antes de registrar o item final.

### Matriz mínima de regressão

Escolha exemplos do catálogo ativo e confirme a legalidade com fontes do patch. Documente base, iLvl, metas, peça inicial, regras e resultados esperados. Use os testes existentes como ponto de partida. [Testes de Desecration](../tests/crafting/desecration.test.ts) · [Testes de extensão de afixos](../tests/crafting/affix-extension.test.ts) · [Cenários de integração](../tests/integration/acceptance-scenarios.test.ts)

| Cenário | Regressão a detectar |
| --- | --- |
| Cetro relatado | A busca omite Desecration em metas combinadas ou confunde Spirit puro com o híbrido. |
| Outra base de arma e uma classe fora de armas, com materiais de Desecration compatíveis | A lógica depende da base, da moeda ou do afixo do exemplo. Cubra lado livre, lado bloqueado e exposição de escolha observada. |
| Botas com velocidade de movimento, vida e encaixe | A busca perde objetivos em lados diferentes, pula a preparação ou esquece uma propriedade ao recompor a rota e o orçamento. |
| Outra classe com afixo fraturado e rota de substituição ou remoção | O grafo confunde estado protegido com estado comum, recomenda ação ilegal ou perde requisito que deveria ser preservado. |
| Acessório ou outra classe cujo alvo possa vir de origens diferentes | O mesmo texto faz implicit, explicit, enchantment ou outro tipo atender indevidamente à meta restrita. |
| Mesma entrada com preço ausente, preço informado e limite de busca baixo | A API e a UI confundem preço, alcance e cobertura. O motivo de ausência da rota deve ser verificável e os resultados comparáveis devem respeitar o orçamento. |

Para cada família alterada, compare um caso pequeno de resultados enumeráveis com uma verificação independente. Exercite pelo menos dois cenários fora de cetros pela API e pelo menos um deles pela interface até a última decisão. Inclua um caso de sucesso, um de falha e retomada e um comprovadamente inválido. Mostre casos cobertos, lacunas e desempenho antes e depois com as mesmas entradas. O aceite exige evidência fora do cetro.

## 1. P0 — Incluir Desecration na busca de estratégias

### Caso relatado pelo jogador

Selecione Cetros, fixe Rattling Sceptre e configure três metas obrigatórias simultâneas.

| Meta | Critério |
| --- | --- |
| +3 to Level of all Minion Skills | Pelo menos +3. Manter esse afixo durante a rota relatada. |
| Allies in your Presence deal #% increased Damage | A linha de dano para aliados. A receita exibiu o intervalo 75–89% da Greater Essence of Command. |
| #% increased Spirit | Linha simples de Spirit. Manter separada da híbrida Spirit + Mana. |

O relato omite os mínimos exatos de dano e Spirit, o saldo e o objetivo econômico. Para reproduzir, use 75% de dano e qualquer tier elegível de Spirit puro, depois repita com mínimo de 40% de Spirit. São parâmetros de teste. Execute nos dois objetivos, com preços fixos identificados como sintéticos e com cotação da base ausente. Verifique a elegibilidade dos tiers em cada caso.

| Passo observado | O que apareceu na tela |
| --- | --- |
| 1. Compra | Rattling Sceptre mágico, iLvl 60, somente +3 Minion Skills explícito, qualidade 0%, zero encaixes, sem fratura, corrupção ou espelhamento. “Sem preço” e “100% disponível”. |
| 2. Essência | Reforjar 3 × Essence of Command em Greater Essence of Command e usá-la para tornar o cetro raro com a linha de dano. Custo exibido de 6,75 ex. |
| 3. Próximo prefixo | Omen of Sinistral Exaltation + Greater Exalted Orb, por 26,2726 ex. O jogador esperava poder usar Omen + Jawbone e revelar no Well of Souls. |

Os preços acima registram a tela original. Não os reutilize como cotações atuais. Reproduza também partindo diretamente do raro após a essência, com os dois afixos confirmados. Assim o teste do passo 3 independe da compra e da escolha automática do iLvl.

### Diagnóstico no código

Em [desecration.ts](../packages/crafting-engine/desecration.ts), `desecrate()` já trata ofertas observadas, mas só gera a aplicação inicial para uma meta obrigatória isolada `desecration=hidden`. Essa condição exclui o caso com três metas. A transição atual pressupõe vagas nos dois lados e pede ausência de Omen ativo. Confira também [o estudo da revelação](research/REVEAL.md), [o grafo](../packages/crafting-engine/graph.ts), [o pool natural](../packages/crafting-engine/natural-pool.ts) e [o gerador de receitas](../packages/recipe-generator/index.ts).

### Implementação e aceite

1. Verifique a legalidade das etapas anteriores, os grupos ocupados e o lado de cada afixo no patch. Derive as vagas do estado real. Valide a compatibilidade de cada Jawbone por classe, iLvl e nível mínimo de modificador. Mostre quais tiers de Spirit puro sobrevivem aos filtros. Não transporte chances de um cetro iLvl 81 para o iLvl 60.
2. Modele separadamente [Omen of Sinistral Necromancy](https://poe2db.tw/us/Omen_of_Sinistral_Necromancy) com Jawbone elegível e Omen of Sinistral Exaltation com Exalted Orb compatível. Confira [Ancient Jawbone](https://poe2db.tw/us/Ancient_Jawbone), [Preserved Jawbone](https://poe2db.tw/us/Preserved_Jawbone) e [Desecrated Modifiers](https://poe2db.tw/us/Desecrated_Modifiers). Valide o gatilho, o consumo e a restrição de lado de cada Omen. Registre a fonte que confirma cada regra. Não fixe uma variante de Jawbone para todas as bases.
3. Permita que a busca proponha Desecration como etapa intermediária de uma meta de afixo elegível. Verifique se a origem exigida pela meta permite essa linha. Uma meta genérica de Spirit puro deve poder aceitar uma linha revelada equivalente. Uma meta explicitamente restrita à origem natural deve respeitar a restrição. Não compare apenas o texto traduzido.
4. Gere o tutorial condicional com as pré-condições, os consumíveis e a ordem verificada. Após aplicar a Jawbone, registre a linha oculta e a vaga ocupada. Oriente o jogador até o Well of Souls e pause para registrar as três opções reais. Permita informar lado, valores e tier quando identificável. Mostre o efeito de cada escolha sobre as três metas. Só aplique a opção confirmada e conte a vaga uma vez.
5. Se aparecer apenas Spirit híbrido, Spirit abaixo do mínimo ou nenhuma opção válida, mantenha a meta pendente. Explique o resultado e ofereça recuperação legal ou replanejamento com a peça, saldo e estoque atuais. Se Omen of Abyssal Echoes for suportado, valide o momento de ativação e permita uma renovação conforme a regra confirmada. Substitua as opções anteriores e registre o consumo uma vez.
6. Mantenha a rota de Exaltation se for legal. Compare custo adicional, risco aos afixos existentes, chance por tentativa e chance dentro do saldo quando houver evidência. Para Exaltation, enumere os concorrentes, pesos, cortes de nível e fração de valores válidos por tier. Para o Well, exija dados próprios sobre geração das ofertas e renovação. Não presuma pesos naturais, equiprobabilidade, independência nem 1/3 por escolha. Direcionar o lado não garante Spirit.
7. Se a rota for legal e faltar distribuição validada, mostre-a como **alternativa guiada com chance desconhecida**, com custo conhecido até a revelação e lacunas explícitas. Permita segui-la sem inventar probabilidades para o otimizador. Restrinja a afirmação de melhor rota às opções comparáveis. Se houver bloqueio real, exiba o motivo específico. Não force Jawbone a vencer por nome de base.

**Teste decisivo** — No raro elegível do passo 2, a alternativa via Well deve estar acessível mesmo com três metas. Simule ofertas com Spirit puro suficiente, somente híbrido, valor insuficiente e ausência de Spirit. Verifique preservação de +3 e dano, custo, vaga, histórico e retomada após recarregar. Cubra também lado cheio, aplicação repetida, iLvl incompatível, item corrompido e ausência de dados. Exija sucesso apenas após confirmar o resultado que cumpre todas as metas. Preserve o fluxo antigo de meta isolada e a escolha de ofertas já visíveis.

## 2. P0 — Cotar a base preparada e incluí-la no orçamento

Leia [MARKET.md](MARKET.md), [starts.ts](../packages/crafting-engine/starts.ts), [market](../packages/market/) e a pendência FIN-002. O sistema já aceita preços manuais e ofertas. Rastreie a chave gerada por `prepared()` e `purchase()` até a cotação, o estoque, o solver, a lista de compras e o tutorial. Reproduza o caso “Sem preço” tanto antes quanto depois de informar uma cotação e recalcular.

- Diferencie base branca, base mágica preparada com +3 e item já possuído. Identifique a oferta por liga, modo, base e variante, raridade, iLvl ou intervalo compatível, afixos, valores, restrições de linhas extras, qualidade, encaixes e estados relevantes. Preserve chaves antigas quando inequívocas. Solicite reconfirmação quando a chave antiga puder representar outra peça.
- Implemente cotação automática quando existir fonte permitida com ofertas suficientemente detalhadas. Valide anúncios comparáveis, moeda, horário, tamanho da amostra e dispersão. Mostre a origem e o método de estimativa. Agregados de moedas não precificam um cetro mágico com +3. Não use sessão do jogador nem endpoints privados.
- Se faltar fonte ou oferta válida, coloque **Cotar base** na própria etapa de compra. Abra a busca permitida mais específica possível, liste os filtros que exigem conferência manual e permita colar o item da oferta, informar o preço em ex ou confirmar posse. Valide o tooltip e recalcule sem perder metas. Identifique cobertura manual e deixe registrada qualquer dependência externa pendente.
- Mostre aquisição, materiais, subtotal conhecido, custo total e gasto adicional após estoque. Uma base sem cotação mantém o total em aberto. Troque “100% disponível” por “Compra pendente” até confirmar posse ou aquisição. Separe a transição determinística após compra da disponibilidade de mercado. Uma rota incompleta deve ficar fora do ranking econômico conclusivo.
- Teste com base sintética de 10 ex e custos observados de 6,75 e 26,2726 ex. O desembolso para executar uma vez a sequência original é 43,0226 ex. Com a base em estoque é 33,0226 ex. Esses valores representam uma tentativa, sem estimar custo até o sucesso. Com saldo de 40 ex e sem estoque, a sequência completa excede o saldo. Verifique consumo único, recompra, mudança de iLvl, oferta incompatível, preço desconhecido, edição manual e persistência após recarregar.

## 3. P1 — Buscar prefixos e sufixos por fragmentos em qualquer ordem

Hoje [configure.tsx](../apps/web/components/configure.tsx) usa uma única substring contínua com `includes(fold(q))`. Revise também [natural.tsx](../apps/web/components/natural.tsx), [results.tsx](../apps/web/components/results.tsx) e os seletores de importação e correção de afixos.

- Extraia uma função compartilhada. Normalize caixa, acentos, pontuação e espaços. Preserve números e sinais relevantes para buscas como +3 e %. Divida a consulta em fragmentos e exija que **todos** apareçam em qualquer posição e ordem no mesmo candidato, inclusive no meio das palavras.
- Indexe nome oficial, tradução disponível, grupo, tags, origem e aliases confirmados. Preserve os filtros atuais de lado, classe e elegibilidade. Filtre a cada tecla. Ordene primeiro correspondência exata, depois frase contínua e fragmentos, com desempate estável. Consulta vazia restaura a lista filtrada. Não interprete a entrada como regex.
- Teste `min lev`, `lev min` e `ion skil` para Minion Skills, `dam pres all` para dano de aliados e `spir inc` para increased Spirit. Com `spir mana`, a linha híbrida deve aparecer e a pura deve sair. Com `spir xyz`, nenhuma das duas deve aparecer. Cubra acentos, espaços repetidos, colagem, exclusão de caracteres, troca de aba e navegação por teclado.

## 4. P1 — Identificar a origem e o estado de cada modificador

Revise [domain](../packages/domain/index.ts), [contratos](../packages/contracts/schema.ts), [parser](../packages/item-parser/), metas, validação de item, grafo, receitas, compras e persistência. Há suporte parcial a implícitos, fraturas e Desecration. Preserve a informação desde a leitura do tooltip até o histórico.

- Modele dimensões independentes. Identifique o tipo de linha (implícita, explícita, encantamento, efeito de encaixe ou desconhecida), o lado quando aplicável, a origem comprovada (natural, essência, Desecration etc.) e estados como fratura. Um prefixo explícito fraturado mantém os dois atributos. Separe corrupção, espelhamento e demais estados globais da peça.
- Leia texto comum e avançado em inglês e pt-BR. Use cabeçalhos, marcadores, grupos, IDs e blocos multilinha. Preserve texto bruto e valores. Uma linha ambígua deve permitir correção manual. Não deduza origem apenas pelo nome do afixo. Diferencie o valor da propriedade exibida da contribuição de cada linha.
- Mostre rótulos textuais no seletor, item importado, comparação, tutorial e histórico. Permita restringir a meta à categoria ou ao estado correto. Explique o que conta para uma meta de total e para uma meta de linha específica. Preserve as restrições ao salvar, abrir e recalcular.
- Conte somente as linhas pertinentes nos limites de prefixos e sufixos. Um híbrido multilinha ocupa a vaga correspondente uma vez. Proteja afixos fraturados conforme as regras de cada operação. Evite mesclar no grafo itens com valores iguais e estados que mudam a legalidade da próxima ação.
- Teste dois itens com o mesmo texto de bônus em origens diferentes, um explícito fraturado, um encantamento, uma runa, um híbrido, uma linha oculta e uma revelada. Confira importação, edição, serialização, avaliação de metas, ações permitidas, exibição e abertura de planos antigos com origem desconhecida.

## 5. P1 — Exibir os ícones reais dos itens do PoE 2

O [design atual](DESIGN_SYSTEM.md) descreve ilustrações por grupo. [style.css](../apps/web/app/style.css) usa `/art/boots.png` e `/art/gallery.png`. O problema verificável é que a ilustração de categoria pode representar várias bases. A autoria das imagens é irrelevante para o aceite.

- Inventarie as imagens exibidas na seleção, catálogo, comparação de bases, item importado, lista de compras, inventário, tutorial e histórico. Para cada base, moeda, essência, Omen, Jawbone e demais materiais, use o ícone correspondente ao identificador do jogo. Preserve a decoração geral da interface.
- Investigue os metadados de PoE 2 e os ícones da GGG, verificando as condições de uso e a disponibilidade por versão. Avalie PoE2DB e RePoE como referências de mapeamento. Registre a fonte autorizada, ID estável, variante, caminho de arte, patch, data e hash dos arquivos armazenados. Não dependa do nome traduzido nem presuma que um caminho de arte é uma URL pública.
- Crie uma importação reproduzível com manifesto e relatório de cobertura por classe. Reutilize ícones compartilhados quando a fonte indicar a mesma arte. Trate variantes e únicos separadamente quando necessário. Valide referências quebradas, formatos, cache e dimensões. Exiba a imagem inteira, com proporção preservada e nome acessível. Se faltar arte, use ícone neutro e nome, registre a lacuna e evite mostrar outro item.
- Verifique visualmente Rattling Sceptre, outra base de cetro, botas, as duas essências de Command, os dois Omens, Greater Exalted Orb e Jawbone. Teste desktop e celular, imagem indisponível, troca rápida de base e navegação com teclado. Entregue capturas e contagem de IDs mapeados, ausentes e ambíguos.

## Verificação final e entrega

1. Acrescente regressões unitárias, de integração e de navegador. Exercite a jornada completa pela interface e pela API, inclusive a retomada do Well, a atualização de preços, a reserva de saldo e a migração de sessões antigas. Use os testes existentes em `tests/crafting` e `tests/integration/acceptance-scenarios.test.ts` como referência.
2. Use Node 24 e o pnpm fixado pelo projeto. Rode `pnpm install --frozen-lockfile`, `pnpm data:validate`, `pnpm data:weights`, `pnpm data:natural`, `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm benchmark`, `pnpm build` e `pnpm test:e2e`. Confira `pnpm smoke http://127.0.0.1:3000` com a aplicação ativa. Regenere a cobertura após validar as novas ações. No Windows, se o Python usar outra codificação, execute a validação com `python -X utf8 scripts/validation/check.py`.
3. Atualize os documentos técnicos afetados, a matriz de cobertura, o relatório de aceite, PROGRESS.md, TASKS.md, CHANGELOG.md e DECISIONS.md conforme as mudanças. Registre fontes e pendências sobre distribuição do Well, ofertas de bases e direitos de uso das imagens.
4. Entregue um resumo por requisito com diagnóstico, arquivos alterados, evidências antes e depois, testes executados e limitações. Anexe a matriz preenchida e os resultados da revisão independente. Inclua a receita do cetro e os outros crafts verificados, com o motivo pelo qual cada rota relevante foi exibida, classificada ou descartada. Prossiga com as demais entregas se uma fonte externa bloquear parte do trabalho. Registre como pendente qualquer integração dependente de dados indisponíveis.
