"""Collect public datasets in an isolated directory. Never promote on fetch."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw"
PIN = ROOT / "data/reference/sources.json"
VERSION = ROOT / "data/reference/version.json"
URL = "https://repoe-fork.github.io/poe2/"
POB = "https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/v0.26.0/src/Data/"
FILTER = "https://raw.githubusercontent.com/NeverSinkDev/NeverSink-Filter-for-PoE2/1.0.0a/NeverSink's%20filter%202%20-%200-SOFT.filter"
POB_BASES = ("amulet belt body boots bow coin crossbow dagger flask focus gloves helmet "
             "incursionlimb jewel mace quiver ring sceptre shield spear staff sword talisman traptool wand").split()
REPOE = ("base_items mods mods_by_base item_classes augments skill_gems uniques").split()
SOURCES = {
    "release.html": URL,
    **{key+".json": URL+key+".min.json" for key in REPOE},
    **{key+".lua": POB+"Bases/"+key+".lua" for key in POB_BASES},
    "Gems.lua": POB+"Gems.lua",
    "Essence.lua": POB+"Essence.lua",
    "ModItem.lua": POB+"ModItem.lua",
    "soft.filter": FILTER,
}

def digest(content):
    return hashlib.sha256(content).hexdigest()

def get(url):
    request = urllib.request.Request(url, headers={"User-Agent":"POE2Calc/0.1 (+public data sync)"})
    with urllib.request.urlopen(request, timeout=35) as response:
        data = response.read(32 * 1024 * 1024 + 1)
        if len(data) > 32 * 1024 * 1024 or not data:
            raise ValueError(f"Tamanho de resposta inválido em {url}")
        return data

def inspect_release(body):
    match = re.search(rb'RePoE - PoE2 version (\d+(?:\.\d+)+)',body)
    if not match:
        raise ValueError("Índice ausente ou formato desconhecido")
    build = match[1].decode()
    version = json.loads(VERSION.read_text())
    if version["status"] != "CONFIRMED" or not build.startswith(version["release"]+"."):
        raise ValueError("O índice difere do patch revisado. Verifique GAME_VERSION.md.")
    return build

def collect(cache_only=False, refresh=False):
    RAW.mkdir(exist_ok=True)
    pin = json.loads(PIN.read_text()) if PIN.exists() else {}
    entries = {}
    for name, url in SOURCES.items():
        path = RAW / name
        use_cache = path.exists() and (cache_only or (not refresh and name != "release.html"
                     and digest(path.read_bytes()) == pin.get("files",{}).get(name,{}).get("sha256")))
        if not use_cache:
            if cache_only:
                raise ValueError(f"Arquivo local ausente em {path}")
            print(f"Coleta de {name}", flush=True)
            data = get(url)
            if name == "release.html":
                inspect_release(data)
            if name.endswith(".json") and not isinstance(json.loads(data),dict):
                raise ValueError(f"Formato inesperado em {name}")
            temp = path.with_suffix(".partial")
            temp.write_bytes(data)
            temp.replace(path)
            time.sleep(.3)
        entries[name] = {"url":url, "sha256":digest(path.read_bytes())}
    build = inspect_release((RAW/"release.html").read_bytes())
    manifest = {"build":build, "files":entries}
    if manifest != pin:
        dest = RAW / "sources.candidate.json"
        dest.write_text(json.dumps(manifest,indent=2)+"\n")
        raise ValueError(f"Fontes divergentes. Revise {dest} contra {PIN} antes de normalizar.")
    return manifest

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--offline",action="store_true")
    modes.add_argument("--refresh",action="store_true",help="Reconsultar também arquivos já presentes")
    parser.add_argument("--fetch-only",action="store_true")
    args = parser.parse_args()
    current = collect(args.offline,args.refresh)
    print(f'{len(current["files"])} arquivos verificados, build {current["build"]}')
    if not args.fetch_only:
        for script, params in [
            ("normalization/catalog.py",[]),
            ("validation/check.py",["data/normalized/catalog.json"]),
            ("updates/diff.py",[]),
        ]:
            subprocess.run([sys.executable, "scripts/"+script, *params], cwd=ROOT, check=True)
