"""Cross all candidate actions and active classes. Unknown is distinct from excluded."""
from collections import Counter, defaultdict
from hashlib import sha256
import csv
import json
from check import DATA, REF, ROOT, ensure, read, validate


def estimated_coverage(catalog, actions, verified):
    """Audit the estimated route ledger independently of the stage badges."""
    run = read(DATA/'normalized/estimated-actions.json')
    script = 'scripts/validation/estimated-actions.ts'
    ensure(run['test'] == script and (ROOT/script).is_file()
           and run['meta'] == catalog['meta'] and run['pricePerUnit'] == 1,
           'Origem ou versão incorreta da auditoria probabilística')
    for field, source in [('weights', REF/'weights.json'), ('actions', REF/'actions.json'),
                          ('catalog', DATA/'current/catalog.json')]:
        ensure(run[field+'Sha256'] == sha256(source.read_bytes()).hexdigest(),
               f'{source.name} mudou. Revise e repita pnpm exec tsx {script} --write')
    profiles = read(REF/'weights.json')['basePools']
    base_classes = {b['id']: b['classId'] for b in catalog['bases']}
    actions_by_name = {a['name']: a for a in actions if a['availability'] == 'available'}
    expected = set()
    names = ['Orb of Transmutation', 'Orb of Augmentation', 'Regal Orb', 'Exalted Orb']
    for name in names:
        for prefix in ('', 'Greater ', 'Perfect '):
            action = actions_by_name[prefix+name]
            for cls in action['classIds']:
                expected.add((action['id'], None, cls))
                if name == 'Exalted Orb':
                    for side in ('Sinistral', 'Dextral'):
                        omen = actions_by_name[f'Omen of {side} Exaltation']
                        if cls in omen['classIds']:
                            expected.add((action['id'], omen['id'], cls))
    variants = defaultdict(Counter)
    per_class = defaultdict(Counter)
    paired = set()
    counts = Counter()
    for case in run['cases']:
        action, omen, cls = case['actionId'], case['omenId'], case['classId']
        ensure((action, omen, cls) in expected, f'Caso duplicado ou fora do escopo em {action}, {cls}')
        expected.remove((action, omen, cls))
        status = case['status']
        ensure(status in {'ESTIMATED', 'NO_ESTIMATES', 'NO_COMPLETE_DRAW'}, 'Situação inválida')
        variants[action, omen][status] += 1
        per_class[cls][status] += 1
        counts[status] += 1
        if status != 'ESTIMATED':
            continue
        base = case['baseId']
        ensure(base_classes.get(base) == cls and profiles.get(base) == case['pool']
               and 0 < case['acceptedWeight'] < case['totalWeight'] and case['eligible'] >= 1
               and (case['eligible'] > 1 or 'goalMin' in case)
               and case['step'].startswith('roll-'), f'Caso estimado inválido em {base}')
        paired.add((action, cls))
        if omen:
            paired.add((omen, cls))
    ensure(not expected, 'Faltam casos da auditoria probabilística')
    for _, cls in paired:
        per_class[cls]['pairs'] += 1
    families = {a['id']: a['family'] for a in actions}
    return {
        'source': 'data/normalized/estimated-actions.json', 'test': script,
        'cases': len(run['cases']), 'counts': counts, 'pairs': len(paired),
        'actions': len({action for action, _ in paired}),
        'classes': len({cls for _, cls in paired}),
        'alsoVerified': len(paired & verified),
        'pairsByFamily': Counter(families[action] for action, _ in sorted(paired)),
        'byClass': per_class,
        'byVariant': [dict(actionId=a, omenId=o, **counts) for (a, o), counts in variants.items()],
    }

d = validate(DATA/'current/catalog.json')
inventory = read(DATA/'normalized/inventory.json')
if inventory['meta']!=d['meta']:
    raise ValueError('Inventário e catálogo devem pertencer à mesma revisão')
actions = read(REF/'actions.json')
cases = REF/'validated-cases.json'
evidence = read(cases) + read(REF/'validated-research.json')
for extra in ('tests/crafting/validated-engine.json','tests/integration/qa-cases.json',
              'tests/crafting/validated-affix-extension.json','tests/integration/validated-necromancy.json',
              'tests/crafting/validated-services.json','tests/crafting/validated-well.json','tests/crafting/validated-catalysts.json'):
    if (ROOT/extra).exists():
        evidence.extend(read(ROOT/extra))
allowed = {(action['id'],cls) for action in actions if action['availability']=='available' for cls in action['classIds']}
for case in evidence:
    if (case['actionId'],case['classId']) not in allowed:
        raise ValueError('Caso sem vínculo com ação disponível '+case['actionId'])
by_pair = defaultdict(list)
for row in evidence:
    if row['patch']!=d['meta']['patch'] or not (ROOT/row['test']).is_file():
        raise ValueError('Caso sem evidência arquivada ou de outro patch')
    by_pair[(row['actionId'],row['classId'])].append(row)
