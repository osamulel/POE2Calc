# Sistema visual do Exile Forge

A referência de implementação é [style.css](../apps/web/app/style.css). A interface combina tipografia editorial, campos compactos e [arte por ID de item](ICONS.md). Sem arquivo autorizado, a interface exibe uma caixa neutra ao lado do nome. O nome e o texto das propriedades identificam a base e a meta. A marca usa uma bigorna sob uma estrela, dentro de um losango. As três seções numeradas repetem essa geometria.

## Paleta

| Uso                        | Cor no CSS                               | Função                                                   |
| -------------------------- | ---------------------------------------- | -------------------------------------------------------- |
| Fundo e superfícies        | `#090d11`, `#11171d`, `#191f26`          | Fundo global, painel e conteúdo elevado                  |
| Bordas e divisórias        | `#2d353c`, `#2b3137`                     | Separação discreta de seções                             |
| Título, texto, legenda     | `#f3eee5`, `#e2e6ea`, `#a2adb8`          | Hierarquia de leitura                                    |
| Destaque                   | `#e2bb7c`                                | Navegação atual, links e seleção                         |
| Ação primária              | `#f1d097` até `#dbad66`, texto `#251c10` | Calcular, confirmar e prosseguir                         |
| Foco de teclado            | `#f2c47c`                                | Contorno de 2 px, afastado 4 px                          |
| Meta obrigatória na prévia | `#a9b8e5`, valor `#acbcf3`               | Destacar os atributos solicitados                        |
| Desejável e proibido       | `#8dd4b5`, `#f59386`                     | Reforçar a etiqueta textual da condição                  |
| Propriedades               | `#78c5ea`, `#f08880`, `#bf9de5`          | Movimento ou gelo, vida ou fogo, encaixes ou componentes |

O tom da condição aparece junto da palavra correspondente. O ícone de uma propriedade compartilha cor com propriedades relacionadas. A identificação continua dependendo do texto. Para raridade, use as etiquetas Normal, Mágico, Raro e Único. Não deduza raridade a partir da ilustração ou da moldura dourada.

## Tipografia e geometria

- Inter 400, 500, 600 e 700 para navegação, corpo e formulários. Texto base de 14 px, entrelinha 1,55. Metadados de 12 px. Use o tamanho de legenda para informação de apoio.
- Source Serif 4, peso 500, para títulos de página e seção. No desktop, o título principal varia entre 35 e 46 px, e os títulos de seção usam 23 px.
- Cinzel nos nomes destacados, 700 na marca e 600 no nome da base. A tipografia decorativa fica reservada aos títulos curtos.
- A área principal tem largura máxima de 1.192 px. Em telas grandes, a coluna da edição usa 1,57 parte e a lateral uma parte, com 26 px de separação. O painel lateral acompanha a rolagem quando cabe. O cabeçalho de 74 px usa até 1.320 px.
- Seções de configuração usam recuo lateral de 27 px. As linhas de propriedades têm altura mínima de 54 px e intervalo de 8 px. Campos paralelos usam intervalo de 16 px. O raio aumenta de 6 px nos controles para 10 ou 12 px nos painéis.
- Fontes locais via Fontsource e arte local em `apps/web/public/art`. O tema escuro preserva contraste entre o cenário e os painéis opacos. O fallback para categorias sem arte própria é um glifo de gema.

## Adaptação por tela

As medidas referem-se a pixels CSS. O layout usa a largura disponível para manter os controles na ordem de leitura.

| Condição                                  | Disposição                                                                                                                                                                                   |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A partir de 1.600 px                      | A área de trabalho pode chegar a 1.240 px e a ilustração ganha altura.                                                                                                                       |
| De 876 a 1.190 px                         | Duas colunas. A separação diminui de 20 para 16 px. A largura mínima da lateral passa de 348 para 305 px em 1.030 px.                                                                        |
| De 876 px em diante com altura até 860 px | A barra usa 63 px. O espaçamento vertical das seções e a arte diminuem para manter a ação de cálculo visível em telas de notebook.                                                           |
| Até 875 px                                | Uma coluna de até 720 px. A prévia e as ações seguem o formulário na rolagem. A lateral perde a posição fixa.                                                                                |
| Até 740 px                                | A navegação ocupa uma segunda linha. O catálogo adota uma coluna. A quantidade, o preço e o subtotal das compras ficam abaixo do nome do recurso.                                            |
| Até 560 px                                | Margens de 14 px. Categoria e base ficam empilhadas. Cada propriedade tem pelo menos 76 px de altura, com prioridade e valor na segunda linha. Abaixo de 377 px, as margens caem para 10 px. |

O diálogo normal usa até 520 px e o amplo até 660 px. A altura máxima de 90% da janela dinâmica passa a 94% nas telas de até 560 px. O corpo rola abaixo do título e do botão de fechar. Buscas longas de materiais e modificadores preservam o campo de pesquisa acima dos resultados. Com `prefers-reduced-motion` ativo, o CSS remove as transições. O gráfico de probabilidade aparece sem animação.

