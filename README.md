# POE2Calc · Exile Forge

Planejador de craft de **Path of Exile 2** em português brasileiro. Você define o resultado, traz um item ou compara bases e escolhe entre minimizar o custo adicional médio até o acerto e maximizar a chance de sucesso com um saldo em Exalted Orbs. O motor constrói um grafo de estados, compara políticas e deriva dele a lista de compras e o tutorial. A execução dispensa serviços de IA.

**Versão 0.2.0, cobertura parcial.** A [verificação do patch](docs/GAME_VERSION.md) de 14/12/2026 identificou **1.0.0 Hotfix 9** e **Conquerors of Wraeclast**, liga de comércio. Há 56 categorias, 2.829 bases e recursos, 1.100 famílias de modificadores por conjunto de elegibilidade e 865 registros de ação. A [matriz](docs/ITEMS_MATRIX.md) registra cenários verificados de ponta a ponta em 488 ações. O total de mecânicas do jogo permanece em investigação. Confira os [limites de uso](docs/KNOWN_ISSUES.md) antes de gastar recursos.

[Auditoria dos 63 critérios](docs/ACCEPTANCE.md) · [Reproduzir o cetro](#reproduzir-o-cetro) · [Testar no navegador com GitHub Codespaces](#testar-no-navegador-com-github-codespaces) · [Rodar localmente](#rodar-localmente) · [Primeiro cálculo](#primeiro-cálculo)

![Criação de um objetivo no Exile Forge](docs/ux/planejador.png)

[Visualização em celular](docs/ux/celular.png) · [Guia do produto](docs/PRODUCT.md) · [Requisitos originais](docs/REQUIREMENTS.md) · [Estado do projeto](PROGRESS.md)

## Testar no navegador com GitHub Codespaces

1. Entre no GitHub com acesso a este repositório. Se recebeu um convite, aceite-o antes. Abra [um novo Codespace](https://codespaces.new/osamulel/POE2Calc) na branch `main`. Confira a conta de cobrança e a franquia de uso antes de criar o ambiente.
2. No terminal do Codespace, execute o bloco abaixo. A primeira compilação pode levar alguns minutos.

```sh
nvm install 24
npm install -g pnpm@11.25.0
pnpm install --frozen-lockfile
pnpm build && pnpm start
```

3. Na aba **Ports** ou **Portas**, abra a porta **3000** pelo ícone de globo. Mantenha a visibilidade privada. O servidor da aplicação encaminha as requisições à API na porta 3001 internamente. Siga o [primeiro cálculo](#primeiro-cálculo).
4. Ao terminar, pare o ambiente em [Meus Codespaces](https://github.com/codespaces). Exclua-o se não for mais utilizá-lo. O uso e o armazenamento podem gerar cobrança além da franquia. Se o Codespaces estiver desabilitado, siga a instalação local.

## Rodar localmente

Use Node.js 24 atualizado, pnpm 11.25.0 e Python 3.10+ para o catálogo. Se faltar o pnpm, instale com `npm install -g pnpm@11.25.0`. Execute a partir da raiz do repositório.

```sh
pnpm install --frozen-lockfile
pnpm data:validate
pnpm dev
```

Acesse [localhost na porta 3000](http://localhost:3000). O Next encaminha a API para a porta 3001. O catálogo acompanha a aplicação. Sem banco e fila configurados, os cálculos rodam em threads locais e os resultados temporários ficam em memória. Os planos salvos, preços manuais e inventário persistem no IndexedDB do navegador. A rede é opcional para calcular. Use `MARKET_DISABLED=1 pnpm dev` para desligar as consultas de preços.

## Primeiro cálculo

1. Abra o planejador com as **Ornate Greaves**. A configuração inicial pede pelo menos 30% de velocidade de movimento, 30 de vida e um encaixe. Mude os alvos ou a base à vontade.
2. Escolha o objetivo e pressione **Calcular estratégia**. Uma prévia pode pedir a cotação da base mágica preparada. Confira os filtros do Trade e informe o valor da oferta na liga, ou registre a peça compatível em **Já tenho materiais**. Clique em **Recalcular**.
3. Compare os custos, a chance no saldo e as limitações da busca. Confira o que já tem na lista de compras. No tutorial registre o gasto efetivo e o resultado de cada etapa. Se a peça divergir, importe o novo texto e confirme o saldo. **Histórico** recupera a sessão.
4. Para experimentar uma operação sem buscar preços, importe o texto abaixo. Selecione **Encaixes de suporte** com mínimo 3 e registre uma unidade de Lesser Jeweller's Orb em **Inventário** caso já possua o recurso. O gasto adicional calculado nesse cenário é zero. Remova a unidade após o teste se estiver apenas experimentando.

```text
Item Class: Skill Gems
Rarity: Gem
Ice Nova
--------
Level: 1
Sockets: 2
```

O projeto lê rótulos em inglês e parte dos rótulos em português. Prefira nomes de bases em inglês. Confira os campos e corrija linhas ambíguas manualmente. O programa não acessa a sua conta, não compra itens e não controla o cliente do jogo.

## Usar imagens e observações locais

- Em **Configurar imagens dos itens**, habilite o PoE2DB para ver cetros e outras bases em uso pessoal. As imagens oficiais dos materiais vêm habilitadas. Veja a [cobertura](docs/ICONS.md).
- Na compra gerada, abra **Cotar base → Importar anúncios**. Cole pelo menos três ofertas comparáveis de vendedores distintos ou cole um [JSON de anúncios](docs/MARKET.md#configuração-e-formato). Confira a mediana e aplique ao plano. A cotação automática durante a busca requer `BASE_LISTINGS_URL` com um feed HTTPS autorizado.
- Em **Well of Souls**, registre as três opções da primeira revelação, inclusive em tentativas sem acerto. A coleta é opcional e fica no navegador. Com 30 trios comparáveis aparece a estimativa de completar a meta. **Amostra e arquivos do Well** permite baixar, avaliar um JSON ou apagar os registros locais daquela base, nível e ação. Veja as [restrições da amostra](docs/research/REVEAL.md#contrato-seleção-e-incerteza).

## Reproduzir o cetro

Para o Rattling Sceptre iLvl 60 com +3, dano dos aliados e Spirit puro, consulte a [receita com três metas](docs/CRAFT_VALIDATION.md). Ela inclui o custo da base, a comparação com Exaltation e a decisão no Well of Souls. O exemplo abaixo mantém a regressão original de duas metas.

1. Selecione **Cetros** e **Comparar bases**. Adicione a linha natural **to Level of all Minion Skills** com mínimo 3 e a linha simples **increased Spirit** com mínimo 40. A linha que inclui Mana é um híbrido diferente. Mantenha **Menor custo médio**, informe 200 ex e calcule.
2. Sem preços, compare as prévias. O **Aromatic Sceptre** mágico de iLvl 59 com apenas +3 já presente permite usar **Perfect Regal Orb**. No modelo comunitário, o afixo de Espírito atende em 400 de 13.800 unidades de peso, cerca de **2,90% na primeira peça**. Em média, são 34,5 tentativas caso sempre seja possível recomprar nas mesmas condições.
3. Para testar a recuperação, fixe **Rattling Sceptre**, abra **Rolagens naturais**, informe iLvl 55 e marque **Avaliar recuperação**. Compare a aplicação isolada de Perfect Regal (2,76%) com os ramos que podem aproveitar a base rara antes de recomeçar. A prévia com recuperação chega a **12,46% na primeira peça**. O plano pode mudar com os preços.
4. Confirme no Trade a base, o nível, os afixos e o preço. Complete as cotações ou o estoque e recalcule. A chance com o saldo considera as tentativas possíveis. No tutorial, escolha a linha que saiu de fato. Uma falha pode deixar uma peça aproveitável.

Os pesos do próprio +3 continuam desconhecidos. O custo da base preparada inclui essa linha. Consulte a [origem das estimativas](docs/research/WEIGHTS_DATA.md) e a [conferência independente](docs/agents/MECHANICS_REVIEW.md). O mesmo motor foi exercitado em [1.316 bases com afixos naturais](docs/research/NATURAL_COVERAGE.md). As chances dependem dos concorrentes disponíveis em cada estado.

## Build e serviços

```sh
pnpm build
pnpm start
```

Para testar a compilação em outra janela do terminal, use `pnpm smoke http://localhost:3000`. Para executar o conjunto com PostgreSQL, Redis, BullMQ, migrações e worker, libere a porta 3000 e use `./infrastructure/deployment/start.sh`. O script cria uma senha local se ainda não existe arquivo de ambiente. Consulte [operação, backup e recuperação](docs/DEPLOYMENT.md) e [.env.example](.env.example). O projeto inclui um fluxo de integração contínua em [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Verificar o projeto

| Comando | Escopo |
|---|---|
| `pnpm typecheck` e `pnpm lint` | Tipos e análise estática |
| `pnpm data:validate` | Patch, liga, exclusões, restrições, tiers e integridade |
| `pnpm data:weights` | Valida a tabela comunitária e os testes de comparação de revisões |
| `pnpm data:natural` | Confere variantes e tentativas por classe, com controles sintéticos separados |
| `pnpm data:research` | Auditoria das fontes locais e 1.052 receitas de referência |
| `pnpm data:coverage` | Regenera o relatório e a matriz em CSV |
| `pnpm test` | Regras, contratos, otimização, simulação, auditorias e integrações |
| `pnpm exec playwright install chromium` e `pnpm test:e2e` | Testes em Chromium com servidor local |
| `pnpm benchmark` | Medições reproduzíveis dos motores |
| `pnpm market:audit` | Consulta a fonte externa para medir cotações e lacunas |
| `pnpm data:sync` | Obtém e confere os arquivos de origem para comparação antes da promoção |

Os testes de serviços externos exigem instâncias isoladas e as variáveis `TEST_DATABASE_URL` e `TEST_REDIS_URL`. Veja [testes](docs/TESTING.md), [validação](docs/VALIDATION.md), [desempenho](docs/PERFORMANCE.md) e [atualização de patch](docs/PATCH_UPDATE.md).

## Organização

- [Arquitetura](docs/ARCHITECTURE.md), [API](docs/API.md), [banco](docs/DATABASE.md) e [domínio](docs/DOMAIN_MODEL.md) descrevem os aplicativos em `apps/` e as bibliotecas em `packages/`.
- [Fontes](docs/DATA_SOURCES.md), [ingestão](docs/DATA_PIPELINE.md), [mecânicas](docs/MECHANICS_MATRIX.md), [regras](docs/CRAFTING_RULES.md) e [interações](docs/INTERACTIONS.md) ligam os arquivos de `data/` e `scripts/` às decisões do motor.
- [Matemática](docs/MATHEMATICS.md), [probabilidade](docs/PROBABILITY_ENGINE.md), [otimização](docs/OPTIMIZATION.md), [simulação](docs/SIMULATION.md), [mercado](docs/MARKET.md) e [receitas](docs/RECIPE_GENERATION.md) explicam os cálculos e seus limites.
- [Experiência de uso](docs/UX.md) e [design](docs/DESIGN_SYSTEM.md) descrevem a interface. A arte original das categorias é ilustrativa.
- Para contribuir ou continuar o trabalho, comece por [AGENTS.md](AGENTS.md), [PROGRESS.md](PROGRESS.md), [TASKS.md](TASKS.md), [ROADMAP.md](ROADMAP.md) e [DECISIONS.md](DECISIONS.md). Consulte também o [histórico de mudanças](CHANGELOG.md).

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
