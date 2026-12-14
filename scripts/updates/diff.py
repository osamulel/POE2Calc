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

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--before',type=Path,default=DATA/'current/catalog.json')
    parser.add_argument('--after',type=Path,default=DATA/'normalized/catalog.json')
    parser.add_argument('--activate',action='store_true')
    args = parser.parse_args()
    if not args.after.exists():
        parser.error('Use pnpm data:sync para gerar a proposta ou indique --after.')
    result=compare(read(args.before),validate(args.after))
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