## Padrões de interação

| Componente      | Comportamento esperado                                                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navegação       | Texto e ícone Lucide. A seção selecionada usa sublinhado dourado e `aria-current`.                                                                                                                                        |
| Botão           | [Button](../apps/web/components/ui/button.tsx) tem ação principal dourada, secundária contornada, discreta e só ícone. A principal da configuração ocupa a largura disponível. Use nomes acessíveis para ações sem texto. |
| Seletor         | Categoria e base abrem pesquisa. O seletor de prioridade é nativo. O botão de edição mostra nome, valor e lápis. Um X separado remove somente aquela condição.                                                            |
| Número          | O rótulo especifica nível, valor, quantidade ou gasto. Em preço manual, vazio preserva a fonte automática. Zero significa preço informado de zero. O estoque é inteiro e não negativo.                                    |
| Prévia          | Nome oficial, requisitos e metas em linhas curtas. O nível exigido para equipar o item difere do iLvl mínimo da receita. Separar propriedade implícita e metas.                                                           |
| Diálogo         | Radix Dialog com título anunciado, ação de fechar, navegação circular de foco e Escape. Após fechar, o foco deve voltar ao disparador quando ele continuar disponível.                                                    |
| Ajuda e tooltip | O gráfico usa tooltip com orçamento e chance. A versão inclui texto de ajuda no cabeçalho. Instruções de execução, alertas e limitações precisam permanecer acessíveis sem passar o mouse.                                |
| Comparação      | Em cada estratégia, identificar sequência, probabilidade com horizonte e gasto na unidade `ex`. Os percentis ficam sob **Distribuição dos gastos**. A lista de compras apresenta quantidades e custo adicional.           |
| Tutorial        | Número, nome, custo, requisitos, insumos e ação observada. Uma etapa com resultados alternativos exige escolher o que aconteceu no jogo. A folha lateral reúne item atual, gasto e saldo.                                 |

## Estados e formatação

- **Processando.** Identificar a operação e exibir `progress` com limite 100. Manter o botão de cancelar disponível.
- **Erro.** Combinar explicação com ação de recuperação. Usar `role="alert"` para uma falha impeditiva e `role="status"` para avisos sem interrupção. Não apresentar um indicador de sucesso em caso de erro de persistência.
- **Vazio.** Explicar se ainda não há histórico, se uma busca não encontrou opções ou se uma base não tem propriedades modeladas. Cada caso pede um próximo passo diferente.
- **Dados incompletos.** Um preço ausente aparece como “Sem preço”. A prévia pede uma cotação ou estoque. Pesos ausentes impedem a precisão numérica da rolagem. Uma estratégia limitada informa o alcance do cálculo.
- **Probabilidade.** A curva usa degraus para respeitar o saldo exigido em cada limiar. A exibição de chances positivas abaixo de 0,01% usa “< 0,01%”. Acima de 99,99% e abaixo de certeza usa “> 99,99%”. Preservar 0% e 100% para os extremos calculados.
- **Custo.** Valores usam a localidade pt-BR e até quatro casas decimais. Valores positivos inferiores a 0,0001 ex preservam a desigualdade. O cálculo mantém a precisão original. A hora do mercado usa America/Sao_Paulo.
- **Tradução.** A aplicação inicia em pt-BR. Os rótulos de navegação e criação estão em [pt-BR.json](../apps/web/messages/pt-BR.json). Os demais textos ainda incluem strings nos componentes. Uma nova localidade requer extraí-las e conferir plurais, números e tamanho dos rótulos.

## Verificação de contraste

Cálculo segundo a [luminância relativa da WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-relative-luminance) usando cores sólidas nominais. As amostras de texto principal, legenda e dourado sobre `#13191f` resultam em 14,11 para 1, 7,76 para 1 e 9,80 para 1. O texto escuro sobre a extremidade mais escura do botão principal atinge 8,13 para 1. O anel de foco sobre esse painel alcança 10,92 para 1. A medição não abrange toda composição com cenário, opacidade ou gradientes. Repetir a inspeção ao mudar os temas e conferir [contraste não textual e limites dos controles](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html). Os resultados são amostras, sem certificação de acessibilidade.

### Resultados com muitos ramos

O cartão de uma tentativa informa a origem dos pesos e mantém o iLvl escolhido perto do percentual. A comparação de estratégias imprime o saldo ao lado de chances acumuladas. Ramos com nomes parecidos exibem o verbo da decisão e a etapa correspondente. A busca de resultados informa a quantidade restante em região de status. A [revisão](agents/UX_REVIEW.md) descreve os atalhos de teclado e a ordem das ações em telas estreitas.