classes = {row['id']:row['name'] for row in d['classes']}
basecount = Counter(b['classId'] for b in d['bases'])
tiers = {t['id'] for m in d['modifiers'] for t in m['tiers']}
unknown = {t['id'] for m in d['modifiers'] for t in m['tiers'] if t['weight'] is None}
summary = {'patch':d['meta']['patch'], 'incomplete':True,'bases':len(d['bases']),
           'classes':len(classes),'modifiers':len(d['modifiers']),'tiers':len(tiers),
           'unknownWeights':len(unknown),'actions':len(actions),
           'pairs':Counter(),'byClass':defaultdict(Counter),'byFamily':defaultdict(Counter)}
stages = ('engine','planner','tutorial','verified')
ids = {stage:set() for stage in stages}
summary['pairsByStage']=Counter()
matrix = DATA/'normalized/matrix.csv'
with matrix.open('w',newline='') as f:
    w = csv.writer(f)
    w.writerow(['actionId','family','classId','availability','scope','ref','proof',*stages])
    for action in actions:
        for cls in classes:
            if action['availability']=='unavailable':
                status='excluded'
            elif action['availability']=='available' and cls in action['classIds']:
                status='conditional'
            else:
                status='unknown'
            pair = (action['id'],cls)
            records = by_pair.get(pair,[])
            badges = []
            for stage in stages:
                found=any(all(c.get(s) for s in stages[:stages.index(stage)+1]) for c in records)
                if found:
                    ids[stage].add(action['id'])
                    summary['pairsByStage'][stage]+=1
                badges.append('yes' if found else 'pending')
            w.writerow([action['id'],action['family'],cls,action['availability'],status,
                        'actions.json#'+action['id'],','.join(c['test'] for c in records),*badges])
            summary['pairs'][status]+=1
            summary['byClass'][cls][status]+=1
            summary['byFamily'][action['family']][status]+=1
            if badges[-1]=='yes':
                summary['byClass'][cls]['verified']+=1
                summary['byFamily'][action['family']]['verified']+=1
summary['families']=len(summary['byFamily'])
summary['actionsByStage']={k:len(v) for k,v in ids.items()}
summary['availability']=Counter(a['availability'] for a in actions)
summary['unresolvedEssenceEffects']=len(inventory['unresolvedEssenceEffects'])
summary['missingCases']=[a['id'] for a in actions if a['availability']!='unavailable' and a['id'] not in ids['verified']]
verified = {pair for pair, cases in by_pair.items() if any(all(c.get(s) for s in stages) for c in cases)}
estimated = estimated_coverage(d, actions, verified)
summary['estimatedNatural'] = estimated
out=DATA/'normalized/coverage.json'
out.write_text(json.dumps(summary,indent=2,ensure_ascii=False)+'\n')
counts=summary['pairs']
rows=[
'# Cobertura de itens e resultados',
'',
f'Gerado por `pnpm data:coverage` para {d["meta"]["patch"]} em {d["meta"]["league"]}.',
'',
f'Os {inventory["rawBases"]} registros brutos e {inventory["rawModifiers"]} modificadores de todos os domínios incluem resíduos, monstros, placeholders e conteúdo de outros sistemas. Eles não são denominadores de cobertura do jogo. A completude global segue indeterminada.',
'',
f'O catálogo inclui {len(classes)} classes com {len(d["bases"])} bases ou recursos, {len(d["modifiers"])} famílias de afixos por pool e {len(tiers)} IDs de mod distintos. {len(inventory["pobVerifiedIds"])} IDs coincidiram em posição, tipo e nível com ModItem do Path of Building. Há {len(unknown)} IDs sem peso conhecido.',
'',
f'Há {len(d["essences"])} essências com pelo menos uma associação e {len(inventory["unresolvedEssenceEffects"])} efeitos pendentes entre todas as classes brutas. Há ainda {len(inventory["unverifiedUniques"])} entradas de únicos sem validação de origem. Consulte `data/normalized/inventory.json` para exclusões, IDs e motivos.',
'',
f'Foram cruzados {len(actions)} registros de ação e {len(classes)} classes, totalizando {sum(counts.values())} pares. {counts["conditional"]} são condicionais, {counts["unknown"]} aguardam evidência e {counts["excluded"]} são excluídos por indisponibilidade da ação.',
'',
'Cada linha de `data/normalized/matrix.csv` remete ao ID em `data/reference/actions.json`, com variante, fontes, acesso, recursos, efeito, distribuição e motivo. “Condicional” significa que há indício de uso nessa classe e que a base e o estado ainda precisam passar pelas regras. Uma classe omitida não implica proibição.',
'',
'As colunas de validação contabilizam apenas evidências cadastradas em `data/reference/validated-cases.json`, `data/reference/validated-research.json` e, quando presentes, `tests/crafting/validated-engine.json`, `tests/crafting/validated-affix-extension.json`, `tests/crafting/validated-services.json`, `tests/crafting/validated-well.json`, `tests/crafting/validated-catalysts.json`, `tests/integration/qa-cases.json` e `tests/integration/validated-necromancy.json`. Para Necromancy, os casos verificam a aplicação com o material e a reserva do lado até a observação. A distribuição das ofertas permanece desconhecida. Um teste avulso não prova cobertura de toda a classe. Sem caso registrado, uma integração existente continua pendente de auditoria. `data/normalized/coverage.json` lista os IDs sem caso vinculado.',
'',
'| Etapa com evidência | Ações com caso | Fração do inventário de ações | Pares com caso |',
'|---|---:|---:|---:|']
for stage in stages:
    rows.append(f'| {stage} | {len(ids[stage])} | {len(ids[stage])/len(actions):.1%} | {summary["pairsByStage"][stage]} |')
