# Como testar o planejador

A validação usa o catálogo versionado no repositório, cenários controlados e uma aplicação local. Nenhum teste de navegador envia ordens de compra ou acessa uma conta do jogo. Os preços e o estoque definidos nos testes são exemplos, em Exalted Orbs (ex).

## Execução reproduzível

Na raiz do repositório, use Node.js 24, pnpm 11.25.0 e Python 3. Para reproduzir a verificação com PostgreSQL e Redis, configure antes os serviços de teste descritos abaixo. O [workflow](../.github/workflows/ci.yml) instala as dependências e executa a verificação em um ambiente novo.

```bash
pnpm install --frozen-lockfile
pnpm data:validate
pnpm data:weights
pnpm data:natural
pnpm data:research
pnpm data:coverage
pnpm lint
pnpm test
pnpm build
pnpm exec playwright install --with-deps chromium
pnpm test:e2e
pnpm benchmark
```

O build inclui a checagem de tipos. Para verificar apenas TypeScript, execute `pnpm typecheck`. A instalação das bibliotecas de sistema do Chromium pode exigir privilégios administrativos. Se o navegador já estiver disponível, indique seu executável em `CHROMIUM_PATH`. Fora do CI, a [configuração](../playwright.config.ts) procura também `/usr/bin/chromium`.

## Escopo das suítes

| Comando                                                                        | O que conferir                                                                                                    |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm exec vitest run tests/data tests/crafting`                               | Compatibilidade, limites de nível, grupos e proteção de afixos, encaixes, transformações e instruções calculadas. |
| `pnpm exec vitest run tests/probability tests/optimization tests/mathematical` | Normalização, cenários A/B, orçamento, ciclos, propriedades, simulação com semente e cálculos independentes.      |
| `pnpm exec vitest run tests/market tests/api`                                  | Contratos HTTP, processamento assíncrono, conversões, cache, falhas e persistência quando configurada.            |
| `pnpm exec vitest run tests/integration tests/regression`                      | Mudanças de recomendação, dados ausentes, retomada após falha e consistência entre custo, compras e item final.   |
| `pnpm exec tsx scripts/research/recipes.ts`                                    | Combinações da bancada, passivas, encaixes e qualidade de gema com os materiais em estoque.                       |
| `pnpm test:e2e`                                                                | Fluxos completos em Chromium com interface, API, planejador, execução e histórico local.                          |
| `pnpm benchmark`                                                               | Distribuição de tempos por cenário. Consulte [Desempenho](PERFORMANCE.md) para interpretar os limites do ensaio.  |

### Conferência da versão 0.2.0

`pnpm data:weights` confere o arquivo de estimativas e executa sete testes Python. `pnpm data:natural` confronta o relatório de 552 casos e percorre 1.316 bases, mantendo os controles sintéticos separados. Para investigar o caso do cetro, execute `pnpm exec vitest run tests/integration/plan-regressions.test.ts tests/mathematical/rolls.test.ts` e `pnpm test:e2e cetro.spec.ts`. O relatório de [cenários](research/SCENARIOS.md) mapeia os exemplos e os casos de seleção exigidos.

### PostgreSQL e Redis

O [teste da fila](../tests/api/redis.test.ts) precisa de `TEST_DATABASE_URL` e `TEST_REDIS_URL` simultaneamente. Sem as duas variáveis, aparece como ignorado. Use um banco descartável e uma instância de Redis isolada. O teste aplica as migrações duas vezes, insere uma revisão sintética, grava o plano, recupera-o por ID de receita e verifica cache e cancelamento. O CI usa PostgreSQL 17 e Redis 7. Veja [Banco de dados](DATABASE.md) e [Implantação](DEPLOYMENT.md) para os serviços da aplicação.

### Navegador

Quando `PLAYWRIGHT_BASE_URL` está ausente, o Playwright prepara a API na porta 3001 e a interface em `http://localhost:3000`. Fora do CI ele reutiliza serviços em execução. Com o build presente em `apps/web/.next/BUILD_ID`, inicia o servidor de produção. Sem o build, usa o de desenvolvimento. Após alterar a interface, refaça o build antes de testar a versão de produção.

