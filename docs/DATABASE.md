# Armazenamento e consistência

A aplicação lê o catálogo ativo de arquivos validados em memória. O PostgreSQL arquiva revisões para auditoria e resultados temporários para recuperação por ID. Redis coordena jobs entre processos. O navegador conserva os planos que o usuário escolhe salvar.

## Esquema

O esquema Drizzle em `packages/database/schema.ts` acompanha `packages/database/migrations/0001.sql`. As chaves de revisão evitam consultar resultados de outro patch após uma atualização.

| Tabela             | Chave e responsabilidade                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `migrations`       | Nome do arquivo, SHA-256 e data de aplicação. O executor recusa alterações retroativas.                                                                                                          |
| `game_versions`    | Digest e documento com patch, liga, proveniência e data. Um processo atende apenas o digest carregado na inicialização.                                                                          |
| `catalog_entries`  | Chave composta por digest, tipo e ID. Reúne classes, bases, modificadores, essências, ações e os tipos `weightSources` e `weightPools`. Cada documento fica em `details` (JSONB com índice GIN). |
| `market_snapshots` | Chave de revisão, patch, liga, data e ID do instantâneo. As cotações, suas unidades originais, conversões e avisos ficam no mesmo registro. Índice por revisão e criação.                        |
| `planning_results` | UUID do cálculo, revisão, solicitação validada, resposta, criação e vencimento. A solicitação inclui os preços usados na decisão. Índice de expiração.                                           |
| `recipes`          | ID de receita associado a um cálculo. A política completa permanece em `planning_results.result.recipes` e o índice reverso por cálculo permite remoção em cascata.                              |

O arquivo JSONB de cada entidade preserva os subtipos de item. A validação de chaves internas e referências a classes, tiers e origens ocorre no pipeline e no carregador. A camada relacional valida as chaves de revisão e as referências entre planos e receitas. As lacunas de interação e de distribuição registradas no catálogo continuam presentes no arquivo do banco.

## Afixos e estimativas por base

Com PostgreSQL configurado, a [API](../apps/api/index.ts) arquiva as estimativas ativas na mesma transação das demais entradas do catálogo. Os campos `weight` dos tiers continuam nulos. A revisão de 14/12/2026 inclui os seguintes registros adicionais em `catalog_entries`.

| `kind`          | `id`                                   | Conteúdo de `details`                                                                                                            |
| --------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `weightSources` | `natural`                              | Patch, liga, build, `sourceHash`, `collectedAt`, qualidade `ESTIMATED` e o mapa `basePools` das bases aos conjuntos de pesos.    |
| `weightPools`   | ID do conjunto, por exemplo `Sceptres` | URL da tabela consultada e mapa `weights` de ID do tier para peso relativo. Há um registro para cada um dos 51 conjuntos ativos. |

Para localizar uma estimativa, use o mesmo `digest` nas duas linhas. A consulta abaixo lê o peso do tier de 39 a 44% de Espírito para o Rattling Sceptre em cada revisão arquivada.

```sql
SELECT s.digest, s.details->>'collectedAt' AS coleta, p.id AS conjunto,
       p.details->'weights'->>'LocalIncreasedSpiritPercent4' AS peso,
       p.details->>'url' AS fonte
FROM catalog_entries AS s
LEFT JOIN catalog_entries AS p
  ON p.digest = s.digest AND p.kind = 'weightPools'
 AND p.id = s.details->'basePools'->>'Metadata/Items/Weapons/OneHandWeapons/Sceptres/FourSceptre1'
WHERE s.kind = 'weightSources' AND s.id = 'natural'
```

A consulta retorna peso 600 na revisão acima. Um resultado `NULL` indica que falta a associação da base ou o peso daquele tier. Se a aplicação não ativou estimativas compatíveis, a revisão fica sem os dois tipos de registro. Os hashes do HTML e as contagens por página ficam no [arquivo de referência](../data/reference/weights.json). O [carregador](../packages/game-data/schema.ts) seleciona os campos usados no cálculo e no arquivamento. Pesos manuais pertencem à solicitação em `planning_results.request` e não alteram os conjuntos arquivados.

## Escrita, leitura e recuperação

- A API inicializa uma revisão em transação. A chave única impede carga duplicada em múltiplas réplicas. O catálogo entra em lotes de 300 registros. Uma falha reverte a operação completa.
- O mercado arquiva um instantâneo com origem e data quando há uma consulta. A chave única evita duplicá-lo. Cotações manuais pertencem à solicitação. A série do mercado permanece separada do catálogo.
- O worker persiste plano e índice de receitas em uma transação. Se perder o retorno ao Redis, pode reexecutar usando o mesmo ID. Um resultado concluído e ainda válido pode ser recuperado por consulta ao banco em caso de ausência no cache. A aplicação não consulta o banco durante o cálculo do grafo.
- O digest SHA-256 cobre o lockfile, os arquivos de dados atuais e de referência, o código dos pacotes e o worker. Uma alteração em `data/reference/weights.json` muda o digest mesmo quando o patch permanece igual. A fila Redis é específica da revisão. Outro hash usa a sessão e o JSON validado com chaves ordenadas. Orçamento, preços, pesos manuais, inventário, item inicial, condições e objetivo participam da chave. A ordem de listas é preservada.
- O prazo padrão de consulta de resultados é 1.800 segundos. A API limpa linhas vencidas ao iniciar e a cada minuto. BullMQ aplica limites de quantidade e idade ao concluir novos trabalhos. Os registros físicos de uma fila antiga sem movimento podem persistir. Após drenar as filas e validar o rollback, remova revisões antigas conforme a política do operador. Snapshots do catálogo e do mercado não expiram automaticamente.
- Simulações unitárias retornam diretamente após a execução isolada em uma thread. Jobs de planejamento vivem no BullMQ quando Redis está configurado. Em modo local, reiniciar o processo descarta o trabalho em andamento. Sessões e gastos salvos em IndexedDB pertencem ao navegador. Sincronização de conta e persistência histórica de simulações unitárias ficam fora do esquema atual.

## Evolução

Adicione arquivos SQL com prefixo numérico crescente e atualize os tipos Drizzle na mesma alteração. O executor serializa migrações com `pg_advisory_xact_lock` e uma transação. Execute `pnpm db:migrate` com uma URL do PostgreSQL exportada. Aplique duas vezes em banco de teste e confira que a segunda execução não altera o estado. Para mudanças incompatíveis, prepare um banco de restauração e valide os dados antes de trocar a conexão. Consulte [os scripts de backup](DEPLOYMENT.md).
