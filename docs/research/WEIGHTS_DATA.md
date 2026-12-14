# Pesos naturais estimados por base

A coleta de 14/12/2026, das 15h09 às 16h32 UTC, foi conciliada com o [catálogo vigente](../GAME_VERSION.md) de Path of Exile 2 **1.0.0 Hotfix 9**, liga **Conquerors of Wraeclast**, build RePoE **1.0.0.2.8**. A data indica quando consultamos as páginas. A idade e o tamanho de cada amostra do PoE2DB são desconhecidos.

Das 1.316 bases com afixos naturais no catálogo, 440 têm estimativas para todos os tiers, 590 têm cobertura parcial e 286 ainda não têm pesos utilizáveis. Uma rolagem depende apenas dos candidatos legais naquele estado. Um grupo com peso desconhecido que já esteja ocupado deixa de competir. Quando ainda existe um candidato sem peso, a probabilidade da rolagem permanece desconhecida.

## Teste do cetro

Os 15 cetros usam o mesmo conjunto de 150 tiers. A [tabela de cetros do PoE2DB](https://poe2db.tw/us/Sceptres#ModifiersCalc) fornece 146 estimativas. Os quatro tiers `GlobalMinionSpellSkillGemLevelWeaponPrefix1…4` aparecem com a flag numérica 1. O grupo `IncreaseSocketedGemLevel` ocupa um prefixo e o tier de +3 exige nível de item 55. A chance de obter os dois alvos a partir de uma base limpa continua sem medida suficiente.

Há um teste reproduzível para **um cetro de nível de item 55 que já tenha apenas +3 a todas as habilidades de lacaios**. Após bloquear o grupo de lacaios, uma adição de afixo natural que aceite ambos os lados, sem corte inferior de nível, tem os seguintes candidatos.

| Conjunto           | Tiers elegíveis | Peso somado |
| ------------------ | --------------: | ----------: |
| Prefixos restantes |              47 |      32.000 |
| Sufixos            |              56 |      47.200 |
| Total              |             103 |      79.200 |

No afixo simples de Espírito, `LocalIncreasedSpiritPercent4` tem peso 600 e intervalo de 39 a 44%. Cinco dos seis valores inteiros atingem 40%. `LocalIncreasedSpiritPercent5` tem peso 400 e intervalo de 45 a 50%. Todos os seus valores atendem ao alvo. Com sorteio conjunto por peso e valores inteiros uniformes, a chance condicional é **(600 × 5/6 + 400) ÷ 79.200 = 1/88 ≈ 1,14%**. Com sorteio limitado a prefixos, o denominador cairia para 32.000. Mudanças de item, nível, moeda, restrição de lado ou afixos ocupados exigem recalcular o conjunto.

A probabilidade acima é de **uma adição** no estado descrito. Cada falha pode alterar o item. Para estimar o custo de uma estratégia é preciso definir como obter a base inicial e o que fazer após cada falha. A página não comprova a ordem em que o jogo sorteia lado, grupo e tier.

## Origem e critérios de aceitação

- O [índice de modificadores](https://poe2db.tw/us/Modifiers) identifica as páginas públicas por tipo. Lemos apenas os dados de `normal` em `ModsView`, sem executar JavaScript. A [metodologia do PoE2DB](https://poe2db.tw/us/weightings) credita a Krakenbul e à comunidade Prohibited Library o trabalho com recombinadores. Para itens sem recombinação, a página descreve observações de anúncios de troca, sujeitas a seleção de itens e viés de sobrevivência.
- O [manifesto RePoE](../../data/reference/sources.json) fixa o arquivo de modificadores e sua versão. O catálogo determina IDs e elegibilidade por base. O extrator exige que classe, filtros de atributos e, nas páginas de base específica, ID da base sejam compatíveis. Para associar um tier, compara lado, grupos, nível, nome do afixo, sequência de tags de geração e tags implícitas. A estimativa exige ainda igualdade da descrição e dos números, normalizando marcação, ordem das linhas e extremos invertidos de reduções. Duplicatas ou inconsistências em páginas com pesos interrompem a geração.
- Em 87 páginas registradas, 78 forneceram uma tabela natural e 41 continham estimativas. As 9.010 linhas examinadas incluem páginas alternativas que se sobrepõem. O campo `DropChance` trouxe 196 zeros e 2.942 uns como números JSON. As 5.872 estimativas restantes vieram como cadeias decimais, com 31 valores de 25 a 1.200. O extrator descarta 0 e 1 em ambas as representações. As flags `spawn_weights` do RePoE jamais entram na soma.
- Cada entrada de [weights.json](../../data/reference/weights.json) tem qualidade global `ESTIMATED`. Um tier ausente da tabela esparsa significa peso desconhecido, equivalente a `null` no catálogo. O valor continua associado à combinação de conjunto e ID. A [conferência histórica](WEIGHTS_COMPARISON.md) encontrou 6.756 coincidências em 6.756 comparações possíveis entre conjuntos e tiers. As seis ocorrências sem valor histórico envolvem `LifeLeechLocal5` e `ManaLeechLocal5` nas páginas de arcos, bestas e Trarthan Cannon. Fontes derivadas podem compartilhar a mesma medição. Nenhum peso antigo foi usado para completar lacunas.
- A página [Trarthan Cannon](https://poe2db.tw/us/Trarthan_Cannon#ModifiersCalc) fornece 138 pesos em 158 candidatos. A [classe de bestas](https://poe2db.tw/us/Crossbows#ModifiersCalc) tem 140 em 151. Ambas permanecem separadas. Em [varinhas](https://poe2db.tw/us/Wands#ModifiersCalc) e [cajados](https://poe2db.tw/us/Staves#ModifiersCalc), os filtros da habilidade implícita restringem cada tabela de classe aos tiers elegíveis na base. Isso gera seis conjuntos por classe.
- As páginas alternativas de [escudos de força](https://poe2db.tw/us/Tower_Shields_str#ModifiersCalc), [força e destreza](https://poe2db.tw/us/Tower_Shields_str_dex#ModifiersCalc) e [força e inteligência](https://poe2db.tw/us/Tower_Shields_str_int#ModifiersCalc) mostram respectivamente 123, 134 e 132 linhas, todas com flag 1. [Waystones](https://poe2db.tw/us/Waystones#WaystonesMods) e [Prospero’s Coin](https://poe2db.tw/us/Prosperos_Coin#CoinMods) listam modificadores sem pesos. As páginas das três peças Grand e o conjunto de armaduras de três atributos também não fornecem estimativas aproveitáveis.

## Cobertura por classe

A contagem inclui as 36 classes com ao menos um tier natural entre as 56 classes catalogadas. São 51 conjuntos com estimativas, 16 completos. Dos 2.354 IDs naturais distintos, 1.125 têm ao menos uma estimativa. As 6.762 entradas por conjunto e tier abrangem 147.934 dos 188.555 pares de base e tier. Essa métrica avalia a disponibilidade dos pesos antes de restrições de nível e estado. A disponibilidade de operações e rotas depende das regras próprias de cada ação.

| Classe no catálogo |    Bases | Completas | Parciais | Sem pesos | Pares com peso / elegíveis |
| ------------------ | -------: | --------: | -------: | --------: | -------------------------: |
| Amulet             |       21 |         0 |       21 |         0 |                4263 / 4452 |
| AssassinCoin       |        2 |         0 |        0 |         2 |                    0 / 542 |
| Belt               |       15 |         0 |       15 |         0 |                2025 / 2100 |
| Body Armour        |      233 |       112 |      106 |        15 |              31900 / 35263 |
| Boots              |      134 |       132 |        0 |         2 |              17372 / 17716 |
| Bow                |       30 |         0 |       30 |         0 |                4020 / 4320 |
| Buckler            |       34 |        34 |        0 |         0 |                4012 / 4012 |
| CrestShield        |       30 |         0 |        0 |        30 |                   0 / 3960 |
| Crossbow           |       28 |         0 |       28 |         0 |                3918 / 4235 |
| Dagger             |       22 |         0 |        0 |        22 |                   0 / 3454 |
| Focus              |       34 |         0 |       34 |         0 |                3468 / 3672 |
| Gloves             |      134 |         0 |      132 |         2 |              23196 / 24290 |
| Helmet             |      164 |       162 |        0 |         2 |              21978 / 22320 |
| Jewel              |        8 |         0 |        0 |         8 |                    0 / 702 |
| LifeFlask          |        9 |         0 |        0 |         9 |                    0 / 513 |
| ManaFlask          |        9 |         0 |        0 |         9 |                    0 / 468 |
| Map                |       16 |         0 |        0 |        16 |                    0 / 502 |
| One Hand Mace      |       30 |         0 |       30 |         0 |                4140 / 4650 |
| One Hand Sword     |       23 |         0 |        0 |        23 |                   0 / 3703 |
| Quiver             |       11 |         0 |       11 |         0 |                1045 / 1067 |
| Relic              |        7 |         0 |        0 |         7 |                    0 / 309 |
| Ring               |       28 |         0 |       28 |         0 |                5544 / 5684 |
| Sceptre            |       15 |         0 |       15 |         0 |                2190 / 2250 |
| Spear              |       30 |         0 |       30 |         0 |                4500 / 4800 |
| Staff              |       14 |         0 |       14 |         0 |                1309 / 1876 |
| Talisman           |       26 |         0 |       26 |         0 |                3796 / 4186 |
| Targe              |       30 |         0 |        0 |        30 |                   0 / 4020 |
| TowerAugmentation  |        8 |         0 |        0 |         8 |                    0 / 254 |
| TowerShield        |       34 |         0 |        0 |        34 |                   0 / 4182 |
| TrapTool           |       22 |         0 |        0 |        22 |                   0 / 3278 |
| Two Hand Mace      |       29 |         0 |       29 |         0 |                4002 / 4495 |
| Two Hand Sword     |       28 |         0 |        0 |        28 |                   0 / 4508 |
| UltimatumKey       |        4 |         0 |        0 |         4 |                    0 / 124 |
| UtilityFlask       |       13 |         0 |        0 |        13 |                    0 / 663 |
| Wand               |       14 |         0 |       14 |         0 |                1314 / 1854 |
| Warstaff           |       27 |         0 |       27 |         0 |                3942 / 4131 |
| **Total**          | **1316** |   **440** |  **590** |   **286** |        **147934 / 188555** |

## Integridade e reprodução

Os 87 hashes SHA-256 das páginas em `sources` referem-se ao HTML recebido, inclusive conteúdo dinâmico. Para cada chave, a URL é `https://poe2db.tw/us/` seguida da chave, com `Weightings` em minúsculas. A URL da página com a seção exata consta também em `pools`. Um novo download pode mudar o HTML sem mudar os pesos.

| Arquivo ou campo              | SHA-256                                                            |
| ----------------------------- | ------------------------------------------------------------------ |
| `data/reference/weights.json` | `9919f5ffc768786436106b8d11f3d156486731b340f01048e9f3bac14a38ef1b` |
| `catalog.meta.sourceHash`     | `8f9f144a11e1e7febefd2b40ef0af2d451be45d732be71785a69d1cbc8413013` |
| RePoE `mods.json`             | `d24f35a83cf0fdfddec2defc4155e8a51e3696acac8c4752b9e237ceb5e3338f` |
| PoE2DB `Sceptres`             | `ee0016eb47202ec499a457c996d8aa5edd37347e65a4157e21b82f2823e03fe1` |

A verificação estrutural e os seis testes funcionam sem conexão e sem cache local a partir da raiz do repositório.

```sh
python3 scripts/weights/poe2db.py --check
python3 -m unittest scripts.weights.test_poe2db -v
sha256sum data/reference/weights.json
```

Para gerar uma candidata, o [extrator](../../scripts/weights/poe2db.py) usa Python 3 e a biblioteca padrão. O primeiro comando prepara os arquivos brutos com os hashes já revisados. A coleta reutiliza o cache em `data/raw/weights`, consulta uma página por vez e pausa 1,5 segundo entre solicitações. A opção `--refresh` refaz a consulta de todas as páginas. Com `--offline` a geração depende das páginas já armazenadas e do arquivo RePoE local.

```sh
python3 scripts/ingestion/sync.py --fetch-only
python3 scripts/weights/poe2db.py --fetch
python3 scripts/weights/poe2db.py --offline
python3 - <<'PY'
import json
from pathlib import Path
old = json.loads(Path("data/reference/weights.json").read_text())
new = json.loads(Path("data/raw/weights/weights.candidate.json").read_text())
for name in sorted(old["pools"].keys() | new["pools"].keys()):
    a = old["pools"].get(name, {}).get("weights", {})
    b = new["pools"].get(name, {}).get("weights", {})
    for tier in sorted(a.keys() | b.keys()):
        if a.get(tier) != b.get(tier):
            print(name, tier, a.get(tier), b.get(tier))
print("Bases alteradas", sum(old["basePools"].get(k) != new["basePools"].get(k)
                            for k in old["basePools"].keys() | new["basePools"].keys()))
print(old["coverage"], new["coverage"])
PY
```

A geração escreve apenas a candidata no cache. A revisão segue o [procedimento de atualização](../PATCH_UPDATE.md) e deve preservar a tabela anterior para reversão. A identidade do patch, liga, build e `sourceHash` vincula as estimativas ao catálogo conciliado.

## Atribuição

Dados do jogo pertencem à Grinding Gear Games. A consulta considerou o [robots.txt do PoE2DB](https://poe2db.tw/robots.txt), o [aviso de direitos](https://poe2db.tw/us/General_disclaimer) e os [limites de uso do projeto](../DATA_SOURCES.md). O site declara [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) para conteúdo da wiki salvo indicação em contrário. A tabela contém IDs e valores numéricos extraídos e conciliados. O cache de páginas permanece local. A atribuição das estimativas é de PoE2DB, Krakenbul e colaboradores da Prohibited Library.
