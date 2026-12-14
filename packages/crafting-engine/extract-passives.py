"""Generate the 1.0 ordered triples. Input snapshots are supplied locally, never fetched at runtime."""
import hashlib
import html
import json
import re
import sys
from pathlib import Path

if len(sys.argv) != 3:
    sys.exit('Usage: python3 extract-passives.py Liquid_Emotions.html tree.lua')
page, tree = (Path(file) for file in sys.argv[1:])
if hashlib.sha256(tree.read_bytes()).hexdigest() != '95be1a7d40147d3c8fab7ebed05458d4340882ba8b81c246952d1b03e603b135':
    sys.exit('Review tree.lua version against PathOfBuilding-PoE2 v0.26.0')
names = set(re.findall(r'\bname="([^"]+)"', tree.read_text()))
section = page.read_text().split('id="LiquidEmotionsPassives"')[1].split('id="LiquidEmotionsOnlyPassives"')[0]
rows = re.findall(r'<a class="PassiveSkills" [^>]*>([^<>]+)</a></div><div class="property">(.+?)</div>(.*?)(?=\n|<a class="PassiveSkills"|$)', section)
labels = {'Strike True': ('Accuracy Rating', 'Bleeding'), 'Devastation': ('Attack Area Damage', 'Fissure')}
combos, triples = {}, set()
for name, links, text in rows:
    name = html.unescape(name)
    ingredients = tuple(x.replace('_', ' ') for x in re.findall(r'class="BlightCraftingItems" href="([^"]+)"', links))
    if len(ingredients) != 3 or ingredients in triples or name not in names:
        sys.exit(f'Verify conflicting or missing passive {name}')
    if name in labels:
        label, = [x for x in labels[name] if x in html.unescape(re.sub('<[^>]+>', '', text))]
        name = f'{name} ({label})'
    if name in combos:
        sys.exit(f'Duplicate passive {name}')
    triples.add(ingredients)
    combos[name] = ingredients

if len(combos) != 959:
    sys.exit(f'Review patch before changing expected {len(combos)} entries')
Path(__file__).with_name('passives.json').write_text(json.dumps(combos, sort_keys=True, indent=2, ensure_ascii=False)+'\n')
print(f'{len(combos)} ordered combinations validated.')
