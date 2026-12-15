# Operação e implantação

## Rodar sem serviços externos

Use Node 24 atualizado com suporte a `--use-env-proxy`, pnpm 11.25.0 e Python 3 para os scripts do catálogo. Na raiz execute `pnpm install --frozen-lockfile`, `pnpm data:validate` e `pnpm dev`. Acesse [a interface local](http://127.0.0.1:3000). A API usa a porta 3001. O frontend encaminha `/api/*` para `API_ORIGIN`. Para o build local use `pnpm build` e `pnpm start`. A execução direta dos aplicativos usa as variáveis exportadas pelo shell.

Sem URLs de serviços, a fila e os resultados temporários ficam em memória, com cálculo em threads dedicadas. O catálogo acompanha o projeto. `MARKET_DISABLED=1 pnpm dev` desativa inclusive a fonte externa de cotações. Com a rede desativada, informe manualmente os preços necessários para a rota.

## Rodar o conjunto completo

São necessários Docker com BuildKit e Compose v2 recente. Em Linux ou macOS execute na raiz do projeto.

```bash
./infrastructure/deployment/start.sh
docker compose ps -a
curl --fail http://127.0.0.1:3000/api/health
node infrastructure/deployment/smoke.mjs
```

O script de início cria um `.env` com senha hexadecimal aleatória se o arquivo e a variável não existirem. Se já tiver copiado `.env.example`, preencha `POSTGRES_PASSWORD` com valor forte seguro para URL. Guarde a senha fora do repositório. Alterar a variável em um volume de banco já inicializado exige também rotacionar a senha do usuário PostgreSQL.

O teste de implantação usa Node no host. Ele valida o HTML, o proxy, as revisões, a importação de Ice Nova, o SSE, o planejamento e a conclusão de uma receita sem depender do mercado externo. Para outra porta, acrescente a URL completa após o nome do script.

Também é possível executar diretamente `docker compose up -d --build --wait` após configurar a senha. O PostgreSQL e o Redis são internos. O Compose vincula apenas a interface à porta local 3000. O serviço `migrate` deve encerrar com código 0 antes de API e worker iniciarem. O Next só começa após a API confirmar a prontidão do worker e das dependências. A imagem web usa a saída standalone e incorpora o destino interno `http://api:3001` durante o build. Para usar outro destino, defina o argumento de build `API_ORIGIN` e reconstrua a imagem.

```bash
docker compose logs --tail=100 api worker migrate
docker compose exec -T api node -e "fetch('http://127.0.0.1:3001/metrics').then(r=>r.text()).then(console.log)"
docker compose up -d --scale worker=2
docker compose stop
```

Ao atualizar o catálogo ou o código, drene o trabalho pendente e reconstrua API e workers juntos. Um digest diferente isola filas e resultados para impedir a reutilização de outra revisão. Reinicie também a API local depois de trocar dados, contratos ou o protocolo das threads.

## Variáveis

| Variável | Valor local padrão | Efeito |
|---|---|---|
| `API_HOST`, `API_PORT` | `127.0.0.1`, `3001` | Endereço do Fastify. Na rede do Compose usa todas as interfaces do contêiner. |
| `API_ORIGIN` | `http://127.0.0.1:3001` | Destino do proxy Next em desenvolvimento e durante a compilação. |
| `WEB_PORT` | 3000 | Porta publicada localmente pelo Compose. |
| `POSTGRES_PASSWORD` | Exigida no Compose | Senha do usuário de banco criado no primeiro início. |
| `DATABASE_URL` | Ausente | Conexão PostgreSQL para a persistência e as migrações. |
| `REDIS_URL` | Ausente | Ativa o BullMQ e exige pelo menos um processo worker da mesma revisão. |
| `MARKET_DISABLED` | 0 | Valor 1 impede consultas automáticas de mercado. As importações locais permanecem disponíveis. |
| `BASE_LISTINGS_URL` | vazio | Endereço HTTPS configurado na API para uma captura autorizada de [anúncios de PoE 2](MARKET.md#configuração-e-formato). |
| `NEXT_PUBLIC_ITEM_ART` | on | Defina `off` no build da web e na API para desativar imagens externas e consultas de arte de gemas. Reconstrua a imagem web ao mudar a opção. |
| `POE_CONCURRENCY` | 2 | Trabalhos simultâneos por worker. A API também limita a análise de textos, simulações e verificações simultâneas a esse número. Intervalo de 1 a 32. |
| `POE_TIMEOUT_MS` | 60000 | Tempo máximo por cálculo em thread, entre 250 e 600000 ms. |
| `POE_HEAP_MB` | 512 | Limite de geração antiga do V8 por thread, de 32 a 4096 MiB. Aplique também limites de memória ao contêiner em produção. |
| `POE_QUEUE_LIMIT` | 64 | Limite de admissão considerando fila e execução, entre 1 e 5000. Em múltiplas réplicas a leitura antecede a inserção e pode permitir um pico acima do limite. |
| `POE_CACHE_LIMIT` | 128 | Quantidade máxima de resultados concluídos em cache, de 1 a 10000. |
| `POE_CACHE_TTL` | 1800 | Validade de planos em segundos, de 10 a 86400. |
| `TEST_DATABASE_URL`, `TEST_REDIS_URL` | Ausentes | Ativam o teste de integração com instâncias isoladas. Use apenas instâncias de teste. |

Para serviços gerenciados, exporte as URLs e aplique `pnpm db:migrate` antes de iniciar o backend. Rode `pnpm --filter @poe2/worker start` separadamente de `pnpm start` quando usar Redis. Configure persistência AOF e `noeviction`. A fila faz até duas tentativas para falhas de infraestrutura. Entradas inválidas e cancelamentos interrompem imediatamente a tentativa. As threads ociosas são reaproveitadas e uma thread que excede o tempo ou recebe cancelamento é encerrada. A leitura de cancelamento distribuído ocorre a cada 200 ms. O worker do Compose dispõe de 70 segundos para encerrar. Aumente esse período se elevar o tempo máximo.

## Saúde e alertas

A API responde a `/healthz` para vida e `/readyz` para disponibilidade, incluindo o PostgreSQL quando ligado e ao menos um consumidor no Redis quando habilitado. `/api/health` expõe a prontidão pelo proxy. `/metrics` fica restrito à rede da API. O texto no formato Prometheus inclui contadores de requisições, erros 5xx, planejamentos, reaproveitamentos e cancelamentos, além do heap atual do processo. Os logs estruturados vão para stdout e stderr. Configure coleta e alerta externo para falhas de prontidão, crescimento de erros, memória e indisponibilidade de jobs. Nunca publique segredos nem URLs privadas de receita em logs.

## Backup e recuperação

```bash
./infrastructure/deployment/backup.sh
./infrastructure/deployment/restore.sh backups/poe2-AAAAMMDDThhmmssZ.bak
```

O primeiro comando executa `pg_dump` em formato personalizado e verifica o índice do arquivo. O segundo cria um banco separado `poe2_restore_<data>` e verifica revisões restauradas sem sobrescrever o banco ativo. Confirme contagens e integridade, valide a aplicação com a URL do novo banco em um ambiente separado e troque a conexão somente depois dessa conferência. No Compose o banco padrão é `poe2`. Mantenha cópias cifradas em armazenamento autorizado e teste a restauração periodicamente.

Redis usa volume e AOF. Se o volume for perdido, reenvie trabalhos em andamento e consulte os planos concluídos ainda válidos pelo ID no banco. A infraestrutura não copia sessões no IndexedDB dos navegadores. Para reverter uma versão, restaure o código e os dados compatíveis, use o backup verificado se necessário e confira a prontidão das filas da mesma revisão.

## Validação e operação externa

O fluxo em `.github/workflows/ci.yml` instala o lockfile, verifica o catálogo, roda lint, testes com PostgreSQL e Redis, build com verificação de tipos, Playwright e benchmark e valida o Compose. Um segundo job sobe os contêineres em ambiente temporário e testa o fluxo pela origem web. Para repetir apenas a bateria da API, exporte as duas URLs de teste e use `pnpm exec vitest run tests/api`. Sem essas URLs o caso de Redis e PostgreSQL é ignorado explicitamente. Os módulos de mercado usam testes isolados.

A implantação pública requer uma decisão de acesso e autorização separadas. Antes disso configure TLS, autenticação caso haja usuários distintos, limites no proxy de entrada e monitoramento externo. IDs opacos de trabalho e receita funcionam como referências privadas. O serviço não separa contas autenticadas. Em redes com autoridade certificadora própria, injete a CA temporariamente com segredos BuildKit nos passos de instalação e mantenha a validação TLS habilitada.

### Evidências de 14/12/2026 na versão inicial

No ambiente Cloud, com Node 24, Docker 29.9.2 e Compose 2.40.3, a rede de build exigiu uma CA interna para o npm. Um Dockerfile temporário montou essa CA como segredo BuildKit nas instruções de instalação. O certificado não entrou no projeto nem nas imagens. A porta local de teste foi 13478.

- PostgreSQL 17 e Redis 7 iniciaram em contêineres. A migração foi aplicada novamente sem duplicações. O backup foi restaurado em outro banco e a consulta de revisão devolveu o digest original.
- O Compose respondeu com os cinco serviços contínuos saudáveis e o processo de migração encerrado com código zero. A imagem standalone serviu a página, o CSS, dez scripts e os três PNGs. A verificação de implantação atravessou o proxy do Next, importou Ice Nova, recebeu eventos SSE e concluiu a receita com o item e o insumo em estoque. O mercado externo estava desativado nesse teste.
- Separadamente, a API em Node no host gravou o instantâneo 458937 do POE2 Scout no PostgreSQL de teste. A consulta foi confirmada pelo ID do instantâneo e pela liga. A configuração de Ornate Greaves testada com essa fonte devolveu uma prévia e avisou da ausência de cotações da base preparada.
- Os oito casos em `tests/api` passaram com as duas URLs de teste. Eles cobrem o contrato real e, em cenários isolados, falhas, cancelamento, capacidade, cache, expiração, consultas e persistência. A [primeira execução hospedada](https://github.com/osamulel/POE2Calc/actions/runs/49332240370) passou no repositório privado.

### Validação da versão 0.2.0

O ensaio em ambiente isolado repetiu as duas modalidades de execução. Em Compose, os cinco serviços ficaram saudáveis e o processo de migração terminou com código zero. O teste de implantação e os 11 fluxos Playwright passaram. A execução de produção local com threads também passou nos 11 fluxos. O build do Docker usou novamente o segredo temporário para a CA do ambiente.

No PostgreSQL, a revisão registrou uma linha de origem e 51 conjuntos de pesos. A [consulta do cetro](DATABASE.md) recuperou o peso 600 do tier de Espírito de 39 a 44%. O backup feito com o script do projeto foi restaurado em um novo banco. A mesma consulta retornou a mesma revisão, peso e origem. Os testes de serviço utilizaram dados isolados e a execução do navegador em Compose manteve a consulta externa de preços desativada.
