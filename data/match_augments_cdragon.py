import json
import os
import re

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
SET = current_set()


def norm(s):
    s = s.lower()
    s = s.replace("’", "'")
    s = re.sub(r"[^a-z0-9']+", " ", s)
    return s.strip()


with open(os.path.join(BASE, "cdragon_en_us.json"), "r", encoding="utf-8") as f:
    cdragon = json.load(f)

items = cdragon["items"]
augment_items = [i for i in items if i.get("isAugment")]
print("total augment-flagged items in cdragon:", len(augment_items))

by_name = {}
for it in augment_items:
    key = norm(it.get("name") or "")
    by_name.setdefault(key, []).append(it)

with open(os.path.join(BASE, "augments_raw.json"), "r", encoding="utf-8") as f:
    my_augments = json.load(f)

matched = []
unmatched = []
for a in my_augments:
    key = norm(a["name"])
    candidates = by_name.get(key, [])
    if not candidates:
        # try stripping trailing +/++/roman numerals as a fallback
        key2 = re.sub(r"\s*(\+\+|\+|i{1,3}|iv|v)$", "", key).strip()
        candidates = by_name.get(key2, [])
    if candidates:
        # prefer a candidate whose own icon isn't a "missing texture" stub,
        # and among those prefer one whose apiName mentions this set number
        def is_missing(c):
            return "missing" in (c.get("icon") or "").lower()
        good = [c for c in candidates if not is_missing(c)]
        pool = good if good else candidates
        cand = next((c for c in pool if SET in (c.get("apiName") or "")), pool[0])
        icon = cand.get("icon") or ""
        url = "https://raw.communitydragon.org/latest/game/" + icon.lower().replace(".tex", ".png").replace(".dds", ".png")
        matched.append({"name": a["name"], "rarity": a["rarity"], "url": url, "apiName": cand.get("apiName"), "stub": is_missing(cand)})
    else:
        unmatched.append(a["name"])

print("matched:", len(matched), "unmatched:", len(unmatched))
print("unmatched names:", unmatched)

with open(os.path.join(BASE, "augments_cdragon.json"), "w", encoding="utf-8") as f:
    json.dump(matched, f, ensure_ascii=False, indent=1)
