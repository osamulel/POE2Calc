# Arte de itens no patch 1.0.0 Hotfix 9

Em **Configurar imagens dos itens** ou **Dados e cobertura**, a opção **Mostrar também imagens do PoE2DB para uso pessoal** habilita as imagens das bases, incluindo Rattling Sceptre. A opção começa desligada. As moedas, essências, Jawbones e Omens do caso usam a CDN da Grinding Gear Games por padrão. Desmarcar **Exibir imagens da Grinding Gear Games** também desliga a fonte adicional. A escolha vale no navegador atual. Para impedir conexões externas em toda a instalação, compile a web e execute a API com `NEXT_PUBLIC_ITEM_ART=off`.

O [manifesto](../data/normalized/icons.json) cobre 2.829 IDs em 1.899 caminhos DDS na build 1.0.0.2.8. Em 15/12/2026 UTC, o [índice](../apps/web/lib/icons.json) reunia 1.274 URLs distintas para 2.059 IDs. Não há arquivos de arte do jogo no pacote.

| Origem da imagem        |   IDs | Critério                                        |
| ----------------------- | ----: | ----------------------------------------------- |
| web.poecdn.com          |   642 | BaseItemTypeId, realm poe2 e arte conferidos    |
| cdn.poe2db.tw, opcional | 1.417 | URL publicada e caminho idêntico ao da variante |
| Sem URL fixa            |   770 | 273 gemas ativas, 16 meta e 481 de suporte      |
| Conflito sem solução    |     0 | Uma referência divergente foi revisada por ID   |