rows.extend(['','## Inventário por classe','','| Classe | ID | Bases | Afixos por pool | Condicionais | Desconhecidos | Excluídos | Verificados |','|---|---|---:|---:|---:|---:|---:|---:|'])
for cls,name in classes.items():
    c=summary['byClass'][cls]
    mods=sum(cls in m['classIds'] for m in d['modifiers'])
    rows.append(f'| {name} | `{cls}` | {basecount[cls]} | {mods} | {c["conditional"]} | {c["unknown"]} | {c["excluded"]} | {c["verified"]} |')
rows.extend(['','## Pares por família','','| Família | Condicionais | Desconhecidos | Excluídos | Verificados |','|---|---:|---:|---:|---:|'])
for fam,c in sorted(summary['byFamily'].items()):
    rows.append(f'| {fam} | {c["conditional"]} | {c["unknown"]} | {c["excluded"]} | {c["verified"]} |')
totals = estimated['counts']
rows.extend([
    '', '## Adições de afixos com pesos estimados', '',
    f'O [teste de receitas](../{estimated["test"]}) encontrou **{totals["ESTIMATED"]} casos com receita em {estimated["cases"]} combinações de variante e classe** ({totals["ESTIMATED"]/estimated["cases"]:.1%}). Cada caso usa um item inicial permitido e [pesos comunitários](research/WEIGHTS_DATA.md). O único preço de teste é 1 Exalted por unidade de cada recurso. O orçamento cobre uma aplicação. A prova confere candidatos, chance, transição, compra, instruções e avanço do tutorial tanto no acerto quanto na falha.',
    '',
    f'As receitas cobrem {estimated["actions"]} ações em {estimated["classes"]} classes e {estimated["pairs"]} pares distintos de ação e classe. Uma combinação com Omen contribui para o par da moeda e o do Omen. Desses pares, {estimated["alsoVerified"]} já têm evidência verificada em outro caso. A auditoria de estimativas é separada das etapas acima e preserva os totais de `verified` e a matriz CSV.',
    '',
    f'Em {totals["NO_ESTIMATES"]} combinações a classe não tem conjunto de pesos utilizável. Em {totals["NO_COMPLETE_DRAW"]} a busca não encontrou uma rolagem com todos os pesos necessários. A seleção usa uma base representativa por conjunto e capacidade, do menor nível de base ao nível de item 83, e testa bloqueios de grupos com afixos já presentes. As lacunas indicam o alcance desse teste. O resultado de uma base preparada não assegura o mesmo resultado em uma base limpa.',
    '',
    'O teste considera o limite de cada lado da base. No Penumbra Amulet, um sufixo já presente ocupa a única vaga de sufixo após o uso de Regal. Em varinhas e cajados de nível de item 1, o Omen de prefixo pode deixar um único tier de Mana elegível. Nesses casos `goalMin` exige o valor máximo do intervalo e a probabilidade usa valores inteiros equiprováveis.',
    '',
    f'O [registro por variante e classe](../{estimated["source"]}) identifica base, nível, afixos iniciais, alvo, pesos aceitos e totais de cada caso bem-sucedido. `NO_ESTIMATES` e `NO_COMPLETE_DRAW` identificam as duas pendências. Reproduza com `pnpm exec tsx {estimated["test"]}`. Após revisar mudanças de catálogo ou de pesos, regenere com `pnpm exec tsx {estimated["test"]} --write` e `pnpm data:coverage`.',
    '',
    '| Moeda | Omen | Com receita | Sem estimativas | Sem sorteio completo |',
    '|---|---|---:|---:|---:|',
])
action_names = {a['id']: a['name'] for a in actions}
for c in estimated['byVariant']:
    rows.append(f'| {action_names[c["actionId"]]} | {action_names.get(c["omenId"], "—")} | {c.get("ESTIMATED", 0)} | {c.get("NO_ESTIMATES", 0)} | {c.get("NO_COMPLETE_DRAW", 0)} |')
rows.extend(['', '| Classe | Pares distintos com receita | Variantes com receita | Sem estimativas | Sem sorteio completo |',
             '|---|---:|---:|---:|---:|'])
for cls, c in sorted(estimated['byClass'].items()):
    rows.append(f'| `{cls}` | {c["pairs"]} | {c["ESTIMATED"]} | {c["NO_ESTIMATES"]} | {c["NO_COMPLETE_DRAW"]} |')
(ROOT/'docs/ITEMS_MATRIX.md').write_text('\n'.join(rows)+'\n')
print(out,matrix,counts)
