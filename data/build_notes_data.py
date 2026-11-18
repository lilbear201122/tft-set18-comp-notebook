"""產生「英雄筆記」頁（notes.html）的資料 js/notes/data.js，並把原畫、技能圖示下載到 assets/notes/。

來源：scrape_metatft.py 的輸出 data/metatft_set<N>/（英雄、羈絆、技能、基礎數值、解鎖條件）；
羈絆各門檻的數字另外從 scrape_tftips_traits.py 的 data/tftips_set<N>/traits.json 來（MetaTFT 的說明數字是空的），
用羈絆名稱對上；對不到的羈絆就只有 MetaTFT 的沒數字說明。改版數值變了：兩支爬蟲重跑，再跑這支。
英雄方形頭像、羈絆圖示沿用筆記本已有的 assets/champions、assets/traits（build_from_metatft.py 下載的）。

用法（在 tft-comp-notebook 執行）：python data/build_notes_data.py --set 19
圖片已經有的不重抓（加 --refresh 全部重抓，例如換季或改版換了原畫）。
待辦：Community Dragon 有這季後，名稱改用中文、原畫改用遊戲商店卡的 splash_centered（見 IDEAS.md）。
"""
import json
import os
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
SPLASH = "https://cdn.metatft.com/cdn-cgi/image/width=800,format=webp/https://cdn.metatft.com/file/metatft/championsplashes/{api}.png"
ABILITY = "https://ap.tft.tools/img/s99/ability/{api}.png"
ALIAS = {"DA_19_Akali": "DA_19_Akali_Kda", "DA_19_NunuWillump": "DA_19_Nunu"}   # tactics.tools 名稱不同的英雄
STAT_KEYS = {"hp": "health", "ad": "attackDamage", "armor": "armor", "mr": "magicResist",
             "as": "attackSpeed", "mana": "mana", "mana0": "initialMana", "range": "range", "crit": "critChance"}


def slug(name):
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", name.lower())).strip("_")


def tnorm(name):
    """羈絆名稱比對用：K|DA 和 K/DA、R&B 和 RB 當成同一個。"""
    return re.sub(r"[^a-z0-9]", "", name.lower())


def load(p):
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def fetch(job, refresh):
    url, rel = job
    dest = os.path.join(ROOT, rel)
    if not refresh and os.path.exists(dest) and os.path.getsize(dest) > 0:
        return None
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "image/webp,image/*"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
        with open(dest, "wb") as f:
            f.write(data)
        return None
    except Exception as e:
        return f"{rel}（{e}）"


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = current_set()
    src = os.path.join(BASE, f"metatft_set{set_no}")
    units, traits = load(os.path.join(src, "units.json")), load(os.path.join(src, "traits.json"))
    for sub in ("splash", "ability"):
        os.makedirs(os.path.join(ROOT, "assets", "notes", sub), exist_ok=True)
    jobs = []

    tips_path = os.path.join(BASE, f"tftips_set{set_no}", "traits.json")
    tips = {tnorm(x["name"]): x for x in load(tips_path)} if os.path.exists(tips_path) else {}
    if not tips:
        print(f"⚠ 沒有 {tips_path}，羈絆門檻沒有數字（先跑 scrape_tftips_traits.py）")

    out_traits = []
    for t in traits:
        tid = slug(t["name"])
        icon = f"assets/traits/{tid}.png"
        eff = [e for e in t["effects"] if e.get("minUnits")]
        tip = tips.get(tnorm(t["name"]))
        out_traits.append({
            "id": t["apiName"], "name": t["name"], "type": t["type"],
            "bps": [e["minUnits"] for e in eff],
            "styles": ["unique" if t["type"] == "Unique" else (e.get("style") or "bronze").lower() for e in eff],
            "desc": (tip["desc"] if tip else (t.get("description_dedeved") or "")).replace("�", " "),
            "levels": tip["levels"] if tip else [],   # [{n, star, text}]：每個門檻的效果（有數字）
            "icon": icon if os.path.exists(os.path.join(ROOT, icon)) else "",
        })
    known = {t["id"] for t in out_traits}

    out_units = []
    for u in units:
        api, low = u["apiName"], u["apiName"].lower()
        st = u.get("stats") or {}
        ab = u.get("ability") or {}
        splash, ability = f"assets/notes/splash/{low}.webp", f"assets/notes/ability/{low}.png"
        jobs += [(SPLASH.format(api=low), splash), (ABILITY.format(api=ALIAS.get(api, api)), ability)]
        out_units.append({
            "id": api, "name": u["name"], "cost": u["cost"],
            "traits": [t["apiName"] for t in u["traits"] if t["apiName"] in known],
            "role": u.get("role") or "",
            "unlock": u.get("unlockCondition") or "",
            "ability": ab.get("name", ""),
            "abilityDesc": (ab.get("description_dedeved") or "").replace("�", " "),
            "img": f"assets/champions/{slug(u['name'])}.png",
            "splash": splash, "abilityIcon": ability,
            "stats": {k: (st.get(s) or None) for k, s in STAT_KEYS.items()},   # 0 代表來源還沒公開，存成 None
        })
    out_units.sort(key=lambda u: (u["cost"], u["name"]))

    with ThreadPoolExecutor(8) as pool:
        fails = [f for f in pool.map(lambda j: fetch(j, "--refresh" in sys.argv), jobs) if f]
    out = os.path.join(ROOT, "js", "notes", "data.js")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(f"/* 自動產生（data/build_notes_data.py --set {set_no}），不要手改。來源：MetaTFT Set {set_no} */\n")
        f.write("const NOTES_SET = " + json.dumps(int(set_no)) + ";\n")
        f.write("const UNITS = " + json.dumps(out_units, ensure_ascii=False) + ";\n")
        f.write("const TRAITS = " + json.dumps(out_traits, ensure_ascii=False) + ";\n")
    print(f"Set {set_no}：英雄 {len(out_units)}、羈絆 {len(out_traits)}（有門檻數字 {sum(1 for t in out_traits if t['levels'])}、"
          f"對不到 tftips 的：{[t['name'] for t in out_traits if t['name'] and tnorm(t['name']) not in tips] or '無'}）；圖片失敗 {len(fails)} 張 → {out}")
    for f in fails[:10]:
        print("  下載失敗：", f)
    check_orphans({u["id"] for u in out_units}, known)


def check_orphans(unit_ids, trait_ids):
    """筆記用 apiName 當 key；新資料裡找不到的 key（改名、代號變了）只警告，絕對不自動刪。"""
    path = os.path.join(BASE, "unit-notes.json")
    if not os.path.exists(path):
        return
    notes = load(path)
    lost = [("英雄", k) for k in notes.get("unit", {}) if k not in unit_ids] + \
           [("羈絆", k) for k in notes.get("trait", {}) if k not in trait_ids]
    if lost:
        print(f"⚠ 有 {len(lost)} 段筆記在新資料裡找不到對應（頁面上會看不到，但檔案裡還在，沒有刪）：")
        for kind, k in lost:
            print(f"   {kind} {k}")
        print("   多半是名稱代號改了：手動把 unit-notes.json 裡的 key 改成新代號（先確認頁面沒開著在寫）。")


if __name__ == "__main__":
    main()
