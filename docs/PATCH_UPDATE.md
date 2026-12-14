# Atualizar o catálogo e os pesos naturais

## Preparar a revisão

1. Use uma cópia de trabalho isolada. Preserve a revisão anterior do código, de `data/current`, de `data/reference` e dos relatórios de `data/normalized`. Registre o patch, hotfix, liga, data e fontes oficiais em [GAME_VERSION.md](GAME_VERSION.md) e `data/reference/version.json`. Revise remoções e adições em `patch-facts.json`.
2. Confira as URLs versionadas em `scripts/ingestion/sync.py`. Execute `python3 scripts/ingestion/sync.py --refresh`. Se o processo apontar novos hashes, compare `data/raw/sources.candidate.json` e `data/reference/sources.json`. Antes de substituir o manifesto, confira build, formato e condições de uso por fonte. Renove também as evidências de mercado, sem transportar preços antigos.
3. Execute `pnpm data:sync`. Renove o inventário de ações e serviços, insumos, restrições e efeitos. Confira os dados em `data/normalized/inventory.json` e `data/normalized/diff.json`. Use `pnpm data:diff` para repetir a comparação por IDs de classes, bases, grupos, pesos internos e essências. Revise regras e interações separadamente com `git diff -- data/reference docs/INTERACTIONS.md packages/crafting-engine`.
4. Revise os casos afetados em `validated-cases.json` e nas demais evidências de teste. Confira mudanças de lado, grupos de exclusão, tiers, custos e fontes. O comparador por ID não detecta toda mudança de significado em um texto de ação.

## Reconciliar as estimativas

O [extrator de pesos](../scripts/weights/poe2db.py) lê o catálogo ativo em `data/current/catalog.json`. Por isso a troca local do catálogo ocorre **na cópia isolada** antes de gerar a candidata de pesos. Os comandos abaixo preservam os dois arquivos anteriores para comparação. O próprio `--activate` ainda cria um backup datado em `data/raw` e substitui atomicamente apenas o catálogo local.

```sh
cp data/current/catalog.json data/raw/catalog.before.json
cp data/reference/weights.json data/raw/weights.before.json
python3 scripts/updates/diff.py --activate
python3 scripts/weights/poe2db.py --refresh
pnpm data:diff --before data/raw/catalog.before.json --after data/current/catalog.json \
  --weights-before data/raw/weights.before.json \
  --weights-after data/raw/weights/weights.candidate.json
```

Para revisar apenas pesos, preserve os dois arquivos como acima e pule a ativação do catálogo. Para repetir a extração usando as páginas armazenadas substitua `--refresh` por `--offline`. O cache deve corresponder à coleta sob análise. O modo `--fetch` só consulta as páginas ausentes.

Em `data/normalized/diff.json`, examine `communityEstimates.bases` para associações de bases e `communityEstimates.poolTiers` para pesos identificados por conjunto e tier. Ambos separam adições, remoções e alterações. A opção `--weights-after` exige que a candidata corresponda ao patch, liga, build e `sourceHash` do catálogo de destino. O campo `changedWeights` acompanha apenas o peso interno de cada tier no catálogo, que permanece nulo nesta versão.

Compare também URLs, hashes das páginas, data da coleta e lacunas na [auditoria de pesos](research/WEIGHTS_DATA.md). Um hash de HTML pode mudar mesmo com os mesmos valores numéricos. Uma fonte antiga, um afixo que mudou de lado ou uma flag 0/1 não justificam preencher uma lacuna. Confira a adequação das estimativas mesmo que a build do cliente tenha permanecido a mesma.

## Validar e promover

Após revisar os dados, substitua a referência de pesos na cópia local e confira a nova distribuição. A comparação não ativa a candidata automaticamente.

```sh
cp data/raw/weights/weights.candidate.json data/reference/weights.json
pnpm data:validate
pnpm data:weights
pnpm data:research
pnpm exec tsx scripts/validation/estimated-actions.ts --write
git diff -- data/normalized/estimated-actions.json
pnpm data:natural
pnpm data:coverage
```

O [registro de casos estimados](../data/normalized/estimated-actions.json) guarda hashes do catálogo, dos pesos e das ações. Revise as alterações por classe e variante, os casos que perderam uma receita e os que exigem um item preparado. `pnpm data:natural` compara o registro com uma nova execução e realiza a auditoria de bases. Os testes de entrada manual com pesos sintéticos ficam fora das contagens de receitas com estimativas comunitárias. A [matriz de cobertura](ITEMS_MATRIX.md) mantém separadas as contagens de casos estimados e verificados.

Execute `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm test:e2e` e `pnpm benchmark`. Confira os cálculos e compare os relatórios anteriores e novos. Promova em conjunto a revisão validada dos dados, referências, testes e código.

## Troca e reversão

Drene trabalhos incompatíveis e reinicie a API e os workers com a mesma revisão. A alteração de `weights.json` muda o digest usado no [banco e na fila](DATABASE.md). Confira também os caches de mercado e revalide sessões salvas. Em caso de falha, retorne à revisão integral anterior e reinicie os processos. Um backup isolado do catálogo depende da versão, dos pesos e dos manifestos correspondentes. Mantenha cópias de recuperação fora do diretório temporário.
