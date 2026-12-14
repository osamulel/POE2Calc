"""Compare a reviewed snapshot with staging. Activation is explicit and atomic."""
import argparse
import json
import os
from pathlib import Path
import sys
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'scripts/validation'))
from check import DATA, read, validate

def compare(before,after):
    result = {'from':before['meta'],'to':after['meta']}
    for key in ('classes','bases','modifiers','essences'):
        a,b = ({item['id']:item for item in row[key]} for row in (before,after))
        result[key] = {'added':sorted(b.keys()-a.keys()), 'removed':sorted(a.keys()-b.keys()),
                       'changed':sorted(i for i in a.keys()&b.keys() if a[i]!=b[i])}
    def weights(d):
        return {t['id']:t['weight'] for m in d['modifiers'] for t in m['tiers']}
    a,b=weights(before),weights(after)
    result['changedWeights'] = sorted(k for k in a.keys()&b.keys() if a[k]!=b[k])
    return result

def compare_estimates(before,after):
    """Compare numeric weights separately from mappings of bases to pools."""
    def delta(a,b):
        return {'added':sorted(b.keys()-a.keys()),'removed':sorted(a.keys()-b.keys()),
                'changed':{k:[a[k],b[k]] for k in sorted(a.keys()&b.keys()) if a[k]!=b[k]}}
    def values(row):
        return {name+'/'+tier:weight for name,pool in row['pools'].items()
                for tier,weight in pool['weights'].items()}
    return {'from':before['build'],'to':after['build'],
            'bases':delta(before['basePools'],after['basePools']),
            'poolTiers':delta(values(before),values(after))}

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before',type=Path,default=DATA/'current/catalog.json')
    parser.add_argument('--after',type=Path,default=DATA/'normalized/catalog.json')
    parser.add_argument('--activate',action='store_true')
    parser.add_argument('--weights-before',type=Path,default=DATA/'reference/weights.json')
    parser.add_argument('--weights-after',type=Path)
    args = parser.parse_args()
    if not args.after.exists():
        parser.error('Use pnpm data:sync para gerar a proposta ou indique --after.')
    result=compare(read(args.before),validate(args.after))
    if args.weights_after:
        candidate=read(args.weights_after)
        if any(candidate[k]!=result['to'][k] for k in ('patch','league','build','sourceHash')):
            parser.error('A tabela de pesos não pertence à revisão de destino.')
        result['communityEstimates']=compare_estimates(read(args.weights_before),candidate)
    target = DATA/'normalized/diff.json'
    target.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print('Relatório em',target)
    for key in ('classes','bases','modifiers','essences'):
        print(key,{k:len(v) for k,v in result[key].items()})
    if args.activate:
        active=DATA/'current/catalog.json'
        if active.exists():
            stamp=datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S%f')
            dst=DATA/'raw'/f'backup-{stamp}.json'
            dst.parent.mkdir(exist_ok=True)
            dst.write_bytes(active.read_bytes())
            print('Cópia de recuperação em',dst)
        pending=active.with_suffix('.candidate')
        pending.write_bytes(args.after.read_bytes())
        validate(pending)
        os.replace(pending,active)
