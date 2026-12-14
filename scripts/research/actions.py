"""Reconcilia origens e variantes. Uma linha não habilita uma ação no motor."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
from urllib.parse import quote

from bench import build as bench_recipes, ROOT
from services import add_services


REFERENCE = ROOT / "data/reference"
RAW = ROOT / "data/raw"
VERSION = json.loads((REFERENCE / "version.json").read_text())
MANIFEST = json.loads((REFERENCE / "sources.json").read_text())
PATCH = "1.0.0 Hotfix 9"
LEAGUE = "Conquerors of Wraeclast"
GGG = "https://pathofexile2.com/community/post/683/comment/1453"
DB = "https://poe2db.tw/us/"
WIKI = "https://www.poe2wiki.net/wiki/"
SCOUT = "https://api.poe2scout.com/poe2/Leagues/" + quote(LEAGUE) + "/SnapshotPairs"


def source(key):
    return MANIFEST["files"][key]["url"]


def raw(key):
    blob = (RAW / key).read_bytes()
    if sha256(blob).hexdigest() != MANIFEST["files"][key]["sha256"]:
        raise ValueError(f"Fonte local divergente de sources.json — {key}")
    return blob.decode("utf-8")


if (VERSION["patch"], VERSION["league"]) != (PATCH, LEAGUE) or VERSION["status"] != "CONFIRMED":
    raise ValueError("Refaça a curadoria e a verificação do mercado para este patch e liga")
EXCHANGE = json.loads(Path(__file__).with_name("exchange-evidence.json").read_text())
OBSERVED = set(EXCHANGE["ids"])
FILTER = set(re.findall(r'"([^"]+)"', raw("soft.filter")))
BASES = json.loads(raw("base_items.json"))
AUGMENTS = json.loads(raw("augments.json"))
CLASS_IDS = set(json.loads(raw("item_classes.json")))
ESSENCES = {}
for line in raw("Essence.lua").splitlines():
    if 'mods = {' in line:
        item, *ids = re.findall(r'\["([^"]+)"\]', line)
        ESSENCES[item] = set(ids) - {"Claw", "Flail", "One Hand Axe", "Two Hand Axe"}

# Escopos condicionais, sem inferir se todo estado da classe aceita a operação.
martial = {"One Hand Sword", "Two Hand Sword", "One Hand Mace", "Two Hand Mace",
           "Spear", "Dagger", "Bow", "Crossbow", "Talisman", "Warstaff"}
caster = {"Staff", "Sceptre", "Wand"}
weapon = caster | martial | {"TrapTool"}
shield = {"TowerShield", "Targe", "CrestShield", "Buckler"}
armour = {"Boots", "Body Armour", "Gloves", "Helmet", "Focus"} | shield
jewellery = {"Ring", "Amulet", "Belt"}
equipment = weapon | armour | jewellery | {"Quiver"}
sockets = martial | {"Wand", "Staff"} | armour
rare = equipment | {"Map", "Jewel"}
flask = {"ManaFlask", "LifeFlask"}
magic = rare | flask | {"UtilityFlask", "TowerAugmentation", "Relic"}
gem = {"Active Skill Gem", "Meta Skill Gem"}
# Linhas de destino de Stackable Currency, seção de Alloys. Sem inferir
# propriedades de mods a partir de uma coincidência textual.
wearable = {"Helmet","Body Armour","Boots","Gloves"}
alloy_targets = {
    1: jewellery, 2: caster | {"Gloves"}, 3: weapon | (shield - {"Buckler"}) | {"Belt"},
    4: wearable, 5: (shield - {"Buckler"}) | {"Focus","Gloves","Ring"}, 6: wearable,
    7: martial | caster | {"Gloves","Focus"}, 8: caster | {"Helmet","Gloves","Boots","Quiver"},
    9: weapon | armour | jewellery, 10: martial | {"Wand","Staff"},
    11: martial | {"Wand","Staff","Focus"}, 12: caster | {"Bow","Crossbow"},
    13: {"One Hand Mace","Two Hand Mace","Warstaff","Spear","Talisman"},
}
groups = {
    "weapon": weapon, "equipment": equipment, "sockets": sockets,
    "jewellery": jewellery, "magic": magic, "rare": rare, "gem": gem,
    "flask": flask, "armour": armour,
}

def by_name(name):
    candidates = [key for key, entry in BASES.items()
                  if entry["name"] == name and entry["release_state"] == "released"
                  and "Quest" not in key and not entry["item_class"].endswith("_OLD")]
    if len(candidates) != 1:
        raise ValueError(f"ID ambíguo em {name}: {candidates}")
    return candidates[0]


def record(uid, name, family, origin, classes, requirement, effect, sources, *,
           ids=(), mode="unknown", available="unknown", status="UNVERIFIED",
           reason="Disponibilidade ou restrições da liga a confirmar.", **details):
    missing = set(classes) - CLASS_IDS
    if missing or set(ids) - BASES.keys():
        raise ValueError(f"Classe ou recurso ausente para {uid}: {missing}")
    return dict(id=uid, name=name, family=family, patch=PATCH, origin=origin,
                classIds=sorted(set(classes)), resourceIds=list(ids),
                requirement=requirement, effect=effect, distribution=mode,
                availability=available, status=status, reason=reason,
                sources=list(dict.fromkeys(sources)), **details)


def use(key, family, origin, classes, requirement, effect, page=None, *,
        mode="unknown", removed=None, official=False, conflict=None, **details):
    item = BASES[key]
    sources = [source("base_items.json")]
    if page:
        sources.extend(page if isinstance(page, list) else [page])
    state, status, reason = "unknown", "UNVERIFIED", "Registro sem aquisição validada na liga."
    if item["name"] in FILTER:
        sources.append(source("soft.filter"))
        reason = "Presente no filtro atual. A presença sozinha não confirma a obtenção."
    if key in OBSERVED:
        sources.append(SCOUT)
        state, status = "available", "CROSS_VALIDATED"
        reason = f"ID transacionado no snapshot {EXCHANGE['snapshotId']}. Isso confirma o recurso, não os pesos."
    if official:
        sources.append(GGG)
        state, status, reason = "available", "CONFIRMED", "A operação é citada pela GGG na versão 1.0.0."
    if conflict:
        state, status, reason = "unknown", "CONFLICTING", conflict
    if removed:
        state, reason = "unavailable", removed
        status = "CONFLICTING" if key in OBSERVED else ("CONFIRMED" if GGG in sources else "UNVERIFIED")
    if "Vision Rune" in item["name"] or "Omen of Chaotic " in item["name"]:
        sources.append("https://pathofexile2.com/community/post/1420")
    if key.endswith(("CurrencyIncursionDoubleCorrupt","CurrencyIncursionDoubleCorruptGem")):
        sources.extend(["https://www.poe2wiki.net/index.php?title=Corrupted&oldid=138029",
                        "https://www.poe2wiki.net/index.php?title=Atziri%27s_Temple&oldid=137856",
                        DB + ("Crystallised_Corruption" if key.endswith("Gem") else "Architects_Orb")])
        mode = "estimated"
        details["estimate"] = dict(status="ESTIMATED", twiceCorrupted=0.5, destroyed=0.5,
                                   scope="Uma corrupção prévia, ação permitida e alvo restrito à sobrevivência. Sem pesos para os resultados internos.")
    return record("use." + key.removeprefix("Metadata/Items/"), item["name"], family,
                  origin, classes, requirement, effect, sources, ids=[key], mode=mode,
                  available=state, status=status, reason=reason, **details)


# Operações com recurso direto. Qualquer exceção ligada a um único ou estado
# particular precisa ser verificada novamente antes de aplicar a regra.
def currencies():
    common = {
        "UpgradeToMagic": (magic, "Normal", "Mágico com um modificador.", (44, 70)),
        "AddModToMagic": (magic, "Mágico com espaço compatível", "Mais um modificador.", (44, 70)),
        "UpgradeMagicToRare": (rare, "Mágico", "Raro, preserva e adiciona um modificador.", (35, 50)),
        "AddModToRare": (rare, "Raro com espaço compatível", "Mais um modificador.", (35, 50)),
        "RerollRare": (rare, "Raro com linha removível", "Remove uma linha aleatória e adiciona outra.", (35, 50)),
    }
    for key, item in BASES.items():
        if item["release_state"] != "released" or not item["name"] or item["name"].startswith("[DNT"):
            continue
        ident = key.split("/")[-1]
        name = item["name"]
        kind = item["item_class"]
        short = ident.removeprefix("Currency")
        root = short.rstrip("23")
        desc = item.get("properties", {}).get("description") or ""
        if ident == "CurrencyRhoaFeather":
            yield use(key, "special", "Origem indeterminada", [], "Sem condição de uso confirmada.",
                      "Descrição não especifica transformação. Não habilitar como método.")
        elif key in AUGMENTS:
            yield augment(key)
        elif kind == "Omen":
            yield omen(key, ident)
        elif kind in {"UncutSkillGemStackable", "UncutReservationGemStackable", "UncutSupportGemStackable"}:
            support = kind == "UncutSupportGemStackable"
            targets = {"Support Skill Gem"} if support else gem
            yield use(key, "gems", "Gemcutting", targets, "Escolha gravável para o tipo e nível do insumo.",
                      "Grava o suporte admitido." if support else "Grava uma gema ou eleva uma existente quando permitido.",
                      WIKI + "Gemcutting", mode="choice", level=int(re.search(r"(\d+)\)", name)[1]))
        elif kind == "BrequelFruit":
            target = {"FruitAmulet":"Amulet", "FruitRing":"Ring", "FruitBelt":"Belt",
                      "FruitCurrency":"StackableCurrency", "FruitBreachstone":"Breachstone"}[ident]
            yield use(key, "breach", "Genesis Tree", [target],
                      "Wombgift compatível, ventre correspondente e Hiveblood indicados.",
                      "Gera Breachstone." if target == "Breachstone" else "Gera item da família. As passivas alteram os resultados.",
                      WIKI + "Genesis_Tree")
        elif kind in {"StackableCurrency", "IncubatorStackable", "AtlasCurrency", "PinnacleKeyStackable"}:
            if root in common:
                classes, pre, effect, floors = common[root]
                level = floors[int(short[-1]) - 2] if short != root else None
                yield use(key, "affixes", "Currency", classes, pre, effect, DB + "Currency",
                          minimumModifierLevel=level)
            elif key in ESSENCES:
                remove = "Removes" in desc
                classes = equipment if name == "Essence of the Abyss" else ESSENCES[key]
                yield use(key, "essences", "Essence", classes,
                          "Raro, linha removível e grupo válido" if remove else "Mágico, grupo e posição livres",
                          ("Remove uma linha aleatória e acrescenta a linha garantida." if remove
                           else "Torna raro e adiciona o modificador garantido.")
                          + (" +20% ao teto de qualidade como fratura." if name == "Essence of the Breach" else ""),
                          [DB + "Essences", DB + "Stackable_Currency", source("Essence.lua")], official=name == "Essence of the Breach",
                          lookup=key)
            elif ident.startswith("CurrencyVerisiumAlloy"):
                classes = alloy_targets[int(ident.split("Alloy")[-1])]
                yield use(key, "alloys", "Expedition", classes, "Raro elegível e linha removível.",
                          "Substitui uma linha aleatória pelo modificador garantido da liga metálica.",
                          [GGG, DB + "Runeshape_Combinations", DB + "Stackable_Currency"])
            elif ident.startswith("CurrencySetKalguuranSkillGemLevel"):
                yield use(key, "gems", "Expedition", gem, "Gema de habilidade Kalguuran abaixo do nível solicitado.",
                          "Eleva o nível da habilidade Kalguuran.", mode="deterministic",
                          level=int(ident.split("Level")[-1]))
            elif ident.startswith("CurrencyAddSkillGemSocket"):
                target = int(ident[-1])
                yield use(key, "gem-sockets", "Jeweller’s Orb", gem,
                          f"Gema de habilidade com menos de {target} encaixes de suporte.",
                          f"Define {target} encaixes de suporte sem exigir o nível intermediário.",
                          [DB + name.replace(" ", "_").replace("'", ""), WIKI + "Gem_socket"],
                          mode="deterministic", sockets=target)
            elif ident.startswith(("CurrencyJewelleryQuality", "CurrencyJewelQuality")):
                target = {"Jewel"} if ident.startswith("CurrencyJewelQuality") else {"Ring", "Amulet"}
                yield use(key, "quality", "Breach", target, "Alvo compatível com Catalyst e limite de qualidade.",
                          "Substitui outro tipo de qualidade e escala modificadores da categoria do Catalyst.",
                          [WIKI + "Catalyst", DB + "Quality"])
            elif ident.startswith("CurrencyArcaneFlux"):
                yield use(key, "conversion", "Expedition", equipment,
                          "Mágico ou raro com resistência de origem válida. Sem duplicar o tipo de destino.",
                          "Converte uma resistência elegível aleatória em " + ident.split("Flux")[-1] + ".",
                          WIKI + "Chilling_Flux", official=True)
            elif ident.startswith("AbyssalBenchTicket"):
                targets = (weapon | {"Quiver"} if "Weapon" in ident else armour if "Armour" in ident else
                           {"Jewel"} if ident.endswith("Jewel") else {"Map"} if "Waystone" in ident else jewellery)
                yield use(key, "desecration", "Abyss", targets,
                          "Raro compatível, sem linha desecrada antes da ação.",
                          "Adiciona uma linha oculta. Se cheio, remove uma linha aleatória. Mark of the Abyssal Lord é substituída. Revelar em Well of Souls.",
                          [WIKI + "Abyss", DB + "Stackable_Currency", DB + "Desecrated_Modifiers", GGG,
                           "https://www.poe2wiki.net/index.php?title=Desecrated_modifier&oldid=138150"],
                          nextAction="well.reveal",
                          maximumItemLevel=64 if name.startswith("Gnawed") else None,
                          minimumModifierLevel=40 if name.startswith("Ancient") else None)
            elif "DistilledEmotion" in ident:
                yield use(key, "jewel-crafting", "Delirium", {"Jewel"},
                          "Time-Lost Jewel raro." if name.startswith("Ancient") else "Basic Jewel raro.",
                          "Substitui uma linha aleatória por uma específica da emoção e da base.",
                          [WIKI + "Liquid_Emotion", DB + "Liquid_Emotions"])
            elif ident.startswith("ConquerorsReforge"):
                mapping = {"Weapon":weapon | {"Quiver"}, "Armour":armour | {"Belt"},
                           "Jewellery":{"Amulet", "Ring"}, "Jewel":{"Jewel"}, "Karui":weapon,
                           "Ezomyte":armour, "Maraketh":{"Amulet", "Ring"}, "VampireJewel":{"Jewel"},
                           "VampireJewellery":{"Amulet"}}
                classes = next(val for typ, val in mapping.items() if ident.startswith("ConquerorsReforge" + typ))
                if ident.endswith("VampireJewellery"):
                    classes = {"Amulet"}
                conflict = ("Efeito diz Amulet ou Belt, instrução diz Amulet ou Ring." if ident.endswith("VampireJewellery")
                            else "Descrição vazia para Bloodstone of Sevira." if not desc else None)
                choice = ("Sufixo" if "Bloodmark" in desc else "Modificador") + " elegível escolhido, sem fratura."
                effect = ("Prepara melhoria de tier." if "Upgrading" in desc else
                          "Aplica a marca e requer resolução na bancada da liga." if desc else "Efeito não confirmado.")
                yield use(key, "castle", "Conquerors of Wraeclast", classes, choice, effect,
                          [GGG, DB + "Conquerors_of_Wraeclast", WIKI + "Forgemark"],
                          mode="choice" if desc else "unknown", conflict=conflict, nextAction="castle.reforge")
            elif ident.startswith(("CurrencyVerisiumOre", "CurrencyVerisiumMetal")):
                yield use(key, "runeforging", "Verisium Anvil", [],
                          "Receita e desbloqueio específicos.",
                          "Insumo de transformação. Verificar item, quantidades e nova base.",
                          [DB + "Runeforging", WIKI + "Runeforging"])
            elif ident.startswith("CurrencyIncursionMutateCorruptionEnchant"):
                target = {"Armour":armour, "Jewel":{"Jewel"}, "Jewellery":jewellery, "Weapon":weapon | {"Quiver"}}
                yield use(key, "sacrifice", "Temple", target[ident.split("Enchant")[-1]],
                          "Raro corrompido com encantamento de corrupção.",
                          "Melhora o encantamento e remove um modificador aleatório.", DB + "Stackable_Currency")
            elif ident in {"CurrencyIncursionWeaponOrArmourQualityHigh", "CurrencyIncursionMartialWeaponQuality",
                           "CurrencyIncursionCasterWeaponQuality", "CurrencyIncursionJewelleryQuality"}:
                target = (armour if "Armour" in ident else martial if "Martial" in ident
                          else caster if "Caster" in ident else {"Amulet", "Ring"})
                yield use(key, "infusion", "Temple", target, "Qualidade no teto ou acima.",
                          "Melhora a qualidade até dez pontos acima do limite, com risco de corrupção.",
                          DB + "Quality")
            elif ident in manual:
                family, origin, classes, requirement, effect, mode, ref = manual[ident]
                yield use(key, family, origin, classes, requirement, effect, ref,
                          mode=mode, official=name=="Fracturing Orb")
            elif kind == "StackableCurrency" and ("A stack of 10 shards" in item["properties"].get("directions","")
                  or ident in {"CurrencyBreachShard", "CurrencyAfflictionShard"}) and name in FILTER:
                count = 10 if "Shard" in name else 300
                yield use(key, "combine", "Pilha", {"StackableCurrency"}, f"Juntar {count} unidades da mesma variante.",
                          "Converte a pilha no recurso descrito pelo insumo.", mode="deterministic", quantity=count)

manual = {
    "CurrencyIdentification": ("identify", "Currency", magic, "Não identificado.", "Revela propriedades existentes.", "observation", DB+"Currency"),
    "CurrencyUpgradeToRare": ("affixes", "Currency", equipment | {"Map"}, "Normal ou mágico.", "Torna raro com quatro modificadores aleatórios. Não preserva os anteriores.", "unknown", DB+"Currency"),
    "CurrencyRemoveMod": ("affixes", "Currency", magic, "Modificador removível.", "Remove um modificador aleatório.", "unknown", DB+"Currency"),
    "CurrencyModValues": ("affixes", "Currency", magic, "Valores numéricos que possam variar.", "Rerrola os valores elegíveis dentro do modificador.", "unknown", WIKI+"Divine_Orb"),
    "CurrencyDuplicate": ("copy", "Currency", equipment, "Equipável não único elegível.", "Cria cópia espelhada sem Augments não vinculados. Preserva original.", "deterministic", WIKI+"Mirror_of_Kalandra"),
    "CurrencyUpgradeRandomly": ("unique", "Currency", equipment | {"Jewel"}, "Base normal com único elegível.", "Torna único ou destrói a entrada. Verificar Omens ativos.", "unknown", WIKI+"Orb_of_Chance"),
    "CurrencyHinekorasLock": ("preview", "Currency", equipment, "Item elegível antes de gastar a próxima currency.", "Permite prever o resultado por opção. Modificar o item invalida a previsão.", "observation", WIKI+"Hinekora%27s_Lock"),
    "CurrencyFractureRare": ("fracture", "Currency", equipment, "Raro não fraturado com pelo menos quatro linhas fraturáveis. Excluir Desecrated.", "Trava um modificador existente elegível ao acaso.", "unknown", WIKI+"Fracturing_Orb"),
    "CurrencyWeaponQuality": ("quality", "Currency", martial, "Abaixo do teto de qualidade.", "Aumenta a qualidade, com incremento dependente do ilvl.", "unknown", WIKI+"Quality"),
    "CurrencyMagicQuality": ("quality", "Currency", caster, "Abaixo do teto de qualidade.", "Aumenta a qualidade da arma de conjuração.", "unknown", WIKI+"Quality"),
    "CurrencyArmourQuality": ("quality", "Currency", armour, "Abaixo do teto de qualidade.", "Aumenta a qualidade da armadura.", "unknown", WIKI+"Quality"),
    "CurrencyFlaskQuality": ("quality", "Currency", flask, "Abaixo do teto de qualidade.", "Aumenta a qualidade do frasco.", "unknown", WIKI+"Quality"),
    "CurrencyGemQuality": ("quality", "Currency", gem, "Gema de habilidade modificável abaixo do teto padrão de 20%.", "Adiciona cinco pontos percentuais até o teto.", "deterministic", [WIKI+"Quality",DB+"Gemcutters_Prism"]),
    "CurrencyAddEquipmentSocket": ("augment-sockets", "Currency", sockets, "Encaixe disponível abaixo do limite da base.", "Adiciona um encaixe de Augment.", "deterministic", [DB+"Artificers_Orb",WIKI+"Augment_socket"]),
    "CurrencyCorrupt": ("corruption", "Currency", rare | flask | gem | {"UtilityFlask"}, "Não corrompido e elegível.", "Corrompe. Modificações imprevisíveis conforme a classe.", "unknown", [DB+"Corrupted_Items", WIKI+"Vaal_Orb"]),
    "CurrencyIncursionDoubleCorrupt": ("corruption", "Temple", equipment | {"Jewel"}, "Equipamento ou Jewel já corrompido.", "Altera imprevisivelmente ou destrói.", "unknown", DB+"Stackable_Currency"),
    "CurrencyIncursionDoubleCorruptGem": ("corruption", "Temple", gem, "Gema de habilidade corrompida.", "Altera imprevisivelmente ou destrói.", "unknown", DB+"Stackable_Currency"),
    "CurrencyIncursionModifySoulCore": ("corruption", "Temple", {"SoulCore"}, "Soul Core.", "Altera o componente com risco de destruição.", "unknown", DB+"Stackable_Currency"),
    "CurrencyIncursionCorruptTablet": ("corruption", "Temple", {"TowerAugmentation"}, "Tablet elegível.", "Modifica imprevisivelmente e corrompe o Tablet.", "unknown", WIKI+"Tablet"),
    "CurrencyIncursionMutateUnique": ("corruption", "Temple", equipment, "Item único. Distinguir Vaal Unique corrompido.", "No Vaal Unique troca até duas linhas, nos demais gera único corrompido da classe.", "unknown", DB+"Stackable_Currency"),
    "CurrencyIncursionExtractAllSocketablesCurrency": ("extraction", "Temple", sockets | {"Sceptre"}, "Equipamento com Augments encaixados.", "Destrói a peça e recupera apenas os componentes não vinculados.", "deterministic", WIKI+"Orb_of_Extraction"),
    "CurrencyIncursionVaalIncubator": ("siphon", "Temple", jewellery, "Acessório raro corrompido.", "Após a cota de mortes, drena uma linha aleatória e melhora os valores das demais.", "unknown", DB+"Stackable_Currency"),
    "CurrencyUpgradeInherentTo20": ("gems", "Expedition", caster, "Item elegível com habilidade concedida.", "Eleva as habilidades do item ao nível 20.", "deterministic", DB+"Stackable_Currency"),
    "CurrencyRerollRemnant": ("encounter", "Runic Remnant", [], "Remnant disponível.", "Inicia encontro com inscrição aleatória.", "unknown", DB+"Expedition"),
    "StrongboxKey": ("encounter", "Strongbox", [], "Cofre ainda fechado, uma vez por cofre.", "Abre e permite outra abertura.", "deterministic", DB+"Stackable_Currency"),
    "ConquerorsBloodmoon": ("encounter", "Castle", [], "Castelo elegível.", "Aplica Bloodmoon reduzindo a guarnição com o tempo.", "deterministic", DB+"Conquerors_of_Wraeclast"),
    "CurrencyAfflictionFragment": ("encounter", "Atlas", [], "Área do endgame com ao menos 100% Delirious.", "Adiciona o Simulacrum.", "deterministic", DB+"Delirium"),
    "CurrencyWildwoodFragment": ("encounter", "Atlas", [], "Área elegível no Atlas.", "Adiciona Viridian Wildwood e afeta mapas conectados.", "deterministic", DB+"Ritual"),
    "RitualPinnacleEffigyPiece": ("encounter", "Caer Tarth", [], "Cinco unidades na efígie.", "Habilita Rite of the Nameless.", "deterministic", DB+"Ritual"),
    "ExpeditionPinnacleKeyShard": ("combine", "Verisium Anvil", {"StackableCurrency"}, "Acesso à bigorna e insumos de reparo.", "Repara Shattered Triskelion.", "unknown", DB+"Expedition"),
}

categories = {
    "Martial Weapon": martial, "Armour": armour, "Wand or Staff": {"Wand","Staff"},
    "Martial Or Caster Weapon": martial | caster, "All": sockets | {"Sceptre"},
    "Shield": shield - {"Buckler"}, "Caster Weapon": caster, "Quarterstaff": {"Warstaff"},
    "Martial Weapon Wand or Staff": martial | {"Wand","Staff"},
    "Buckler or Targe": {"Buckler", "Targe"}, "Non-parrying Shields": {"TowerShield", "CrestShield"},
    "One Hand Mace or Quarterstaff": {"One Hand Mace", "Warstaff"},
    "Crossbow Bow or Spear": {"Crossbow", "Bow", "Spear"},
    "Maces or Talisman":{"One Hand Mace","Two Hand Mace","Talisman"},
    "Quarterstaff or Spear":{"Warstaff","Spear"}, "Sword":{"One Hand Sword","Two Hand Sword"},
    "Trap":{"TrapTool"},
}


def augment(key):
    data = AUGMENTS[key]
    target = set()
    for cat in data["categories"]:
        target.update(categories.get(cat, {cat}))
    return use(key, "augments", data["type_id"], target, "Encaixe livre ou componente substituível, limite e nível válidos.",
               "Aplica o efeito da categoria. Substituir elimina o anterior. Socket-bound não admite substituição.",
               [source("augments.json"), DB+"Augment", GGG], mode="deterministic",
               lookup=key, limit=data.get("limit"), level=data.get("required_level"),
               removed="Vision Runes não são mais obtidas segundo a GGG 1.0.0."
               if BASES[key]["name"].endswith("Vision Rune") else None)


def omen(key, ident):
    if ident.startswith("Expedition2Logbook"):
        return use(key, "sagas", "Expedition", {"Expedition2Logbooks"}, "Saga ativa no inventário e próximo Logbook.",
                   "Altera o bioma ou encontro segundo a Saga.", DB+"Expedition", mode="conditional")
    if ident.startswith("OmenOnChaosMap"):
        return use(key, "omens", "Ritual", [], "Indisponível.", "Antiga alteração de Waystone.",
                   GGG, removed="A GGG removeu sua obtenção na versão 1.0.0.")
    if ident == "OmenRecombination":
        return use(key, "omens", "Expedition", [], "Indisponível.", "Alteração do antigo Recombinator.",
                   DB+"Expedition", removed="Desativado junto com Recombinator. Sem reativação localizada na 1.0.0.")
    classes = set()
    for start, ids in (("OmenOnAnnul", magic), ("OmenOnExalt", rare), ("OmenOnDivine", rare),
                       ("OmenOnRegal", rare), ("OmenOnAlchemy", rare), ("OmenOnAbyss", equipment | {"Jewel"}),
                       ("OmenOnVaal", rare | gem), ("OmenOnChaos",rare), ("OmenOnChance",equipment),
                       ("OmenOnPerfectEssence",equipment)):
        if ident.startswith(start):
            classes = ids
            break
    if "GuarenteeLich" in ident:
        classes = weapon | jewellery
    if ident.endswith("ConsumeQuality"):
        classes = {"Amulet","Ring","Jewel"}
    if ident.endswith("Sanctify"):
        classes = equipment
    desc = BASES[key]["properties"].get("description","").split("your next")[-1]
    return use(key, "omens" if classes else "auxiliary-effects", "Abyss" if "Abyss" in ident else "Ritual", classes,
               "Ativar no inventário. Verificar gatilho, compatibilidade e consumo ao disparar.",
               "Efeito condicionado ao gatilho. Conferir a descrição da variante no catálogo.",
               WIKI+"Omen", mode="conditional", official="PerfectEssence" in ident,
               trigger=re.sub(r"\s+"," ",desc).strip())


def fixed_recipes():
    for recipe in bench_recipes():
        first = by_name(recipe["inputs"][0])
        produced = by_name(recipe["output"])
        yield record("bench." + first.removeprefix("Metadata/Items/"), recipe["output"],
                     "reforge", "Forgemaster’s Bench", {BASES[first]["item_class"]},
                     recipe["note"], "Consome três unidades e produz uma da variante indicada.",
                     [GGG,recipe["source"], WIKI+"Forgemaster%27s_Bench",source("base_items.json")],
                     ids=[first]*3, mode="deterministic", available="available", status="CROSS_VALIDATED",
                     reason="Par 3:1 do PoE2DB, tipos no RePoE e regra de família na wiki.",
                     outputId=produced)


def build():
    all_rows = [*currencies(), *fixed_recipes(),
                *add_services(record, by_name, groups, GGG, DB, WIKI)]
    rows = sorted(all_rows, key=lambda r:r["id"])
    if len({row["id"] for row in rows}) != len(rows):
        raise ValueError("Identificadores de ação repetidos")
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Confere se as fontes reproduzem as referências.")
    args = parser.parse_args()
    rows = build()
    for file, data in (("actions.json",rows), ("bench.json",bench_recipes())):
        path = REFERENCE / file
        if args.check:
            if json.loads(path.read_text()) != data:
                raise ValueError(f"Referência divergente: {path}")
        else:
            path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n")
    print(len(rows), "variantes", dict(Counter(row["availability"] for row in rows)))
    print(dict(Counter(row["family"] for row in rows)))
