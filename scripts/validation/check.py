"""Offline referential, patch, pool and target checks. Never calls a network service."""
from collections import defaultdict
from hashlib import sha256
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT/'data'
REF = DATA/'reference'

def read(path):
    return json.loads(path.read_text())

def ensure(test,message):
    if not test:
        raise ValueError(message)

def index(rows):
    result = {row['id']:row for row in rows}
    ensure(all(result) and len(result)==len(rows)>0,'IDs ausentes ou duplicados')
    return result

def validate(path):
    d = read(path)
    version = read(REF/'version.json')
    meta = d['meta']
    facts = read(REF/'patch-facts.json')
    ensure(version['status']=='CONFIRMED' and version['release']==facts['release'],'Versão a revisar')
    ensure(all(meta[k]==version[k] for k in ('patch','league')), 'Versão divergente')
    ensure(meta['build']==read(REF/'sources.json')['build'] and meta['build'].startswith(version['release']+'.'),'Build incompatível')
    refhash = sha256(b''.join((REF/p).read_bytes() for p in ('sources.json','patch-facts.json','market/observed.json')))
    ensure(meta['sourceHash']==refhash.hexdigest(),'Fontes mudaram. Refaça a normalização.')
    cls = index(d['classes'])
    bases = index(d['bases'])
    modifiers = index(d['modifiers'])
    essences = index(d['essences'])
    actions = index(read(REF/'actions.json'))
    by_class = defaultdict(set)
    for key,b in bases.items():
        ensure(b['name'].removeprefix('Runeforged ') not in facts['exclude'], 'Item removido '+key)
        ensure(key.startswith('Metadata/') and b['classId'] in cls, 'Base inválida '+key)
        by_class[b['classId']].add(key)
    ensure(set(cls)==set(by_class),'Classe vazia')
    tiers = defaultdict(set)
    for key,m in modifiers.items():
        ensure(m['groups'][0]==m['group'] and m['side'] in ('prefix','suffix'),'Grupo ou posição '+key)
        ensure(bool(m['classIds']) and set(m['classIds'])<=cls.keys(),'Classes '+key)
        allowed = set.union(*(by_class[k] for k in m['classIds']))
        scoped = set(m.get('baseIds',allowed))
        ensure(scoped and scoped<=allowed and {bases[k]['classId'] for k in scoped}==set(m['classIds']), 'Pool '+key)
        index(m['tiers'])
        for i,t in enumerate(m['tiers'],start=1):
            ensure(t['weight'] is None,'Flag não é peso '+t['id'])
            ensure(t['tier'] in (i,None) and 0<=t['level']<=100,'Tier inválido '+t['id'])
            ensure((t['min'] is None and t['max'] is None) or t['min']<=t['max'],'Intervalo '+t['id'])
            ensure(not tiers[t['id']].intersection(scoped),'Tier ambíguo na base '+t['id'])
            tiers[t['id']].update(scoped)
    for key,item in essences.items():
        ensure(bases[key]['name']==item['name'] and item['mods'],'Essência '+key)
        for c,mid in item['mods'].items():
            ensure(c in cls and by_class[c]<=tiers[mid], 'Efeito incompatível '+mid)
    for key,a in actions.items():
        ensure(a['patch']==meta['patch'] and a['sources'] and a['reason'], 'Evidência ausente '+key)
        ensure(a['availability'] in ('available','unknown','unavailable'),'Disponibilidade '+key)
        if a['availability']=='available':
            ensure(set(a['classIds'])<=cls.keys(), 'Classe de ação '+key)
            ensure(set(a['resourceIds'])<=bases.keys(), 'Recurso de ação '+key)
            ensure(not a.get('outputId') or a['outputId'] in bases, 'Saída de ação '+key)
    print(f'OK {meta["patch"]} | {len(cls)} classes | {len(bases)} bases | {len(modifiers)} grupos | '
          f'{len(tiers)} IDs de mod | {len(essences)} essências | {len(actions)} ações')
    return d

if __name__=='__main__':
    validate(Path(sys.argv[1]) if len(sys.argv)>1 else DATA/'current/catalog.json')
