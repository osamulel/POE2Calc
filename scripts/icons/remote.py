"""Record exact CDN references only. No remote binaries are written to disk."""
from base64 import urlsafe_b64decode
from datetime import datetime, timezone
from hashlib import sha256
from html import unescape
from io import BytesIO
import json
import re
from time import sleep
from urllib.parse import quote, unquote
from urllib.request import Request, urlopen

DB = 'https://poe2db.tw/us/'
CDN = 'https://cdn.poe2db.tw/image/'
GGG = 'https://web.poecdn.com/'
SCOUT = 'https://api.poe2scout.com/poe2/Leagues/'
# Reviewed item pages where category listings show skill icons instead of inventory art.
DETAILS = {'Gem', 'Guarding_Arm', 'Alchemy_Shard', 'Prosperos_Coin',
           'Ice_Nova', 'Blasphemy', 'Close_Combat_I'}
# In case of a conflicting reference we also require the game's id and the
# preview of the individual item to agree with both the listing and RePoE.
REVIEW_PAGES = {'Metadata/Items/SoulCores/SoulCoreEnlighten': 'Soul_Core_of_Citaqualotl'}
GEM_LISTS = {'Gem', 'Skill_Gems', 'Spirit_Gems', 'Support_Gems', 'Meta_Skill_Gem', 'Lineage_Supports'}
GEM_CLASSES = {'Active Skill Gem', 'Meta Skill Gem', 'Support Skill Gem'}
SAMPLE = {'Rattling Sceptre', 'Stoic Sceptre', 'Rough Greaves', 'Essence of Command',
          'Greater Essence of Command', 'Omen of Sinistral Necromancy',
          'Omen of Sinistral Exaltation', 'Greater Exalted Orb', 'Ancient Jawbone',
          'Preserved Jawbone', 'Gnawed Jawbone'}


def fetch(url):
    request = Request(url, headers={'User-Agent': 'ExileForgeDataAudit/1.0 (non-commercial icon metadata)'})
    with urlopen(request, timeout=30) as response:
        if response.url != url:
            raise ValueError(f'Redirecionamento inesperado em {url}')
        return response.read()


def art_path(url):
    if url.startswith(CDN) and re.fullmatch(r'Art/2DItems/[A-Za-z0-9_% /-]+\.webp', url[len(CDN):]):
        return unquote(url[len(CDN):-5]) + '.dds'
    if url.startswith(GGG) and re.fullmatch(r'/?gen/image/[\w-]+/[0-9a-f]+/[\w-]+\.png', url[len(GGG):]):
        payload = json.loads(urlsafe_b64decode(url.split('/')[-3] + '===='))[-1]
        if payload.get('realm') == 'poe2':
            return 'Art/' + payload['f'] + '.dds'
    raise ValueError(f'URL de arte inválida: {url}')


def gem_links(html):
    # Keep the observed href, never construct an image URL. A label alone
    # can collide with a different item (e.g. Despair and Liquid Despair).
    for slug, text in re.findall(
            r'<a\b[^>]*?\bhref="(?:/us/)?([A-Za-z0-9_-]+)"[^>]*>([^<]+)</a>', html):
        name = unescape(text).strip()
        if slug.replace('_', ' ') == name.replace("'", ''):
            yield name, slug


