# Continuidade do POE2Calc

Objetivo do produto — descobrir em código políticas de craft para o patch ativo de Path of Exile 2, apresentar custos, compras e uma execução orientada em pt-BR. O escopo de produto e os critérios de aceite estão em docs/REQUIREMENTS.md. Leia na ordem AGENTS.md, PROGRESS.md, TASKS.md, ROADMAP.md, DECISIONS.md e os documentos técnicos da tarefa.

## Execução
Use Node 24, pnpm da raiz, Python 3 para o pipeline. Rode pnpm install --frozen-lockfile, pnpm dev, pnpm data:validate, pnpm data:weights, pnpm data:natural, pnpm data:coverage, pnpm typecheck, pnpm test, pnpm benchmark, pnpm build e pnpm test:e2e conforme a alteração. apps/web é Next App Router na porta 3000. apps/api é Fastify na 3001. apps/worker faz processamento pesado, packages/database contém migrations. Veja README.md e docs/DEPLOYMENT.md para infraestrutura. Não publique, envie credenciais ou contrate serviços sem autorização.

## Entrega no GitHub

Ao concluir cada atualização do POE2Calc, execute as verificações aplicáveis, revise as alterações e faça commit apenas dos arquivos da tarefa. Envie os commits ao GitHub com `git push` para a branch de trabalho em `origin`, salvo orientação diferente do usuário. Confirme que o commit chegou à branch remota e informe o link na resposta final. Se o envio falhar, preserve os commits locais, evite sobrescrever o histórico remoto e informe o impedimento.

## Responsabilidades
- Arquitetura coordena contratos, integração, decisões e continuidade. Dados e pesquisa conciliam duas trilhas independentes, inventário por origem e por resultado.
- Implementação do domínio em packages/domain e crafting-engine. O motor calcula opções legais sem importar UI, mercado ou persistência. Otimização e matemática mantêm os três motores numéricos. recipe-generator traduz o mesmo plano. O cliente nunca inventa resultados ou estratégias.
- Backend e infraestrutura mantêm contratos, cache, limites e migrations. Mercado responde por cotações de materiais e lacunas. UX, frontend e QA validam a jornada inteira. Revisores independentes conferem matemática, API e integração. Evite edições concorrentes no mesmo arquivo.
- TypeScript estrito, ESM, imports relativos com .js nos módulos Node. Valide entradas na fronteira. Mantenha a simulação reproduzível. Use o formatador e testes de regressão. Mantenha identificadores estáveis independentes da tradução.

## Controle de aceite

Mantenha a revisão cruzada da seção 18.2 e a situação de cada critério no [relatório de aceite](docs/ACCEPTANCE.md). Cada alteração em pesos deve conferir o vínculo entre base, conjunto, tier e revisão ativa. Uma estimativa comunitária e um valor manual permanecem separados de um efeito garantido. Para mudar o formato dos identificadores de preço, teste os níveis e a persistência do estoque.

## Novos dados e ações
1. Verifique patch, hotfixes e liga em fontes oficiais, anote data, evidência e condições de uso. Confira disponibilidade, origem, efeitos, custo, pesos e restrições com fontes independentes. Preserve conflitos e lacunas explicitamente. Modelos de linguagem e exemplos não são evidência.
2. Siga docs/PATCH_UPDATE.md. Compare snapshots antes de promover um único catálogo. Teste integridade, cobertura e rollback. Invalide caches de regras e preços após qualquer alteração relevante.
3. Para cada mecânica, registre na matriz as classes e estados, exclusões, pré-requisitos, escolhas e todas as saídas. Integre com o motor, busca, compras, tutorial, interface e auditoria. Teste casos válidos, inválidos, interação, recuperação, custo e pelo menos uma receita completa. Não converta flags de elegibilidade em pesos. Use null para desconhecidos, sem transformá-los em zero. Dados sintéticos somente em testes e benchmarks claramente marcados.
4. Para concluir, registre arquivos, evidências, resultados reproduzíveis e limites. Atualize documentação da área, PROGRESS.md, TASKS.md, CHANGELOG.md e DECISIONS.md quando pertinente. Preserve pendências e não declare cobertura integral com pares em aberto.
