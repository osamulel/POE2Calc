# Revisão de dados das regras de craft

**Engenharia de dados · 14/12/2026 · [1.0.0 Hotfix 9](../GAME_VERSION.md)**

Revisei as [regras de remoção e substituição](../../packages/crafting-engine/affix-removal.ts) conforme a [seção 18.2](../REQUIREMENTS.md#182-revisão-cruzada). Encontrei suporte nos dados para **147 dos 152 pares** de ação e classe do [registro da extensão](../../tests/crafting/validated-affix-extension.json). São 95 pares de essência e 52 de Crystallisation em 27 classes. A [matriz](../ITEMS_MATRIX.md) passou de 3.402 para 3.549 pares verificados. As receitas com pesos estimados permanecem em contagem separada.

Conferi os hashes de `Essence.lua` do Path of Building e de `base_items.json`, `item_classes.json`, `mods.json` e `mods_by_base.json` do RePoE com o [manifesto](../../data/reference/sources.json). As 80 associações de Perfect Essences e 18 de Corrupted Essences coincidiam em ID, classe, lado, grupos, nível e estatísticas com o catálogo. Cada um dos 4.282 vínculos entre essência e base identificou uma única linha de destino. O nível da essência e o nível do modificador concedido podem diferir. O motor usa o segundo como limite conservador.

## Projeções sem pesos

Em uma conferência adicional, usei a primeira base de cada classe, rara de nível 82, com dois prefixos e dois sufixos naturais de grupos distintos. Para as 98 associações examinei a troca sem Omen e com cada lado de Crystallisation. Para uma peça por classe examinei as anulações de uma a três linhas, respeitando as restrições de lado. Enumerei as 1.324 saídas concretas dessas 294 trocas e 189 operações de anulação. Nas 30.452 comparações de presença, fratura, contagem e vagas, toda resposta conclusiva da projeção coincidiu com a saída correspondente. Quando restaram linhas de identidade desconhecida, a rolagem natural ficou bloqueada.

A conferência valida as garantias nesses estados. A identidade de uma linha removida ao acaso e a frequência de cada resultado continuam sem medição. Os [cinco casos pendentes](../research/AFFIX_EXTENSION.md#valores-divergentes-de-essence-of-hysteria) envolvem as faixas de Hysteria em Body Armour, Focus e Quiver, além dos dois Omens em Quiver. Nenhum desses casos entrou em `verified`.

A regressão versionada passou em 57 testes com `pnpm exec vitest run tests/crafting/affix-extension.test.ts tests/crafting/engine.test.ts tests/crafting/natural-pool.test.ts`. A enumeração adicional foi uma conferência pontual e não acrescenta casos à matriz.
