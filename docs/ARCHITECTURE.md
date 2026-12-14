# Arquitetura

O monorepo separa a interface, a orquestração HTTP e o processo de cálculo. A entrada e a saída são dados JSON. Uma única versão ativa é conferida no carregamento do catálogo.

```mermaid
flowchart LR
  Browser[Next.js e IndexedDB] --> API[Fastify]
  API --> Market[POE2 Scout]
  API --> Work[Jobs de cálculo]
  Work --> T[Thread local ou worker BullMQ]
  T --> Validate[Contratos Zod]
  Validate --> Craft[Regras e estados]
  Data[Catálogo em memória] --> Craft
  Craft --> Policy[Solver e políticas]
  Policy --> Recipe[Compras e tutorial]
  Recipe --> API
  API --> DB[(PostgreSQL)]
  Work --> Queue[(Redis)]
```

## Fronteiras

- **Web**. Next App Router em apps/web. A interface em React usa TanStack Query para catálogo e preços, Zustand e IndexedDB para preferências e sessões, React Hook Form na colagem do item, primitivas Radix e botão local baseado no padrão de composição shadcn/ui. A tradução usa next-intl com textos restantes em pt-BR. Recharts mostra a probabilidade por saldo como função em degraus. O navegador solicita o planejamento, acompanha o job por SSE com consulta periódica de contingência e pode cancelar. O avanço local usa a mesma função pura do endpoint do servidor.
- **API e worker**. Fastify publica [rotas tipadas](API.md), limites de entrada e progresso. A função service em packages/contracts seleciona uma operação. Os cálculos usam threads isoladas com limite de memória e tempo. O executor local atende uma instalação sem Redis. Na implantação com serviços, BullMQ coordena o processamento e o banco arquiva dados sob [migrations](DATABASE.md).
- **Dados**. packages/game-data verifica schema, patch e liga. A compilação do catálogo é separada do funcionamento normal. Em cada cálculo as informações já estão em memória. O preço é um retrato com origem e data independente do patch. As ofertas externas são explícitas, sem automatizar a página de Trade.
- **Domínio**. packages/domain expõe tipos. O motor gera ações, estados e dois grafos com os mesmos IDs. O grafo econômico inclui apenas transições com custo conhecido ou estoque suficiente. O de prévia usa uma unidade abstrata por ação. O solver pode ser testado em grafos sintéticos sem importar regras do jogo. O gerador de receitas projeta os mesmos IDs de estado e ação em passos legíveis, sem consultar IA.
- **Verificação**. A auditoria matemática usa testes de referência independentes. Os testes de ponta a ponta usam catálogo e API locais. A matriz separa o acesso ao recurso da validação do caminho ao tutorial. Vide [testes](TESTING.md), [auditoria](agents/MATH_AUDIT.md) e [comparações de desempenho](PERFORMANCE.md).

## Limites operacionais

A opção de uso em memória perde os jobs temporários quando o processo para. O histórico no dispositivo permanece independente desses jobs. Não há autenticação entre dispositivos. Para exposição em produção, proteja a borda e trate os riscos registrados em [implantação](DEPLOYMENT.md). A versão temporária para avaliação é pessoal. O projeto não foi publicado externamente.