A API iniciada pelo Playwright recebe `MARKET_DISABLED=1`. Nos fluxos de preços, o navegador intercepta exclusivamente a resposta de mercado para simular uma fonte sem cotações. O cálculo e o replanejamento passam pela API real e devem retornar HTTP 202 no envio. A suíte de mercado exerce o adaptador separadamente. Os casos não demonstram atualidade nem liquidez das ofertas da liga.

Para testar uma instalação de homologação já em execução, indique a URL da interface. Nesse modo, a suíte não inicia processos. A interface precisa encaminhar `/api` ao backend.

```bash
PLAYWRIGHT_BASE_URL=http://localhost:3000 pnpm test:e2e
pnpm test:e2e -g "passiva"
pnpm test:e2e -g "perda"
```

Cada caso usa contexto de navegador isolado, localidade pt-BR e fuso de São Paulo. As larguras testadas são 1.440, 390 e 360 pixels. A suíte verifica a rolagem horizontal do documento nos estados visitados. Testes completos de acessibilidade e em aparelhos físicos continuam pendentes. Em falhas, abra a imagem e o relatório da pasta indicada na saída do teste. Para examinar as ações, execute `pnpm exec playwright show-trace caminho/para/trace.zip`.

## Atualização das evidências

A [matriz de QA](../tests/integration/qa-matrix.ts) reexecuta os pares de ação e classe no Vitest. O teste compara os pares confirmados com [qa-cases.json](../tests/integration/qa-cases.json) e falha quando a evidência gravada diverge da execução. A comparação protege contra regressões e contra a divulgação de casos que deixaram de passar.

1. Execute `pnpm exec tsx tests/integration/qa-matrix.ts` para ver totais e pendências sem gravar. Identifique alterações de classe, base, acesso, regras, patch e fontes.
2. Reproduza cada mudança e revise o motivo. Um caso sem receita válida permanece em aberto. Corrija falhas de lógica e teste novamente antes de atualizar o registro.
3. Quando a mudança for legítima, execute `pnpm exec tsx tests/integration/qa-matrix.ts --write`. Revise o diff da evidência produzida e rode `pnpm exec vitest run tests/integration`.
4. Após conferir também os outros conjuntos de evidências, execute `pnpm data:coverage` e `pnpm data:validate`. Revise as [classes](ITEMS_MATRIX.md), a [origem das ações](MECHANICS_MATRIX.md) e os [resultados](VALIDATION.md). Uma classe com um único caso bem-sucedido pode ter outras operações sem cobertura.


## Evidências de serviços

Os arquivos de serviços, Catalyst e Well em [tests/crafting](../tests/crafting) conferem o consumo de estoque e a conclusão do tutorial. Após revisar dados e elegibilidade, use `pnpm exec tsx tests/crafting/services.ts --write` para regenerar apenas os casos de serviços. As opções observadas do Well e as variantes de Catalyst têm arquivos de evidência comparados pelos respectivos testes. Examine as diferenças de classe, base, estado e variante. Execute `pnpm test` e `pnpm data:coverage` antes de promover o relatório.


## Regressão de crafts com observação

A [matriz de revisão](agents/CRAFT_REVIEW.md) registra as entradas do cetro e as contas independentes. Reproduza os cenários HTTP, as restrições de origem, a busca e a migração do histórico com os comandos abaixo.

```sh
pnpm exec vitest run tests/integration/craft-matrix.test.ts tests/crafting/well-eligibility.test.ts tests/integration/origins.test.ts tests/market/acquisition.test.ts apps/web/lib/modifiers.test.ts
pnpm test:e2e
python3 scripts/icons/import_icons.py --check
python3 scripts/icons/test_icons.py
pnpm data:coverage
```

[validated-necromancy.json](../tests/integration/validated-necromancy.json) associa cada material e Omen às etapas observadas nas três classes. O teste compara os recursos e a saída oculta. Qualquer alteração do catálogo, de lado ou de instrução exige nova verificação. As distribuições das ofertas continuam fora da evidência. Consulte o [relatório integrado](CRAFT_VALIDATION.md).
