"""Confere cópias locais do texto visível da GGG sem automatizar APIs privadas."""
import argparse
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]


def check(notes, filter_notes):
    version = json.loads((ROOT / "data/reference/version.json").read_text())
    text = notes.read_text(encoding="utf-8")
    filters = filter_notes.read_text(encoding="utf-8")
    heads = set(re.findall(
        r"(?im)^(?:Content Update )?(\d+\.\d+\.\d+[a-z]?)(?:[ \t]+Hotfix(?:[ \t]+(\d+))?|[ \t]+(?:Patch Notes|— Path of Exile 2))[ \t]*[^\n]*$",
        text,
    ))
    hotfixes = {int(h or "1") for h in re.findall(
        rf"(?im)^{re.escape(version['release'])}[ \t]+Hotfix(?:[ \t]+(\d+))?[ \t]*$", text,
    )}
    unexpected = {v for v, h in heads if v != version["release"] and v.startswith("1.")}
    if not heads or unexpected or hotfixes != set(range(1, version["hotfix"]+1)):
        raise ValueError(f"Verificar a revisão oficial. Títulos observados {sorted(heads)}")
    required = [f"Content Update {version['release']}", version["league"]+" Challenge League",
                "Vision Runes can no longer be obtained", "Omen of Chaotic Quantity",
                "Fracturable Modifiers", "The Reforging Bench has been renamed",
                "Prospero's Coins were unable to generate"]
    missing = [part for part in required if part not in text]
    if missing:
        raise ValueError(f"Notas incompletas ou alteradas. Revisar {missing}")
    removed = filters.split("Removed Items",1)[-1].split("Build Guide Information",1)[0]
    removed = {line.strip() for line in removed.splitlines() if line.strip()}
    catalog = json.loads((ROOT / "data/current/catalog.json").read_text())
    incompatible = {b["name"] for b in catalog["bases"]} & removed
    if not {"Vision Rune", "Omen of Chaotic Quantity", "Shrouded Mail"} <= removed or incompatible:
        raise ValueError(f"Rever remoções e renomeações — {sorted(incompatible)}")
    print(version["patch"], version["league"], len(removed), "nomes removidos ausentes do catálogo")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("notes", type=Path, help="Texto da página pública community/patch-notes em inglês")
    cli.add_argument("filters", type=Path, help="Texto de community/post/1420 em inglês")
    args = cli.parse_args()
    check(args.notes, args.filters)
