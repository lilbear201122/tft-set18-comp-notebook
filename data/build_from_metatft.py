"""用 MetaTFT 爬下來的新季資料（scrape_metatft.py 的輸出）直接產生筆記本用的 *.final.json，並下載圖片。

什麼時候用：新季剛開、Community Dragon 還沒有中文資料時，先讓筆記本能用新季的英雄／羈絆／增幅。
名稱先用英文（name 跟 name_en 一樣）；Community Dragon 有中文後，改走 README 的正規流程重產一次。

用法（在 tft-comp-notebook 執行，要先跑過 scrape_metatft.py）：
  python data/build_from_metatft.py --set 19
  接著：python data/tint_trait_icons.py、python data/update_all_data_in_index.py
做的事：
  champions.final.json  英雄（多帶 apiName、unlock 解鎖條件）；頭像用 tactics.tools 的方形頭像
  traits.final.json     羈絆門檻與顏色（單人羈絆一律 unique 色）
  augments.final.json   增幅（silver／gold／prism）
  items.final.json      只換掉紋章：舊季紋章拿掉，改成新季有紋章的羈絆（圖先用羈絆圖示）；其他裝備沿用
圖片一律重新下載覆蓋（不跳過已存在的檔案，因為新舊季同名英雄的圖不一樣）。
"""
import json
import os
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
RARITY = {"Silver": "silver", "Gold": "gold", "Prismatic": "prism"}
STYLE = {"bronze": "bronze", "silver": "silver", "gold": "gold", "prismatic": "prism", "chromatic": "prism"}


def slug(name: str) -> str:
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", name.lower())).strip("_")


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(name, rows):
    with open(os.path.join(BASE, name), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, separators=(",", ":"))


def fetch(job):
    url, rel = job
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        with open(os.path.join(ROOT, rel), "wb") as f:
            f.write(data)
        return None
    except Exception as e:
        return f"{rel} ← {url}（{e}）"


def main():
    set_no = current_set()
    src = os.path.join(BASE, f"metatft_set{set_no}")
    if not os.path.isdir(src):
        raise SystemExit(f"找不到 {src}，先跑 python data/scrape_metatft.py --set {set_no}")
    units, traits, augs = (load(os.path.join(src, f"{n}.json")) for n in ("units", "traits", "augments"))
    jobs = []
    for sub in ("champions", "traits", "augments"):
        os.makedirs(os.path.join(ROOT, "assets", sub), exist_ok=True)

    champs = []
    for u in sorted(units, key=lambda u: (u["cost"], u["name"])):
        cid = slug(u["name"])
        rel = f"assets/champions/{cid}.png"
        names = [t["name"] for t in u["traits"]]
        c = {"id": cid, "name": u["name"], "name_en": u["name"], "cost": u["cost"],
             "traits": names, "traits_en": names, "file": rel, "apiName": u["apiName"]}
        if u.get("unlockable") or u.get("unlockCondition"):
            c["unlock"] = u.get("unlockCondition") or ""
        champs.append(c)
        jobs.append((u["face"], rel))

    out_traits = []
    for t in sorted(traits, key=lambda t: t["name"]):
        tid = slug(t["name"])
        rel = f"assets/traits/{tid}.png"
        tiers = [{"min": e["minUnits"],
                  "color": "unique" if t["type"] == "Unique" else STYLE.get((e.get("style") or "").lower(), "gold")}
                 for e in t["effects"] if e.get("minUnits")]
        out_traits.append({"id": tid, "name": t["name"], "name_en": t["name"], "file": rel,
                           "tiers": sorted(tiers, key=lambda x: x["min"])})
        jobs.append((t["iconUrl"], rel))

    out_augs = []
    seen = set()
    for a in sorted(augs, key=lambda a: a["name"]):
        aid = slug(a["name"].replace("+", " plus"))   # 「X」和「X+」是不同增幅，代號要分開
        if aid in seen:
            continue
        seen.add(aid)
        rel = f"assets/augments/{aid}.png"
        out_augs.append({"id": aid, "name": a["name"], "name_en": a["name"],
                         "rarity": RARITY.get(a["rarity"], "gold"), "file": rel})
        jobs.append((a["iconUrl"], rel))

    items = [i for i in load(os.path.join(BASE, "items.final.json")) if i["cat"] != "emblem"]
    for t in out_traits:
        src_t = next(x for x in traits if slug(x["name"]) == t["id"])
        if src_t.get("emblemItem"):
            items.append({"id": slug(t["name"] + " emblem"), "name": t["name"] + " Emblem",
                          "name_en": t["name"] + " Emblem", "cat": "emblem", "file": t["file"]})

    with ThreadPoolExecutor(8) as pool:
        fails = [f for f in pool.map(fetch, jobs) if f]
    save("champions.final.json", champs)
    save("traits.final.json", out_traits)
    save("augments.final.json", out_augs)
    save("items.final.json", items)
    print(f"Set {set_no}：英雄 {len(champs)}、羈絆 {len(out_traits)}、增幅 {len(out_augs)}、"
          f"紋章 {sum(1 for i in items if i['cat'] == 'emblem')}；圖片 {len(jobs) - len(fails)}/{len(jobs)}")
    for f in fails[:20]:
        print("  下載失敗：", f)


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    main()
