"""Reconcile current RePoE, Path of Building and NeverSink facts without running Lua."""
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts/ingestion'))
from sync import RAW, PIN, VERSION, POB_BASES, collect, digest

OUTPUT = ROOT / 'data/normalized'
GEMS = {'Active Skill Gem','Support Skill Gem','Meta Skill Gem'}
UNCUT = {'UncutSkillGemStackable','UncutReservationGemStackable','UncutSupportGemStackable'}
FILTERED = {'StackableCurrency','Omen','SoulCore','Relic','TowerAugmentation','BrequelFruit',
            'AtlasCurrency','IncubatorStackable','PinnacleKeyStackable','ItemisedSanctum','MapFragment','VaultKey','UltimatumKey','Breachstone'}
FACTS = ROOT / 'data/reference/patch-facts.json'
CURATION = json.loads(FACTS.read_text())
REMOVED = set(CURATION['exclude'])
CONFIRMED = set(CURATION['corroborated'])
VALUE = re.compile(r'\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(?<!\w)-?\d+(?:\.\d+)?')

def save(target, value):
    target.write_text(json.dumps(value, ensure_ascii=False, separators=(',',':'),allow_nan=False)+'\n')

def read(name):
    return json.loads((RAW / (name+'.json')).read_text())

def clean(text):
    # RePoE embeds tooltip targets as [id|label] or [label].
    return re.sub(r'\[(?:[^\[\]|]+\|)?([^\[\]|]+)\]',r'\1',text or '').strip()

def number(s):
    return float(s) if '.' in s else int(s)

def tier_row(key, row, tier):
    text = clean(row.get('text'))
    numbers = list(VALUE.finditer(text))
    low = high = None
    # Don't conflate internal raw units (e.g. centi-life) with displayed values.
    if len(row['stats']) == len(numbers) == 1:
        match = numbers[0]
        if match[1] is not None:
            low,high = sorted(map(number,match.groups()))
        elif row['stats'][0]['min']==row['stats'][0]['max']:
            low = high = number(match.group())
    return {'id':key,'tier':tier,'level':row['required_level'],'min':low,'max':high,
            'weight':None,'stats':row['stats'],'text':text, 'affix':row.get('name')}

def external_indices():
    # Restrict the parser to named records. Third-party Lua is never executed.
    items = {}
    for table in POB_BASES:
        raw = (RAW / (table+'.lua')).read_text()
        for key, body in re.findall(r'itemBases\["([^"]+)"\] = \{(.*?)\n\}', raw, re.S):
            fields = dict(re.findall(r'\n\s*(name|implicit) = "([^"]*)"',body))
            fields.update({k:int(v) for k,v in re.findall(r'\n\s*(spirit) = (\d+)',body)})
            fields['hidden'] = 'hidden = true' in body
            items[key] = fields
    gems = set(re.findall(r'gameId = "([^"]+)"',(RAW/'Gems.lua').read_text()))
    ns = set()
    for line in (RAW/'soft.filter').read_text().splitlines():
        if line.strip().startswith('BaseType'):
            ns.update(re.findall(r'"([^"]+)"',line.split('#',1)[0]))
    return items,gems,ns

def select_base(key, item, pob, gemids, gems, ns):
    cls = item['item_class']
    name = item['name']
    if item['release_state']!='released':
        return item['release_state']
    if name.removeprefix('Runeforged ') in REMOVED:
        return 'ggg-removed'
    if not name.strip() or any(w in name for w in ('[DNT','{0}','[UNUSED]')):
        return 'placeholder'
    if 'demigods' in item['tags'] or 'Demigod' in key or ('not_for_sale' in item['tags'] and cls not in {'Jewel','ItemisedSanctum','UltimatumKey','AtlasCurrency'}):
        return 'special-source'
    if cls in GEMS:
        gem = gems.get(key,{})
        if gem.get('is_lineage') and name in ns:
            return None
        if not gem.get('crafting_level') or (key not in gemids and name not in CONFIRMED):
            return 'uncertain-gem'
        return None
    if cls in UNCUT and 'Quest' not in key:
        return None
    if cls in FILTERED:
        if key.endswith('Bench') or 'Quest' in key or 'InProgress' in key:
            return 'nonstandard-resource'
        if name in ns or name in CONFIRMED:
            return None
        if key=='Metadata/Items/Pinnacle/MothersoulCombined':
            # Cradle and Spark reference one another. A matching 1.0 trade record
            # corroborates the resulting Core, but is insufficient on its own.
            trading = json.loads((ROOT/'data/reference/market/observed.json').read_text())
            if trading['patch']==json.loads(VERSION.read_text())['patch'] and trading['items'].get(key)==name:
                return None
        return 'unconfirmed-resource'
    if cls=='Map' and re.fullmatch(r'Metadata/Items/Maps/MapKeyTier\d+',key):
        return None
    if cls=='Expedition2Logbooks' and key.endswith('/Expedition2Logbook'):
        return None
    if key not in pob:
        return 'unconfirmed-class-or-base'
    if pob[key]['hidden'] or 'Unique' in key or name.startswith('Runemastered'):
        return 'hidden-or-exclusive'
    if name!=pob[key].get('name'):
        return 'conflicting-name'
    if 'Cruel' in key and name not in ns:
        return 'uncertain-legacy'
    return None

