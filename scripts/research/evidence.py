"""Reproduz a lista de IDs observados no Currency Exchange, sem publicar cotações."""
import argparse
from hashlib import sha256
import json
from pathlib import Path


def extract(file):
    payload = file.read_bytes()
    pairs = json.loads(payload)
    ids = {
        row[side]["BaseItemTypeId"]
        for row in pairs
        if all(float(row[s + "Data"]["VolumeTraded"]) > 0 for s in ("CurrencyOne", "CurrencyTwo"))
        for side in ("CurrencyOne", "CurrencyTwo")
    }
    snapshot_ids = {p["CurrencyExchangeSnapshotId"] for p in pairs}
    if len(snapshot_ids) != 1 or not all(ids):
        raise ValueError("Snapshot misto ou sem identificador")
    return dict(snapshotId=snapshot_ids.pop(), sha256=sha256(payload).hexdigest(), ids=sorted(ids))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("payload", type=Path, help="JSON de SnapshotPairs da liga ativa")
    args = parser.parse_args()
    print(json.dumps(extract(args.payload), indent=2))
