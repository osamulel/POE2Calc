"""Cross all candidate actions and active classes. Unknown is distinct from excluded."""
from collections import Counter, defaultdict
import csv
import json
from check import DATA, REF, ROOT, read, validate

d = validate(DATA/'current/catalog.json')
inventory = read(DATA/'normalized/inventory.json')
if inventory['meta']!=d['meta']:
    raise ValueError('Inventário e catálogo devem pertencer à mesma revisão')
actions = read(REF/'actions.json')
cases = REF/'validated-cases.json'
evidence = read(cases) + read(REF/'validated-research.json')
for extra in ('tests/crafting/validated-engine.json','tests/integration/qa-cases.json',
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
'As colunas de validação contabilizam apenas evidências cadastradas em `data/reference/validated-cases.json`, `data/reference/validated-research.json` e, quando presentes, `tests/crafting/validated-engine.json`, `tests/crafting/validated-services.json`, `tests/crafting/validated-well.json`, `tests/crafting/validated-catalysts.json` e `tests/integration/qa-cases.json`. Um teste avulso não prova cobertura de toda a classe. Sem caso registrado, uma integração existente continua pendente de auditoria. `data/normalized/coverage.json` lista os IDs sem caso vinculado.',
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
(ROOT/'docs/ITEMS_MATRIX.md').write_text('\n'.join(rows)+'\n')
print(out,matrix,counts)
