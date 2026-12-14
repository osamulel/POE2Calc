# Arte de itens no patch 1.0.0 Hotfix 9

Em 14/12/2026, o [manifesto por classe e ID](../data/normalized/icons.json) registra **2.829 IDs com metadados, 1.899 caminhos distintos, 0 imagens disponíveis, 2.829 ausentes e 0 conflitos de arquivos**. O aceite visual das imagens reais segue pendente. Os totais usam o catálogo ativo. Únicos em quarentena e artes alternativas sem identidade confirmada ficam de fora.

## Origem e direitos

O [snapshot RePoE](https://repoe-fork.github.io/poe2/base_items.min.json) da build 1.0.0.2.8 confere com o SHA-256 de [sources.json](../data/reference/sources.json). O importador usa a chave Metadata, a classe, a variante visual e o caminho DDS. O [PoE2DB](https://poe2db.tw/us/Rattling_Sceptre) confirma FourSceptre1 e o caminho terminado em Scepters/Basetypes/Sceptre01 para Rattling Sceptre. O caminho interno não fornece uma URL de distribuição.

A arte pertence à Grinding Gear Games. A cláusula 6 dos [termos](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy) prevê licença pessoal e não comercial. Não foi verificada permissão para redistribuir o acervo ou incorporar as imagens de terceiros por link direto. A [referência da API](https://www.pathofexile.com/developer/docs/reference) descreve icon em itens individuais, sem catálogo completo e versionado por ID. As licenças do código RePoE e dos artigos PoE2DB não comprovam autorização para a arte. Ver [fontes](DATA_SOURCES.md). Nenhum arquivo de arte do jogo foi copiado. O responsável pela revisão deve conferir a permissão de cada pacote antes da importação.

## Reprodução

Na raiz, com Python 3.10 ou posterior, use os comandos abaixo. Acrescente `--metadata caminho/base_items.json` para usar o arquivo local com o mesmo hash. Apenas a importação de imagens e os testes sintéticos precisam de Pillow com WebP.

```sh
python3 scripts/icons/import_icons.py --check
python3 scripts/icons/test_icons.py
pnpm exec playwright test icons.spec.ts
```

Para importar um pacote autorizado, execute `python3 scripts/icons/import_icons.py --approved caminho/pacote.json`. Repita com o mesmo pacote e `--check` para validar o índice, o manifesto e o cache. Sem pacote, o importador gera o estado sem arte. Arquivos públicos órfãos bloqueiam a operação até revisão.

O JSON contém uma lista de registros. Cada registro informa `id`, `variant`, `art` conforme o manifesto, `patch`, `date` ISO, `source` com a origem, `permission` com referência pública à autorização, `file` relativo ao pacote e `sha256`. Não inclua segredos. O escopo padrão `scope` é `id`. Use `art` somente quando a mesma arte estiver confirmada para todo o caminho DDS. Uma referência individual prevalece. Duas imagens diferentes no mesmo escopo bloqueiam a exibição dos IDs afetados. O importador decodifica PNG e WebP estáticos até 1024 px por lado e 2 MB. O hash determina o nome público e invalida a URL se os bytes mudarem.

## Interface e evidência

A seleção, a prévia, o catálogo, a comparação, a cotação, a importação, as compras, o inventário, o tutorial e o histórico usam o [componente de item](../apps/web/components/item-art.tsx) quando apresentam arte. A seleção de categoria e os símbolos de propriedades continuam separados dos itens. A paisagem, a marca e os ornamentos permanecem. As ilustrações boots.png e gallery.png deixaram de representar bases.

Prefira o ID Metadata da base. O índice inclui chaves de mercado inequívocas geradas do catálogo canônico, sem consultar rótulos traduzidos. Chaves desconhecidas, arte em falta e falhas de carregamento exibem uma caixa neutra. A imagem carregada ocupa o espaço reservado com proporção preservada.

As capturas de [desktop](ux/icons-1280.png) e [celular](ux/icons-390.png) mostram o componente em uma grade temporária de revisão. A verificação em Chromium alternou entre Rattling, Stoic e Rough Greaves, com Tab, Enter e cliques sucessivos. As dez linhas incluem as duas essências, os dois Omens, Greater Exalted Orb e duas Jawbones. A grade não foi incluída nas rotas da aplicação. Repetir a revisão de identidade visual e proporções quando houver pacote autorizado.
