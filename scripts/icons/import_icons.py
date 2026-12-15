"""Build a local icon index from pinned metadata and reviewed artwork only."""
import argparse
import remote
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
    parser.add_argument('--refresh-remote', action='store_true')
    parser.add_argument('--source-cache', type=Path)
    parser.add_argument('--verify-sample', action='store_true')
    args = parser.parse_args()
    if args.check and args.refresh_remote:
        parser.error('--check não atualiza referências')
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

    pin_file = ROOT / 'scripts/icons/remote.json'
    refs, remote_meta, rejected = {}, {}, set()
    gem_pages = {}
    if args.refresh_remote or pin_file.exists():
        pin = (remote.refresh(catalog, mapping, args.source_cache) if args.refresh_remote
               else json.loads(pin_file.read_bytes()))
        refs = remote.resolve(pin, catalog['meta'], mapping)
        gem_pages = pin.get('gemPages', {})
        rejected = set(pin['rejected'])
        if args.refresh_remote:
            previous = json.loads(pin_file.read_bytes()) if args.source_cache and pin_file.exists() else {}
            if (previous.get('sources') == pin['sources'] and not args.verify_sample
                    and all(previous.get(k) == pin[k] for k in ('patch', 'league', 'build'))
                    and remote.resolve(previous, catalog['meta'], mapping) == refs):
                pin['sample'] = previous['sample']
            else:
                pin['sample'] = remote.verify_sample(catalog, refs)
            save(pin_file, pin, False)
        elif args.verify_sample and remote.verify_sample(catalog, refs) != pin['sample']:
            raise ValueError('Amostra de ícones mudou')
        remote_meta = dict(date=pin['date'], sha256=digest(pin_file.read_bytes()))

    index, classes, total = {}, {}, Counter()
    for key, entry in mapping.items():
        options = overrides.get(key, by_art.get(entry['art'], set()))
        if len(options) == 1:
            index[key] = next(iter(options))
        elif not options and key in refs:
            index[key] = refs[key]
        url = index.get(key, '')
        ambiguous = len(options) > 1 or (not url and key in rejected)
        counts = Counter(ids=1, mapped=int(bool(entry['art'])), local=int(len(options) == 1),
                         official=int(url.startswith(remote.GGG)), optional=int(url.startswith(remote.CDN)),
                         missing=int(not url and not ambiguous), ambiguous=int(ambiguous))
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
    overlapping = set()
    for alias in aliases:
        for i, char in enumerate(alias):
            if char == '-' and alias[:i] in aliases:
                overlapping.update((alias, alias[:i]))
    for alias, ids in aliases.items():
        if len(ids) == 1 and ids[0] in index:
            index[alias] = index[ids[0]]
            # Magic keys join the base and tier with a dash. Skip overlapping slugs.
            if alias not in overlapping:
                index['magic:' + alias] = index[ids[0]]
    used = set(index.values()) & files.keys()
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
         origins=origins, remote=remote_meta, items=mapping), args.check)
    save(ROOT / 'data/normalized/gem-pages.json', dict(
        patch=catalog['meta']['patch'], build=catalog['meta']['build'], gemPages=gem_pages), args.check)
    ids = {url: i for i, url in enumerate(sorted(set(index.values())))}
    sample = {b['id']: b['name'] for b in catalog['bases'] if b.get('name') in remote.SAMPLE}
    save(WEB / 'lib/icons.json', dict(urls=list(ids), keys={k: ids[v] for k, v in index.items()},
                                      sample=sample, counts=total), args.check)
    print(dict(total))


if __name__ == '__main__':
    main()