def refresh(catalog, mapping, cache=None):
    meta = catalog['meta']
    sources, rejected, official, community = {}, {}, {}, {}
    def source(url, key):
        if cache:
            data = (cache / key).read_bytes()
        else:
            sleep(0.6)
            data = fetch(url)
        sources[url] = sha256(data).hexdigest()
        return data

    scout = SCOUT + quote(meta['league'], safe='') + '/Items'
    for row in json.loads(source(scout, 'scout.json')):
        key, url = row.get('BaseItemTypeId'), row.get('IconUrl')
        if key not in mapping or not url or row.get('Name'):
            continue
        if not url.startswith(GGG) or art_path(url) != mapping[key]['art']:
            rejected[key] = url
        elif key in official and official[key] != url:
            rejected[key] = url
        else:
            official[key] = url
    for key in rejected:
        official.pop(key, None)

    paths = {entry['art'] for entry in mapping.values()}
    classes = {row['name'].replace(' ', '_') for row in catalog['classes']}
    classes.update({'Spirit_Gems', 'Lineage_Supports', 'Liquid_Emotions'})
    pages = set(re.findall(r'href="([A-Za-z_]+)"', source(DB + 'Items', 'Items').decode()))
    links = set()
    for page in sorted((pages & classes) | DETAILS | GEM_LISTS):
        html = source(DB + page, page).decode()
        if page in GEM_LISTS:
            links.update(gem_links(html))
        for url in re.findall(re.escape(CDN) + r'Art/2DItems/[A-Za-z0-9_%/-]+\.webp', html):
            art = art_path(url)
            if art in paths:
                community.setdefault(art, {'url': url, 'page': page})

    reviewed = {}
    for key, page in REVIEW_PAGES.items():
        if key not in rejected:
            continue
        row = community.get(mapping[key]['art'])
        html = source(DB + page, page).decode()
        if (row and f'>{key}<' in html and
                f'property="og:image" content="{row["url"]}"' in html):
            reviewed[key] = dict(page=page, url=row['url'])

    by_name = dict(sorted(links))
    gem_pages = {}
    for item in catalog['bases']:
        key = item['id']
        art = mapping[key]['art']
        page = by_name.get(item['name'])
        if (item['classId'] in GEM_CLASSES and page and key not in official
                and key not in rejected and art and art not in community):
            gem_pages[key] = dict(page=page, art=art)

    return dict(patch=meta['patch'], league=meta['league'], build=meta['build'],
                date=datetime.now(timezone.utc).date().isoformat(), sources=sources,
                rejected=rejected, official=official, community=community, reviewed=reviewed,
                gemPages=gem_pages)


def resolve(pin, meta, mapping):
    if any(pin[k] != meta[k] for k in ('patch', 'build', 'league')):
        raise ValueError('Atualize as fontes de arte para a versão ativa')
    result = {}
    for key, entry in mapping.items():
        url = pin['official'].get(key)
        if key in pin['rejected']:
            review = pin.get('reviewed', {}).get(key)
            if not review:
                continue
            if (url or review['page'] != REVIEW_PAGES.get(key)
                    or DB + review['page'] not in pin['sources']
                    or review['url'] != pin['community'].get(entry['art'], {}).get('url')):
                raise ValueError(f'Revisão de arte incompatível em {key}')
        if url:
            valid = url.startswith(GGG)
        else:
            row = pin['community'].get(entry['art'])
            if not row:
                continue
            url = row['url']
            valid = url.startswith(CDN) and DB + row['page'] in pin['sources']
        if not valid or art_path(url) != entry['art']:
            raise ValueError(f'Imagem incompatível em {key}')
        result[key] = url
    for key, row in pin.get('gemPages', {}).items():
        item = mapping.get(key)
        if (not item or item['classId'] not in GEM_CLASSES or key in result or key in pin['rejected']
                or row['art'] != item['art'] or not re.fullmatch(r'[A-Za-z0-9_-]+', row['page'])):
            raise ValueError(f'Página de gema incompatível em {key}')
    return result


def verify_sample(catalog, refs):
    from PIL import Image
    checks = {}
    for row in catalog['bases']:
        if row['name'] not in SAMPLE:
            continue
        url = refs[row['id']]
        data = fetch(url)
        with Image.open(BytesIO(data), formats=['PNG', 'WEBP']) as image:
            if not all(1 <= n <= 1024 for n in image.size) or image.n_frames != 1:
                raise ValueError(f'Imagem inválida em {url}')
            image.load()
            checks[row['id']] = dict(sha256=sha256(data).hexdigest(), width=image.width,
                                     height=image.height, format=image.format)
        sleep(.5)
    if len(checks) != len(SAMPLE):
        raise ValueError('Amostra de revisão incompleta')
    return checks
