"""Reproduz os pares 3:1 verificados. Dados de pesquisa, sem acesso à rede."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RECIPE = "https://poe2db.tw/us/Reforging_Bench"
BENCH = ROOT / "data/reference/bench.json"


def recipes():
    # A ligação entre níveis é explícita. Itens sem par confirmado não entram.
    # Vision Runes removidas pela GGG em 1.0.0, embora ainda listadas na tabela.
    # Tempered Runes sem prova de obtenção, mantidas só no inventário de pesquisa.
    runes = """Desert Glacial Storm Iron Body Mind Rebirth Inspiration Stone
               Robust Adept Resolve Ward Charging""".split()
    essences = ("the Body", "the Mind", "Enhancement", "Abrasion", "Flames", "Ice",
                "Electricity", "Ruin", "Battle", "Sorcery", "Haste", "the Infinite",
                "Seeking", "Insulation", "Thawing", "Grounding", "Alacrity",
                "Opulence", "Command")
    emotions = ("Diluted Liquid Ire", "Diluted Liquid Guilt", "Diluted Liquid Greed",
                "Liquid Paranoia", "Liquid Envy", "Liquid Disgust", "Liquid Despair",
                "Concentrated Liquid Fear", "Concentrated Liquid Suffering",
                "Concentrated Liquid Isolation")
    for base in [*(name + " Rune" for name in runes),
                 *("Essence of " + name for name in essences)]:
        yield "Lesser " + base, base
        yield base, "Greater " + base
    yield from zip(emotions, emotions[1:])
    for tier in range(1, 15):
        yield f"Waystone (Tier {tier})", f"Waystone (Tier {tier + 1})"


def build():
    result = []
    for source, target in recipes():
        note = "Use três unidades idênticas na Forgemaster’s Bench. Confira a prévia antes de consumir as três."
        if target.startswith("Waystone"):
            note = ("Use três Waystones identificadas do mesmo tier, sem corrupção nem espelhamento, "
                    "na Forgemaster’s Bench. Só o tier de saída é o alvo. Não conte com a preservação de afixos.")
        result.append(dict(output=target, inputs=[source] * 3, source=RECIPE, note=note))
    return result


if __name__ == "__main__":
    rows = build()
    assert len(rows) == len({r["inputs"][0] for r in rows}) == len({r["output"] for r in rows}) == 89
    BENCH.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
