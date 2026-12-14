"""Auditoria offline das evidências. Falha mesmo com Python -O."""
from collections import Counter
import json
from pathlib import Path
import sys
from urllib.parse import urlparse

from bench import ROOT, build


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def validate(catalog):
    ref = read("data/reference/version.json")
    actions = read("data/reference/actions.json")
    recipes = read("data/reference/bench.json")
    market = read("scripts/research/exchange-evidence.json")
    passives = read("packages/crafting-engine/passives.json")
    resources = {r["id"]: r for r in catalog["bases"]}
    names = {r["name"] for r in resources.values()}
    classes = {r["id"] for r in catalog["classes"]}
    require(ref["status"] == "CONFIRMED" and ref["patch"] == catalog["meta"]["patch"]
            and ref["league"] == catalog["meta"]["league"], "Catálogo divergente de patch ou liga")
    require(len(ref["hotfixPostIds"]) == len(set(ref["hotfixPostIds"])) == ref["hotfix"],
            "Cadeia de hotfixes inconsistente")
    require(len(actions) == len({a["id"] for a in actions}), "ID duplicado no inventário")
    require(0 < len(market["ids"]) == len(set(market["ids"])), "IDs de mercado ausentes ou duplicados")
    ids = {a["id"] for a in actions}
    bench = {}
    forbidden = set()
    for a in actions:
        aid = a["id"]
        require(all(a[f] for f in ("name", "family", "origin", "requirement", "effect", "reason", "sources")), aid)
        require(a["patch"] == ref["patch"], aid)
        require(all(urlparse(s).scheme == "https" and urlparse(s).netloc for s in a["sources"]), aid)
        require(a["status"] in {"CONFIRMED", "CROSS_VALIDATED", "ESTIMATED", "UNVERIFIED", "UNKNOWN", "CONFLICTING"}, aid)
        require(a["availability"] in {"available", "unknown", "unavailable"}, aid)
        require(a["distribution"] in {"unknown", "choice", "deterministic", "observation", "conditional", "estimated"}, aid)
        if "nextAction" in a:
            require(a["nextAction"] in ids, aid)
        if a["distribution"] == "estimated":
            est = a["estimate"]
            require(est["status"] == "ESTIMATED" and est["scope"] and
                    est["destroyed"] == est["twiceCorrupted"] == 0.5, aid)
        if a["availability"] == "available":
            require(set(a["classIds"]) <= classes and set(a["resourceIds"]) <= resources.keys(), aid)
            require(a["status"] in {"CONFIRMED", "CROSS_VALIDATED"}, aid)
            if aid.startswith("use."):
                require(len(a["resourceIds"]) == 1 and resources[a["resourceIds"][0]]["name"] == a["name"], aid)
        if aid.startswith("use.") and a["availability"] == "unavailable":
            forbidden.add(a["name"])
            require(a["name"] not in names, "Recurso indisponível no catálogo ativo — " + a["name"])
        if aid.startswith("bench.") and "outputId" in a and a["distribution"] == "deterministic":
            require(a["availability"] == "available", aid)
            output = resources[a["outputId"]]["name"]
            require(output not in bench, aid)
            bench[output] = [resources[x]["name"] for x in a["resourceIds"]]
    require("Omen of Chaotic Quantity" in forbidden and "Vision Rune" in forbidden, "Revisar exclusões oficiais")
    require(recipes == build(), "Pares 3:1 divergentes da curadoria")
    require(len(bench) == len(recipes), "Reforjas sem vínculo com o inventário")
    for r in recipes:
        require(bench[r["output"]] == r["inputs"] and len(set(r["inputs"])) == 1
                and len(r["inputs"]) == 3 and r["output"] not in r["inputs"], r["output"])
    combos = list(map(tuple, passives.values()))
    require(len(combos) == len(set(combos)) == 959, "Contagem ou unicidade de alocações divergente")
    for name, triple in passives.items():
        require(len(triple) == 3 and set(triple) <= names and not any(i.startswith("Ancient") for i in triple), name)
    totals = Counter(a["availability"] for a in actions)
    print(f'{ref["patch"]} | {len(ids)} ações de referência {dict(totals)} | '
          f'{len(bench)} receitas 3:1 | {len(combos)} sequências de alocação')
    return totals


if __name__ == "__main__":
    validate(read(sys.argv[1] if len(sys.argv) > 1 else "data/current/catalog.json"))