O [Soul Core of Citaqualotl](https://poe2db.tw/us/Soul_Core_of_Citaqualotl) aparece como `SoulCoreEnlighten` na página individual. A imagem principal, a [lista de Augments](https://poe2db.tw/us/Augment) e o DDS do catálogo confirmam `GreaterSoulCoreElementalResist`. A URL do Scout para `SoulCorePhysical` permanece rejeitada. Sem a revisão adicional da página individual, o importador exclui um conflito automaticamente.

## Gemas selecionadas

O [índice de páginas](../data/normalized/gem-pages.json) contém os 770 IDs restantes em 626 caminhos DDS distintos. O [importador](../scripts/icons/remote.py) exige uma âncora publicada com o nome inglês e a página correspondente. Não transforma o caminho interno em uma URL. Os ícones de habilidade das listagens não são imagens de inventário.

Com o uso pessoal habilitado, a prévia da gema selecionada pede à [API](../packages/game-data/gem-art.ts) uma verificação. A API valida o patch, a build, a classe, o ID da página e a correspondência exata da imagem principal com o caminho DDS da variante. Apenas o endereço HTTPS de imagem do PoE2DB confirmado é devolvido. A API limita novas consultas a uma por segundo por processo, até 2 MiB e seis segundos por página, sem redirecionamentos. Compartilha chamadas em curso, respeita bloqueios e guarda os endereços confirmados até reiniciar. A lista de gemas reaproveita imagens já consultadas. Sem correspondência ou em falha, mostra a caixa neutra.

Em 15/12/2026 UTC as páginas de [Leap Slam](https://poe2db.tw/us/Leap_Slam) e [Fireball](https://poe2db.tw/us/Fireball) passaram pela validação ao vivo. O [teste com todos os IDs](../tests/integration/gem-art.test.ts) usa respostas simuladas. O índice mede a cobertura de identificação. A disponibilidade das 770 imagens varia conforme a página e a rede.

As capturas do Chromium mostram [11 imagens no computador](ux/icons-1280.png), [as mesmas imagens no celular](ux/icons-390.png) e [a prévia da gema Leap Slam](ux/gem-art.png). São telas de verificação do aplicativo para uso pessoal. O pacote da aplicação contém referências, sem uma coleção redistribuída de arquivos de arte.

## Origem, privacidade e direitos

O [RePoE](https://repoe-fork.github.io/poe2/base_items.min.json) confere com o SHA-256 de [sources.json](../data/reference/sources.json). A identidade primária é Metadata, com classe, variante visual e caminho de arte. O [endpoint público Items do PoE2Scout](https://api.poe2scout.com/poe2/Leagues/Conquerors%20of%20Wraeclast/Items) fornece URLs da GGG por ID. O importador verifica o caminho e o realm presentes na URL e conserva o endereço emitido pela fonte. Não consulta Trade nem reconstrói assinaturas. As [listas de itens do PoE2DB](https://poe2db.tw/us/Items) fornecem os links adicionais. O importador só aceita um link já observado na fonte e correspondente ao caminho de arte. Exemplo de controle cruzado em [Rattling Sceptre](https://poe2db.tw/us/Rattling_Sceptre), FourSceptre1 e Sceptre01.

O uso previsto é pessoal e não comercial. As imagens pertencem à Grinding Gear Games. Aplicam-se as cláusulas 4, 6, 7 e 22 dos [termos](https://www.pathofexile.com/legal/terms-of-use-and-privacy-policy), a [política de aplicativos de terceiros](https://www.pathofexile.com/developer/docs#policy) e o [aviso do PoE2DB](https://poe2db.tw/us/General_disclaimer). A [API](https://www.pathofexile.com/developer/docs/reference#type-Item) prevê o campo icon. A licença dos artigos da wiki e a do código das ferramentas não concedem autorização geral para redistribuir as artes. O projeto não é afiliado à GGG nem tem seu endosso. Reavaliar permissões antes de disponibilizar o serviço ao público ou monetizar.

O [componente](../apps/web/components/item-art.tsx) solicita imagens diretamente ao respectivo domínio, sob demanda, com `no-referrer`. O provedor recebe o IP e o endereço solicitado. O Next não intermedeia nem guarda cópias das imagens externas. O navegador controla o cache HTTP. Uma política CSP restrita deve permitir os domínios escolhidos em `img-src`. Falha de rede, fonte desligada ou ambiguidade preservam o nome e uma caixa neutra. Artes alternativas ou de únicos sem ID próprio não herdam a arte da base.

## Verificação e atualização

Na raiz, com Python 3.10 ou posterior e Pillow com suporte a WebP, execute os comandos abaixo. Para usar uma cópia local do arquivo RePoE adicione `--metadata caminho/base_items.json`. O SHA-256 continua obrigatório.

```sh
python3 scripts/icons/import_icons.py --check
python3 scripts/icons/test_icons.py
python3 scripts/icons/import_icons.py --check --verify-sample
pnpm exec playwright test icons.spec.ts
ICON_SCREENSHOTS=1 pnpm exec playwright test icons.spec.ts
```

A primeira verificação reconstrói o índice com as [referências fixadas](../scripts/icons/remote.json). O teste Python valida origem, troca indevida de variante, deduplicação, dimensões, conflito e cache local. A opção `--verify-sample` lê em memória os 11 arquivos de controle e confere SHA-256, dimensões e formato PNG ou WebP. A amostra inclui Rattling e Stoic Sceptre, Rough Greaves, Essence e Greater Essence of Command, os Omens of Sinistral Exaltation e Necromancy, Greater Exalted Orb e as três Jawbones. O restante do índice foi conferido por referência. A disponibilidade dos links pode variar. A execução normal do teste de navegador simula sucesso e falha. A variante com `ICON_SCREENSHOTS=1` exige HTTPS válido para as duas CDNs e o PoE2DB, confere as imagens reais e atualiza as capturas.

Para atualizar, execute `python3 scripts/icons/import_icons.py --refresh-remote` e revise as alterações de fontes, cobertura e conflitos. O arquivo de referências registra SHA-256 dos documentos consultados, patch, build, data, URLs e hashes da amostra. Uma captura de metadados pode ser reutilizada com `--source-cache diretório`, onde `scout.json` contém a resposta Items e os demais arquivos têm o nome da última parte da URL do PoE2DB. Para ampliar a cobertura de gemas, confira páginas individuais e adicione seus identificadores a `DETAILS` em [remote.py](../scripts/icons/remote.py). Os símbolos das habilidades nas listas não identificam a arte das gemas de inventário.

### Pacotes locais autorizados

O comando `python3 scripts/icons/import_icons.py --approved caminho/pacote.json` prioriza um pacote revisto. Repita com o mesmo pacote e `--check` para validar o cache e o índice. Arquivos públicos órfãos bloqueiam a operação até revisão. O JSON é uma lista com `id`, `variant`, `art`, `patch`, `date` ISO, `source`, `permission` com a autorização, `file` relativo ao pacote e `sha256`. Não inclua segredos. O escopo padrão `scope` é `id`. Use `art` somente quando a mesma arte estiver confirmada para todo o caminho DDS. Uma referência individual prevalece. Duas imagens diferentes no mesmo escopo bloqueiam a exibição. O importador aceita PNG e WebP estáticos até 1.024 px por lado e 2 MB. O hash determina o nome público.
