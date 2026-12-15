# Decisões de engenharia

## 2026-12-14

- ADR 01. Preservar o repositório POE2Calc, usar apps separados e bibliotecas TypeScript no workspace. Os motores compartilham tipos por imports internos, sem publicação de pacotes. O catálogo sai de memória para o cálculo, sem SQL por estado.
- ADR 02. Restringir o catálogo do jogo a 1.0.0 Hotfix 9 na liga Conquerors of Wraeclast. Uma build de dados não é o número do hotfix. A presença de uma linha de dados não confirma disponibilidade. A conferência oficial precede a pesquisa.
- ADR 03. Separar solver de grafo, regras e linguagem do tutorial. O custo até o acerto e o gasto com limite de saldo têm horizontes diferentes. O cliente mostra o horizonte escolhido. Um preço ausente não é gratuito. Uma rota sem preço pode ser descrita com lacuna explícita e sem classificação econômica.
- ADR 04. Usar Node.js 24 e pnpm 11.25 com lockfile. Manter Next 16, React 19 e TypeScript 5.9, compatível com os consumidores. Serviços externos são opcionais no desenvolvimento. Priorizar a ativação isolada de regras com evidência e preservar o inventário completo como escopo.
- ADR 05. Dados de sessão no IndexedDB. O texto bruto do item serve à análise solicitada e não precisa ir a fontes externas de mercado. Sem login, pagamento ou publicação externa.
- ADR 06. Distinguir ação catalogada, acesso corroborado, operação com tutorial e cenário verificado. Um caso de teste exige classe, variante e referência do arquivo. A coluna de verificação exclui as ações de dupla corrupção com estimativa de sobrevivência.
- ADR 07. Representar um resultado desconhecido pela informação mínima garantida. A linha Desecrated oculta ocupa uma posição. A oferta do Well é uma decisão após observação. A identificação exige nova leitura. A extração e a conversão preservam somente a procedência e a lista obtida.
- ADR 08. Manter ouro como estoque separado. O serviço Reshape requer a tarifa observada e ouro suficiente. A tarifa de confirmação do Well é informada pelo jogador em ex e não é acumulável como estoque.
- ADR 09. Conservar saldo e registro de gastos ao replanejar. Em um empate de chance, custo e orçamento efetivo, preferir condições desejáveis garantidas nos sucessos das estratégias encontradas. Sinalizar os limites de busca e o custo mínimo conhecido mesmo na prévia sem preço.
- ADR 10. Hospedar a interface e o proxy no mesmo domínio. Testar sem infraestrutura remota e também com PostgreSQL e Redis em Compose. A entrega local não cria infraestrutura externa.

- ADR 11. Manter as estimativas comunitárias em arquivo independente e vinculado ao catálogo por patch, liga, build e hash. A ausência de um peso elegível exclui aquele sorteio. Só a entrada explícita do jogador permite completar dados no cenário manual de uma base.
- ADR 12. Tratar a peça que falhou como reservada, sem valor de revenda, salvo destruição expressa. A recuperação opcional após Regal observa o grupo sorteado e compara novas adições com a reposição. A chance da primeira peça encerra no primeiro abandono ou sucesso.
- ADR 13. Separar preço, estoque e filtros de compra por iLvl em alvos naturais. As ofertas observadas mantêm os atributos declarados. O avanço HTTP em modo de chance exige saldo atual inclusive em uma recompra.
- ADR 14. Registrar cenários estimados separadamente dos efeitos verificados. O relatório de aceite distingue uma tentativa em uma base, uma receita que cobre um par de ação e classe e a cobertura integral de todas as variantes.

- ADR 15. Separar caminhos até uma observação do grafo numérico. A reserva de vaga e o custo da aplicação são conhecidos. A geração de ofertas do Well e os sorteios sem pesos completos não recebem chances artificiais. A confirmação usa o servidor e o estado recebido do jogador.
- ADR 16. Preservar origem confirmada, categoria, lado, valores e fratura como dimensões independentes. Uma linha antiga sem origem é desconhecida. Diferenciar estoque de preço e vincular uma oferta específica à peça e ao mercado. Exigir nova conferência para chaves por posição.
- ADR 17. Relacionar arte por ID e variante, com manifesto e hash de arquivo autorizado. Usar identificação neutra até obter a imagem correta com permissão verificável.

## 2026-12-15 UTC

- ADR 18. Distinguir URLs confirmadas por ID e variante de páginas candidatas. Para as gemas sem imagem fixa, conferir a página individual apenas quando o usuário permitir a fonte e selecionar a gema. Não copiar o catálogo de imagens.
- ADR 19. Calcular a mediana dos menores preços por vendedor para bases comparáveis. Exigir pelo menos três vendedores, no máximo 30 minutos de idade e razão de até dois entre extremos. Esses cortes são escolhas conservadoras do projeto. Manter o feed opcional, o ajuste do jogador prioritário e o histórico de estimativas separado das preferências.
- ADR 20. Contar uma tentativa por primeira revelação completa do Well. Publicar a frequência observada a partir de 30 tentativas válidas e mostrar intervalo de Wilson de 95%. A coleta local é opcional. Preservar a ausência de distribuição geral, renovação e custo até o acerto no solver.
