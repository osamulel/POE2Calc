# Patch e liga em uso

Em 14 de dezembro de 2026, às 12h07 de Brasília, o índice público de [notas da GGG](https://pathofexile2.com/community/patch-notes) mostrava **Path of Exile 2 1.0.0 Hotfix 9** como a correção mais recente. O mercado adotado é **Conquerors of Wraeclast**, modalidade Standard da liga de desafio com trocas, sem Hardcore ou Solo Self-Found. A GGG identifica essas modalidades nas [notas de lançamento](https://pathofexile2.com/community/post/683/comment/1453). O nome que identifica a liga nas consultas é exatamente `Conquerors of Wraeclast`.

A referência legível por máquina é [version.json](../data/reference/version.json). O instante em UTC corresponde à verificação do patch. As datas das cotações e da coleta de fontes têm origens próprias em [Mercado](MARKET.md) e [Fontes](DATA_SOURCES.md). A compilação 1.0.0.2.8 do [RePoE](https://repoe-fork.github.io/poe2/) descreve uma extração de dados, sem comprovar o hotfix do servidor. A versão 1.0.0a do filtro de itens é uma revisão do filtro.

## Rastreio oficial

A leitura da página de comunidade renderizada mostrou o anúncio de lançamento e nove posts da equipe da GGG. A primeira publicação de correção omite o algarismo 1.

| Post de 1.0.0                                                                                              | Resultado da revisão para o planejamento                                                                                 |
| ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| [Full Release](https://pathofexile2.com/community/post/683/comment/1453)                                   | Nova liga, materiais dos castelos, renomeação da bancada, Fluxes, fratura e remoções.                                    |
| [Hotfix](https://pathofexile2.com/community/post/1956) e [2](https://pathofexile2.com/community/post/2301) | Estabilidade, notificações e interface de conjuntos. Sem alteração explícita de crafting encontrada.                     |
| [3](https://pathofexile2.com/community/post/2591) e [4](https://pathofexile2.com/community/post/2895)      | Correções de missões, recompensas e interação com fortalezas. Sem novos pesos de crafting.                               |
| [5](https://pathofexile2.com/community/post/2941) e [6](https://pathofexile2.com/community/post/4349)      | Comportamento de Igniferis e de habilidades, acesso a paredes de Breach, falhas do cliente.                              |
| [7](https://pathofexile2.com/community/post/4505)                                                          | Correção da geração de tiers altos de Prospero’s Coins. Não reutilizar amostras anteriores para inferir pesos da classe. |
| [8](https://pathofexile2.com/community/post/6360)                                                          | Correção de falha de instância ao equipar Pale Sovereign’s Demand, sem nova regra de criação.                            |
| [9](https://pathofexile2.com/community/post/7232)                                                          | Projéteis, Fragmentation Rounds e estabilidade. Sem alteração explícita de crafting.                                     |

O [anúncio de filtros de itens da GGG](https://pathofexile2.com/community/post/1420) contém 91 nomes na seção Removed Items. Uma verificação independente não encontrou nenhum desses nomes no catálogo ativo. Nomes repetidos ou mantidos para variantes de legado precisam ser reconciliados por identificador. O [fórum antigo de Early Access](https://www.pathofexile.com/forum/view-forum/2212) ainda mostrava 0.5.5h e foi excluído como referência da versão.

## Vigência dos pesos de afixos

As [estimativas comunitárias](../data/reference/weights.json) foram coletadas em 14/12/2026, entre 15h09 e 16h32 UTC. A coleta identifica as páginas disponíveis naquele dia. A data das medições originais por tier permanece desconhecida. A aplicação exige correspondência de patch, liga, build e `sourceHash` com o catálogo antes de ativar a referência.

As [notas de lançamento](https://pathofexile2.com/community/post/683/comment/1453) transferiram o bônus de nível de habilidades de lacaios em cetros para prefixo. As quatro frequências de geração desse bônus continuam em aberto. Os [pesos históricos do sufixo](research/WEIGHTS_COMPARISON.md) servem para comparação. O [teste de Espírito com +3 já presente](research/WEIGHTS_DATA.md#teste-do-cetro) usa somente os demais tiers elegíveis. Prospero’s Coin segue sem pesos utilizáveis após o Hotfix 7.

## Repetição da conferência

1. Abrir as notas oficiais em inglês. Confirmar o post mais novo em **New**, ler o texto completo dos hotfixes e verificar anúncios complementares. A apresentação padrão também pode destacar um post fixado.
2. Para repetir a checagem textual desta revisão, salvar localmente o texto visível das notas, com os nove hotfixes, e do anúncio 1420. Executar `python3 scripts/research/check_patch.py notas.txt filtros.txt`. Os textos completos da GGG não ficam no repositório. O script acusa divergência nos títulos ou nos fatos monitorados. Ele não consulta APIs privadas nem valida a atualidade de uma cópia fornecida.
3. Confirmar o nome da liga em [Realms](https://api.poe2scout.com/Realms), selecionar o mercado de trocas e revisar as condições das fontes. Seguir [o processo de atualização](PATCH_UPDATE.md) antes de promover outra versão. Refazer a curadoria e a verificação de pesos mesmo quando o cliente não mudar.

A elegibilidade de uma entidade no cliente não confirma sua disponibilidade no servidor. O [inventário de ações](MECHANICS_MATRIX.md) mantém separadas a disponibilidade, a evidência de cada regra e a integração com o planejador.
