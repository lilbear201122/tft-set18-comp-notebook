import json
import os
import re

from season import current_set, cdragon_set

BASE = os.path.dirname(os.path.abspath(__file__))


def norm(s):
    s = (s or "").lower()
    s = s.replace("'", "'").replace("'", "'")
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return s.strip()


def load(name):
    with open(os.path.join(BASE, name), "r", encoding="utf-8") as f:
        return json.load(f)


en = load("cdragon_en_us.json")
zh = load("cdragon_zh_tw.json")

SET = current_set()
en_champs = cdragon_set(en, SET)["champions"]
zh_champs = cdragon_set(zh, SET)["champions"]
zh_champ_by_api = {c["apiName"]: c["name"] for c in zh_champs}
en_champ_by_norm = {}
for c in en_champs:
    en_champ_by_norm.setdefault(norm(c["name"]), c["apiName"])

en_traits = cdragon_set(en, SET)["traits"]
zh_traits = cdragon_set(zh, SET)["traits"]
zh_trait_by_api = {t["apiName"]: t["name"] for t in zh_traits}
en_trait_by_norm = {norm(t["name"]): t["apiName"] for t in en_traits}

en_items = en["items"]
zh_items = zh["items"]
zh_item_by_api = {i["apiName"]: i["name"] for i in zh_items if i.get("apiName")}
en_item_by_norm = {}
for i in en_items:
    if i.get("apiName"):
        en_item_by_norm.setdefault(norm(i.get("name")), i["apiName"])

# --- champions ---
champs = load("champions_raw.json")
champ_unmatched = []
for c in champs:
    api = en_champ_by_norm.get(norm(c["name"]))
    zh_name = zh_champ_by_api.get(api) if api else None
    c["name_zh"] = zh_name
    if not zh_name:
        champ_unmatched.append(c["name"])
    zh_traits_list = []
    for t in c["traits"]:
        tapi = en_trait_by_norm.get(norm(t))
        zh_traits_list.append(zh_trait_by_api.get(tapi) if tapi else None)
    c["traits_zh"] = zh_traits_list

# --- items ---
items = load("items_raw.json")
item_unmatched = []
for it in items:
    api = en_item_by_norm.get(norm(it["name"]))
    zh_name = zh_item_by_api.get(api) if api else None
    it["name_zh"] = zh_name
    if not zh_name:
        item_unmatched.append(it["name"])

# --- augments (already have apiName from cdragon match) ---
augs_cdragon = load("augments_cdragon.json")
aug_zh_by_name = {}
for a in augs_cdragon:
    api = a.get("apiName")
    zh_name = zh_item_by_api.get(api) if api else None
    aug_zh_by_name[a["name"]] = zh_name

augs = load("augments_raw.json")
aug_unmatched = []
for a in augs:
    zh_name = aug_zh_by_name.get(a["name"])
    a["name_zh"] = zh_name
    if not zh_name:
        aug_unmatched.append(a["name"])

with open(os.path.join(BASE, "champions_raw.json"), "w", encoding="utf-8") as f:
    json.dump(champs, f, ensure_ascii=False, indent=1)
with open(os.path.join(BASE, "items_raw.json"), "w", encoding="utf-8") as f:
    json.dump(items, f, ensure_ascii=False, indent=1)
with open(os.path.join(BASE, "augments_raw.json"), "w", encoding="utf-8") as f:
    json.dump(augs, f, ensure_ascii=False, indent=1)

print("champions unmatched:", champ_unmatched)
print("items unmatched:", item_unmatched)
print("augments unmatched:", aug_unmatched)
print("champ traits with no zh:", sum(1 for c in champs for t in c["traits_zh"] if t is None))
