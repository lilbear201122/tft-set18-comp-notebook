"""筆記本的裝備資料改從根目錄的小資料庫產生：../../遊戲資料/set<N>/items.json → data/items.final.json，並下載圖片。

為什麼：Set 19 起裝備（名稱、分類、數值、輔助裝）以 `遊戲資料/` 為準（見那裡的 CLAUDE.md），筆記本不再自己抓。
用法（在 tft-comp-notebook 執行）：
  python data/build_items.py --set 19
  接著：python data/update_all_data_in_index.py（灌回 js/data.js）
做的事：
  - 名稱用官方繁中（name），英文放 name_en；id 用英文名轉的代號（跟以前一樣，存檔裡的裝備不會掉）
  - 紋章多帶 trait：對應的羈絆英文名（對 traits.final.json，比對時不分大小寫、去掉符號，K/DA ↔ K|DA）
  - 帶 stats（屬性文字）、desc（說明，數字已填好）、from（合成用的半成品 id），給滑鼠資訊卡用
  - 「其他」類（任務道具、角色專屬道具）不放
圖片一律重新下載覆蓋（新季同名裝備的圖可能換過）。
"""
import json
import os
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
GAMEDATA = os.path.join(ROOT, "..", "遊戲資料")


def slug(name: str) -> str:
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", name.lower())).strip("_")


def norm(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def fetch(job):
    url, rel = job
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        with open(os.path.join(ROOT, rel), "wb") as f:
            f.write(data)
        return None
    except Exception as e:
        return f"{rel} ← {url}（{e}）"


def main():
    set_no = current_set()
    src = os.path.join(GAMEDATA, f"set{set_no}", "items.json")
    if not os.path.exists(src):
        raise SystemExit(f"找不到 {src}，先在 Z:\\tft 跑 python 遊戲資料/update.py --set {set_no} --line pbe")
    with open(src, encoding="utf-8") as f:
        rows = [r for r in json.load(f) if r["cat"] != "other"]
    with open(os.path.join(BASE, "traits.final.json"), encoding="utf-8") as f:
        traits = {norm(t["name_en"]): t["name_en"] for t in json.load(f)}

    ids = {r["apiName"]: slug(r["name_en"] or r["apiName"]) for r in rows}
    dup = {i for i in ids.values() if list(ids.values()).count(i) > 1}
    if dup:
        raise SystemExit(f"英文名轉出的代號重複：{sorted(dup)}")

    out, jobs, no_trait = [], [], []
    os.makedirs(os.path.join(ROOT, "assets", "items"), exist_ok=True)
    for r in rows:
        iid = ids[r["apiName"]]
        rel = f"assets/items/{iid}.png"
        it = {"id": iid, "apiName": r["apiName"], "name": r["name"], "name_en": r["name_en"], "cat": r["cat"],
              "file": rel, "stats": [s["text"] for s in r["stats"]], "desc": r["desc"],
              "from": [ids[c] for c in r["from"] if c in ids]}
        if r["cat"] == "emblem":
            t = traits.get(norm(re.sub(r"\s*Emblem$", "", r["name_en"])))
            if t:
                it["trait"] = t
            else:
                no_trait.append(r["name_en"])
        out.append(it)
        jobs.append((r["icon"], rel))

    with ThreadPoolExecutor(8) as pool:
        fails = [f for f in pool.map(fetch, jobs) if f]
    with open(os.path.join(BASE, "items.final.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    by = {}
    for it in out:
        by[it["cat"]] = by.get(it["cat"], 0) + 1
    print(f"Set {set_no} 裝備 {len(out)} 件 {by}；圖片 {len(jobs) - len(fails)}/{len(jobs)}")
    if no_trait:
        print("紋章對不到羈絆：", no_trait)
    for x in fails[:20]:
        print("  下載失敗：", x)


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    main()