def make_base(key, item, pob, gems, augments):
    cls = item['item_class']
    props = dict(item.get('properties',{}))
    aux = pob.get(key,{})
    if 'spirit' in aux:
        props['spirit'] = aux['spirit']
    if item.get('skills_granted'):
        props['skills_granted'] = item['skills_granted']
    if cls in GEMS:
        gem = gems[key]
        props.update({k:gem[k] for k in ('crafting_level','gem_type','is_lineage','crafting_types','tags','requirement_weights') if k in gem})
    if key in augments:
        props['augmentEffects'] = augments[key]['categories']
        props.update({k:augments[key][k] for k in ('required_level','type_id','type_name','limit') if k in augments[key]})
    return {'id':key,'classId':cls,'name':item['name'],'tags':list(dict.fromkeys(item['tags'])),
            'level':item['drop_level'] if cls not in GEMS|UNCUT else None,
            'requirements':item.get('requirements',{}),'properties':props,
            'implicitIds':item['implicits'],'implicits':aux.get('implicit','').split('\\n') if aux.get('implicit') else []}

def essence_rows(bases, mods):
    by_class = defaultdict(set)
    for key,item in bases.items():
        by_class[item['classId']].add(key)
    rows = []
    missing = []
    for line in (RAW/'Essence.lua').read_text().splitlines():
        found = re.match(r'\s*\["([^"]+)"\] = \{ name = "([^"]+)".*?tierLevel = (\d+), mods = (.*)',line)
        if not found:
            continue
        key,name,level,body = found.groups()
        effects = {}
        for cls,mid in re.findall(r'\["([^"]+)"\] = "([^"]+)"',body):
            row = mods[mid]
            if (key not in bases or cls not in by_class or not row.get('text') or
                row['generation_type'] not in ('prefix','suffix') or mid.startswith('EssenceDisplay')):
                missing.append([key,cls,mid])
                continue
            effects[cls] = mid
        if effects:
            if bases[key]['name']!=name:
                raise ValueError(f'Nome divergente de essência em {key}')
            rows.append({'id':key,'name':name,'tierLevel':int(level),'mods':effects})
    return rows,missing

def make_modifiers(base_items, classes, pools, mods, bases, essences):
    # A pool is bound to the ordered *original* tag list, including repeated tags.
    # Different base pools may give the same GGG modifier a different relative tier.
    base_by_class = defaultdict(set)
    membership = defaultdict(set)
    pool_cache = {}
    for key,base in bases.items():
        cls = base['classId']
        base_by_class[cls].add(key)
        raw = base_items[key]
        signature = (classes[cls]['name'],','.join(raw['tags']))
        if signature not in pool_cache:
            group = pools[signature[0]][signature[1]]
            by_effect = defaultdict(set)
            for side in ('prefix','suffix'):
                for tier_map in group['mods'].get(side,{}).values():
                    for mid,level in tier_map.items():
                        row = mods[mid]
                        if row['generation_type']!=side or level!=row['required_level']:
                            raise ValueError(f'Divergência de posição ou nível em {mid}')
                        if not row.get('text') or not row['groups']:
                            continue
                        effect = (side,tuple(row['groups']),row['type'],tuple(x['id'] for x in row['stats']))
                        by_effect[effect].add(mid)
            pool_cache[signature] = [tuple(sorted(ids)) for ids in by_effect.values()]
        for ids in pool_cache[signature]:
            membership[('natural',ids)].add(key)
    present = defaultdict(set)
    for (_,ids), keys in membership.items():
        for mid in ids:
            present[mid].update(keys)
    for essence in essences:
        for cls,mid in essence['mods'].items():
            absent = base_by_class[cls]-present[mid]
            if absent:
                membership[('essence',(mid,))].update(absent)
    result = []
    for (origin,ids), keys in sorted(membership.items()):
        ranked = sorted(ids,key=lambda i:(-mods[i]['required_level'],i))
        best = mods[ranked[0]]
        levels = {mods[i]['required_level'] for i in ranked}
        ordinal = origin=='natural' and len(levels)==len(ids)
        tiers = [tier_row(mid,mods[mid],rank if ordinal else None) for rank,mid in enumerate(ranked,1)]
        classes_for_mod = sorted({bases[k]['classId'] for k in keys})
        short = digest('|'.join(ids).encode())[:12]
        name = VALUE.sub('#',tiers[0]['text']).replace('\n',' · ')
        group = best['groups'][0]
        entry = {'id':f'{group}.{origin}.{short}', 'group':group,'groups':best['groups'],
                 'side':best['generation_type'],'name':name,'source':origin,
                 'tags':sorted({t for i in ranked for t in mods[i]['implicit_tags']}),
                 'classIds':classes_for_mod,'tiers':tiers}
        if any(not base_by_class[c]<=keys for c in classes_for_mod):
            entry['baseIds'] = sorted(keys)
        result.append(entry)
    return result

