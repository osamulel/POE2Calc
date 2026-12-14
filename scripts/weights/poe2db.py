#!/usr/bin/env python3
"""Audit natural PoE2DB weights against the active catalog. Fetches stage a candidate only."""
import argparse
from collections import defaultdict
from datetime import datetime, timezone
from hashlib import sha256
from html import unescape
import json
from pathlib import Path
import re
import time
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "data/current/catalog.json"
APPROVED = ROOT / "data/reference/weights.json"
RAW = ROOT / "data/raw"
HOST = "https://poe2db.tw/us/"
# These are aliases or index pages, audited separately from the item pages.
REFERENCES = {"Modifiers", "Weightings", "Tower_Shields_str", "Tower_Shields_str_int",
              "Tower_Shields_str_dex", "Shields"}
ARMOUR = {"Body Armour", "Helmet", "Boots", "Gloves"}
BY_BASE = {"Jewel", "Relic", "TowerAugmentation", "AssassinCoin"}
SIDE = {"prefix": 1, "suffix": 2}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(content):
    return sha256(content).hexdigest()


def compact(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def source(base, classes):
    """Select pages by class or base before checking the source's own class and tag filters."""
    klass = base["classId"]
    tags = base["tags"]
    name = classes[klass]
    if klass in BY_BASE or "cannon" in tags:
        name = base["name"]
    if klass in ARMOUR:
        attr, = [tag[:-7] for tag in tags if re.fullmatch(r"(?:str|dex|int)(?:_(?:dex|int))*_armour", tag)]
        if attr == "str_dex_int" and klass != "Body Armour":
            # There is no three-attribute subclass page for these slots in /Modifiers.
            name = base["name"].removeprefix("Runeforged ")
        else:
            name += "_" + attr
    slug = name.replace(" ", "_").replace("'", "")
    require(re.fullmatch("[A-Za-z0-9_-]+", slug), f"Página inesperada {slug}")
    variant = ""
    if klass in {"Staff", "Wand"}:
        variant = next((tag for tag in tags if tag.endswith("_implicit_skill")), "")
    if klass == "Map":
        variant = next(tag for tag in tags if tag.startswith("map_key_"))
    return slug, slug + ("_" + variant if variant else "")


def universe(catalog):
    """Group bases only when their exact set of natural tiers agrees."""
    classes = {c["id"]: c["name"] for c in catalog["classes"]}
    modifiers = defaultdict(list)
    for mod in catalog["modifiers"]:
        if mod["source"] == "natural":
            for klass in mod["classIds"]:
                modifiers[klass].append(mod)
    groups = {}
    for base in catalog["bases"]:
        tiers = {}
        for mod in modifiers[base["classId"]]:
            if "baseIds" in mod and base["id"] not in mod["baseIds"]:
                continue
            for tier in mod["tiers"]:
                require(tier["id"] not in tiers, f"Tier duplicado em {base['id']}")
                tiers[tier["id"]] = (mod, tier)
        if not tiers:
            continue
        slug, pool = source(base, classes)
        group = groups.setdefault(pool, {"slug": slug, "tiers": tiers, "bases": []})
        require(group["tiers"].keys() == tiers.keys(), f"Conjuntos divergentes em {pool}")
        group["bases"].append(base)
    return groups


def collect(cache, slug, online, refresh):
    path = cache / (slug + ".html")
    if refresh or (online and not path.is_file()):
        # Pages are public, fetched serially. A refusal or rate limit stops the collection.
        time.sleep(1.5)
        url = HOST + ("weightings" if slug == "Weightings" else slug)
        request = Request(url, headers={
            "User-Agent": "ExileForgeDataAudit/1.0 (non-commercial mod research)"})
        with urlopen(request, timeout=35) as response:
            raw = response.read(8 * 1024 * 1024)
        require(0 < len(raw) < 8 * 1024 * 1024 and b"PoE2DB" in raw, f"HTML inválido em {slug}")
        partial = path.with_suffix(".partial")
        partial.write_bytes(raw)
        partial.replace(path)
    return path.read_bytes()


def view(raw):
    """Read the public ModsView JSON without executing page scripts."""
    parts = raw.decode("utf-8").split("new ModsView(")
    if len(parts) == 1:
        return {}, []
    require(len(parts) == 2, "Múltiplas tabelas ModsView na página")
    table, _ = json.JSONDecoder().raw_decode(parts[1].lstrip())
    if table == []:
        return {}, []
    return table, table["normal"]


def text_key(text):
    # The two sources can invert the endpoints of a reduction or reorder hybrid stats.
    text = re.sub(r"<br\s*/?>", "\n", text)
    text = unescape(re.sub(r"<[^>]*>", "", text)).replace("—", "-").replace("–", "-")
    text = re.sub(r"\((\d+)-(\d+)\)", lambda m: str(sorted(map(int, m.groups()))), text)
    return tuple(sorted("".join(line.lower().split()) for line in text.splitlines() if line.strip()))


def local_key(mod, tier, raw):
    return (SIDE[mod["side"]], tuple(sorted(mod["groups"])), tier["level"], tier["affix"],
            tuple(tag["tag"] for tag in raw["spawn_weights"]), tuple(raw["implicit_tags"]))


def public_key(row):
    return (int(row["ModGenerationTypeID"]), tuple(sorted(row["ModFamilyList"])),
            int(row["Level"]), row["Name"], tuple(row["spawn_no"]), tuple(row["fossil_no"]))


def estimate(row):
    # In this source JSON the numeric 0/1 flags also occur on otherwise weighted pages.
    value = row["DropChance"]
    if type(value) is int and value in (0, 1):
        return None
    require(isinstance(value, str) and value.isascii() and value.isdecimal(),
            f"Formato de DropChance exige revisão: {value!r}")
    return int(value) if int(value) > 1 else None


def matches(group, table, rows, mods):
    opt = table["opt"]
    filters = set((opt.get("tags") or "").split(",")) - {""}
    for base in group["bases"]:
        require(opt["ItemClassesCode"] == base["classId"] and filters <= set(base["tags"]),
                f"Classe ou tags divergentes em {base['name']}")
        if opt.get("BaseItemName"):
            require(table["baseitem"]["ItemType"] == base["id"], f"Base divergente em {base['id']}")
    indexed = defaultdict(list)
    for row in rows:
        indexed[public_key(row)].append(row)
    targets = defaultdict(list)
    for tier_id, (mod, tier) in group["tiers"].items():
        targets[local_key(mod, tier, mods[tier_id])].append(tier_id)
    weights = {}
    for key, ids in targets.items():
        require(len(ids) == 1 and len(indexed[key]) == 1,
                f"Correspondência ausente ou ambígua em {group['slug']} {ids}")
        row = indexed[key][0]
        weight = estimate(row)
        if weight is not None:
            tier = group["tiers"][ids[0]][1]
            require(text_key(tier["text"]) == text_key(row["str"]),
                    f"Texto ou intervalo divergente em {group['slug']} {ids}")
            weights[ids[0]] = weight
    return weights


def coverage(groups, pools):
    totals = defaultdict(int)
    classes, weighted_classes, tiers, weighted_tiers = set(), set(), set(), set()
    for name, group in groups.items():
        items = len(group["bases"])
        klass = group["bases"][0]["classId"]
        classes.add(klass)
        tiers.update(group["tiers"])
        weights = pools.get(name, {}).get("weights", {})
        totals["eligibleBases"] += items
        totals["eligiblePairs"] += items * len(group["tiers"])
        totals["matchedPairs"] += items * len(weights)
        if weights:
            weighted_classes.add(klass)
            weighted_tiers.update(weights)
            totals["matchedBases"] += items
            totals["completeBases" if len(weights) == len(group["tiers"]) else "partialBases"] += items
        else:
            totals["unweightedBases"] += items
    return dict(totals, eligibleClasses=len(classes), matchedClasses=len(weighted_classes),
                eligibleTiers=len(tiers), matchedTiers=len(weighted_tiers), matchedPools=len(pools))


def metadata(catalog):
    return {key: catalog["meta"][key] for key in ("patch", "league", "build", "sourceHash")}


def build(catalog, groups, cache, online, refresh):
    pin = json.loads((ROOT / "data/reference/sources.json").read_text())
    raw = (RAW / "mods.json").read_bytes()
    require(pin["build"] == catalog["meta"]["build"] and
            digest(raw) == pin["files"]["mods.json"]["sha256"], "RePoE divergente de sources.json")
    mods = json.loads(raw)
    bases, pools, sources = {}, {}, {}
    by_page = defaultdict(list)
    for name, group in groups.items():
        by_page[group["slug"]].append(name)
    for slug in sorted(REFERENCES | by_page.keys()):
        page = collect(cache, slug, online, refresh)
        table, rows = view(page)
        count = sum(estimate(row) is not None for row in rows)
        sources[slug] = {"sha256": digest(page), "rows": len(rows), "estimates": count}
        if count == 0:
            continue
        require(slug in by_page, f"Revisar nova página com pesos em {slug}")
        for name in by_page[slug]:
            group = groups[name]
            weights = matches(group, table, rows, mods)
            if weights:
                pools[name] = {"url": HOST + slug + "#ModifiersCalc", "sha256": digest(page),
                               "eligible": len(group["tiers"]), "matched": len(weights),
                               "weights": weights}
                for base in group["bases"]:
                    bases[base["id"]] = name
    latest = max((cache / (s + ".html")).stat().st_mtime for s in sources)
    return dict(metadata(catalog), quality="ESTIMATED", collectedAt=datetime.fromtimestamp(
        latest, timezone.utc).date().isoformat(), sources=sources, basePools=bases, pools=pools,
        coverage=coverage(groups, pools))


def validate(catalog, groups, data):
    """Offline integrity checks also work on a clean checkout without raw pages."""
    require(data["quality"] == "ESTIMATED" and metadata(catalog).items() <= data.items(),
            "Versão ou qualidade dos pesos divergente do catálogo")
    expected = REFERENCES | {g["slug"] for g in groups.values()}
    require(expected == data["sources"].keys(), "Inventário de páginas divergente")
    base_pools = {}
    for slug, evidence in data["sources"].items():
        require(re.fullmatch("[0-9a-f]{64}", evidence["sha256"]) and
                0 <= evidence["estimates"] <= evidence["rows"], f"Evidência inválida em {slug}")
    for name, pool in data["pools"].items():
        group = groups[name]
        slug = group["slug"]
        page = data["sources"][slug]
        weights = pool["weights"]
        require(pool["url"] == HOST + slug + "#ModifiersCalc" and page["sha256"] == pool["sha256"]
                and 0 < pool["matched"] == len(weights) <= page["estimates"]
                and pool["eligible"] == len(group["tiers"]) and weights.keys() <= group["tiers"].keys()
                and all(type(w) is int and w > 1 for w in weights.values()), f"Pool inválido em {name}")
        for base in group["bases"]:
            base_pools[base["id"]] = name
    require(base_pools == data["basePools"], "Associação de bases divergente")
    require(coverage(groups, data["pools"]) == data["coverage"], "Contagens divergentes")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check", action="store_true", help="Validar a tabela aprovada sem rede (padrão)")
    modes.add_argument("--fetch", action="store_true", help="Baixar páginas ausentes e gerar candidata")
    modes.add_argument("--refresh", action="store_true", help="Baixar todas as páginas e gerar candidata")
    modes.add_argument("--offline", action="store_true", help="Regerar candidata com o cache local")
    parser.add_argument("--cache", type=Path, default=RAW / "weights")
    args = parser.parse_args()
    current = json.loads(CATALOG.read_text())
    active = universe(current)
    if args.offline or args.fetch or args.refresh:
        args.cache.mkdir(parents=True, exist_ok=True)
        result = build(current, active, args.cache, args.fetch, args.refresh)
        validate(current, active, result)
        candidate = args.cache / "weights.candidate.json"
        candidate.write_text(compact(result) + "\n")
        print(candidate)
    else:
        result = json.loads(APPROVED.read_text())
        validate(current, active, result)
    print(result["coverage"])
