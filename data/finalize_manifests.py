import json
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))

RARITY_MAP = {"Silver": "silver", "Gold": "gold", "Prismatic": "prism"}


def load(name):
    with open(os.path.join(BASE, name), "r", encoding="utf-8") as f:
        return json.load(f)


def save(name, data):
    with open(os.path.join(BASE, name), "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))


def slugify(name):
    s = name.lower()
    s = re.sub(r"[^a-z0-9]+", "_", s)
    return re.sub(r"_+", "_", s).strip("_")


def id_from_file(file_path, fallback_name):
    if not file_path:
        return slugify(fallback_name)
    base = os.path.basename(file_path)
    return os.path.splitext(base)[0]


champs = load("champions.json")
out_champs = []
for c in champs:
    out_champs.append({
        "id": id_from_file(c["file"], c["name"]),
        "name": c.get("name_zh") or c["name"],
        "name_en": c["name"],
        "cost": c["cost"],
        "traits": [tz or te for tz, te in zip(c.get("traits_zh") or [], c["traits"])] or c["traits"],
        "traits_en": c["traits"],
        "file": c["file"],
    })

items = load("items.json")
out_items = []
for it in items:
    out_items.append({
        "id": id_from_file(it["file"], it["name"]),
        "name": it.get("name_zh") or it["name"],
        "name_en": it["name"],
        "cat": it["category"],
        "file": it["file"],
    })

augs = load("augments.json")
out_augs = []
seen_ids = {}
for a in augs:
    base_id = id_from_file(a["file"], a["name"])
    aid = base_id
    n = 2
    while aid in seen_ids:
        aid = f"{base_id}_{n}"
        n += 1
    seen_ids[aid] = True
    out_augs.append({
        "id": aid,
        "name": a.get("name_zh") or a["name"],
        "name_en": a["name"],
        "rarity": RARITY_MAP.get(a["rarity"], "gold"),
        "file": a["file"],
    })

save("champions.final.json", out_champs)
save("items.final.json", out_items)
save("augments.final.json", out_augs)

print("champions:", len(out_champs))
print("items:", len(out_items))
print("augments:", len(out_augs))