def build():
    manifest = collect(cache_only=True)
    version = json.loads(VERSION.read_text())
    if version['release']!=CURATION['release']:
        raise ValueError('A curadoria de itens não pertence a este patch.')
    base_items, classes, pools, mods, gems, augments = map(read,
        ['base_items','item_classes','mods_by_base','mods','skill_gems','augments'])
    pob, gemids, ns = external_indices()
    bases = {}
    dropped = defaultdict(list)
    for key,item in base_items.items():
        reason = select_base(key,item,pob,gemids,gems,ns)
        if reason:
            dropped[reason].append([key,item['item_class'],item['name']])
            continue
        base = make_base(key,item,pob,gems,augments)
        if not base['implicits']:
            base['implicits'] = [clean(mods[k].get('text')) or k for k in item['implicits'] if k in mods]
        bases[key] = base
    active = sorted({item['classId'] for item in bases.values()})
    essences, unresolved = essence_rows(bases,mods)
    modifiers = make_modifiers(base_items,classes,pools,mods,bases,essences)
    # Path of Building names its mod *type* 'group'. Exclusion groups are a
    # separate array in RePoE. Check the type, slot and level independently.
    pattern = re.compile(r'\s*\["([^"]+)"\] = \{ type = "([^"]+)".*?level = (\d+), group = "([^"]+)"')
    pobmods = {m[1]:m.groups()[1:] for row in (RAW/'ModItem.lua').read_text().splitlines()
               if (m:=pattern.match(row))}
    checked = set()
    for modifier in modifiers:
        for t in modifier['tiers']:
            mid = t['id']
            if mid in pobmods:
                if pobmods[mid] != (modifier['side'].capitalize(),str(t['level']),mods[mid]['type']):
                    raise ValueError(f'Tipo, posição ou nível divergente em {mid}')
                checked.add(mid)
    if not checked:
        raise ValueError('Sem referências cruzadas. Verifique o formato do PoB.')
    meta = {'patch':version['patch'],'league':version['league'],'build':manifest['build'],
            'updatedAt':version['checkedAt'],'sourceHash':digest(PIN.read_bytes()+FACTS.read_bytes()+(ROOT/'data/reference/market/observed.json').read_bytes())}
    catalog = {'meta':meta,'classes':[{'id':k,'name':classes[k]['name'] or k} for k in active],
               'bases':list(bases.values()),'modifiers':modifiers,'essences':essences}
    unique = [[k,row['item_class'],row['name']] for k,row in read('uniques').items() if not row.get('is_alternate_art')]
    scope = {'meta':meta,'rawClasses':{k:v['name'] for k,v in classes.items()},
             'pobVerifiedIds':sorted(checked),'rawBases':len(base_items),'rawModifiers':len(mods),
             'domains':Counter(m['domain'] for m in mods.values()),'unverifiedUniques':unique,
             'dropped':dropped,'unresolvedEssenceEffects':unresolved}
    OUTPUT.mkdir(exist_ok=True)
    save(OUTPUT/'catalog.json',catalog)
    save(OUTPUT/'inventory.json',scope)
    print(f"{len(active)} classes, {len(bases)} bases, {len(modifiers)} grupos por pool, {len(essences)} essências.")
    print('Quarentena:',{k:len(v) for k,v in dropped.items()})

if __name__ == '__main__':
    build()
