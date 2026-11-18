import json
import os

from season import current_set, cdragon_set

BASE = os.path.dirname(os.path.abspath(__file__))

# TFT trait "style" enum -> our tier color key
STYLE_COLOR = {1: 'bronze', 3: 'silver', 5: 'gold', 6: 'prism', 4: 'unique'}


def load(name):
    with open(os.path.join(BASE, name), "r", encoding="utf-8") as f:
        return json.load(f)


en = load("cdragon_en_us.json")
zh = load("cdragon_zh_tw.json")

SET = current_set()
en_traits = cdragon_set(en, SET)["traits"]
zh_traits = cdragon_set(zh, SET)["traits"]
zh_by_api = {t["apiName"]: t["name"] for t in zh_traits}

out = []
unmatched_style = set()
for t in en_traits:
    tiers = []
    for e in t.get("effects", []):
        if e.get("minUnits") is None:
            continue
        color = STYLE_COLOR.get(e["style"])
        if color is None:
            unmatched_style.add(e["style"])
            color = "gold"
        tiers.append({"min": e["minUnits"], "color": color})
    tiers.sort(key=lambda x: x["min"])
    icon = t.get("icon") or ""
    url = "https://raw.communitydragon.org/latest/game/" + icon.lower().replace(".tex", ".png").replace(".dds", ".png")
    out.append({
        "name": t["name"],
        "name_zh": zh_by_api.get(t["apiName"]),
        "url": url,
        "tiers": tiers,
    })

with open(os.path.join(BASE, "traits_raw.json"), "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)

print("total traits:", len(out))
print("unmatched style values:", unmatched_style)
print("missing zh:", [t["name"] for t in out if not t["name_zh"]])
