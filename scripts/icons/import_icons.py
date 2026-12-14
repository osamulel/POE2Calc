"""Build a local icon index from pinned metadata and reviewed artwork only."""
import argparse
from collections import Counter
from hashlib import sha256
import json
import re
import unicodedata
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'apps/web'
PUBLIC = WEB / 'public/items'


def digest(data):
    return sha256(data).hexdigest()


def save(path, value, check):
    data = (json.dumps(value, ensure_ascii=False, indent=2) + '\n').encode()
    if check:
        if path.read_bytes() != data:
            raise ValueError(f'Divergência em {path}')
    else:
        path.parent.mkdir(exist_ok=True, parents=True)
        path.write_bytes(data)


def artwork(directory, row, patch):
    from PIL import Image
    from io import BytesIO
    from datetime import date

    if row['patch'] != patch or not all(row[k].strip() for k in ('source', 'permission')):
        raise ValueError('Patch, origem e autorização obrigatórios')
    date.fromisoformat(row['date'])
    file = (directory / row['file']).resolve()
    if not file.is_relative_to(directory.resolve()):
        raise ValueError('Arquivo fora do pacote')
    data = file.read_bytes()
    if len(data) > 2_000_000 or digest(data) != row['sha256']:
        raise ValueError(f'Hash ou tamanho inválido em {file}')
    with Image.open(BytesIO(data), formats=['PNG', 'WEBP']) as image:
        if image.n_frames != 1 or not all(1 <= n <= 1024 for n in image.size):
            raise ValueError(f'Dimensões ou animação inválidas em {file}')
        image.load()
        name = f"{digest(data)}.{image.format.lower()}"
        return name, data, {k: row[k] for k in ('source', 'permission', 'date', 'sha256')} | {
            'width': image.width, 'height': image.height,
        }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--metadata', type=Path)
    parser.add_argument('--approved', type=Path)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    catalog = json.loads((ROOT / 'data/current/catalog.json').read_bytes())
    sources = json.loads((ROOT / 'data/reference/sources.json').read_bytes())
    source = sources['files']['base_items.json']
    data = args.metadata.read_bytes() if args.metadata else urlopen(source['url'], timeout=30).read()
    if sources['build'] != catalog['meta']['build'] or digest(data) != source['sha256']:
        raise ValueError('Metadados de outra versão')
    raw = json.loads(data)
    mapping = {}
    for item in catalog['bases']:
        key = item['id']
        if key in mapping or raw[key]['item_class'] != item['classId']:
            raise ValueError(f'ID duplicado ou classe divergente em {key}')
        visual = raw[key].get('visual_identity') or {}
        mapping[key] = dict(classId=item['classId'], variant=visual.get('id'), art=visual.get('dds_file'))

    approved = json.loads(args.approved.read_bytes()) if args.approved else []
    files, origins, by_art, overrides = {}, {}, {}, {}
    for row in approved:
        art = row['art']
        if not art or art != mapping[row['id']]['art'] or row['variant'] != mapping[row['id']]['variant']:
            raise ValueError('Referência de arte ou variante inválida')
        name, content, origin = artwork(args.approved.parent, row, catalog['meta']['patch'])
        files[name] = content
        scope = row.get('scope', 'id')
        if scope not in ('id', 'art'):
            raise ValueError('Escopo inválido')
        origins.setdefault(name, []).append(origin | dict(id=row['id'], art=art, scope=scope))
        if scope == 'art':
            by_art.setdefault(art, set()).add(name)
        else:
            overrides.setdefault(row['id'], set()).add(name)

    index, classes, total = {}, {}, Counter()
    for key, entry in mapping.items():
        options = overrides.get(key, by_art.get(entry['art'], set()))
        if len(options) == 1:
            index[key] = next(iter(options))
        counts = Counter(ids=1, mapped=int(bool(entry['art'])), available=int(len(options) == 1),
                         missing=int(not options), ambiguous=int(len(options) > 1))
        classes.setdefault(entry['classId'], Counter()).update(counts)
        total.update(counts)

    # Match domain.resourceId for existing market keys, never translated labels.
    aliases = {}
    for item in catalog['bases']:
        name = unicodedata.normalize('NFKD', item['name'])
        name = ''.join(c for c in name if not unicodedata.category(c).startswith('M'))
        key = re.sub('[^a-z0-9]+', '-', name.lower().replace("'", '').replace('’', '')).strip('-')
        if key:
            aliases.setdefault(key, []).append(item['id'])
    for alias, ids in aliases.items():
        if len(ids) == 1 and ids[0] in index:
            index[alias] = index[ids[0]]
            # Magic keys join the base and tier with a dash. Skip overlapping slugs.
            if not any(other.startswith(alias + '-') or alias.startswith(other + '-') for other in aliases):
                index['magic:' + alias] = index[ids[0]]
    used = set(index.values())
    stale = {p.name for p in PUBLIC.glob('*')} - used
    if stale:
        raise ValueError(f'Arquivos públicos sem referência, revisar antes de continuar: {stale}')
    for name in sorted(used):
        path = PUBLIC / name
        if args.check:
            if digest(path.read_bytes()) != name.split('.')[0]:
                raise ValueError(f'Cache corrompido em {path}')
        else:
            PUBLIC.mkdir(exist_ok=True, parents=True)
            path.write_bytes(files[name])
    save(ROOT / 'data/normalized/icons.json', dict(meta=catalog['meta'], source=source,
         paths=len({v['art'] for v in mapping.values()} - {None}), total=total, classes=classes,
         origins=origins, items=mapping), args.check)
    save(WEB / 'lib/icons.json', index, args.check)
    print(dict(total))


if __name__ == '__main__':
    main()
