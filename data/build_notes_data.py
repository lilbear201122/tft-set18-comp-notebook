"""產生「英雄筆記」頁（notes.html）的資料 js/notes/data.js，並把技能圖示下載到 assets/notes/ability/。

來源只有根目錄 ../遊戲資料/set<N>/（units.json、traits.json；2026-11-25 起，MetaTFT 網頁、tftips、GPT 暫譯退場）：
名稱、技能說明（1/2/3 星數字）、羈絆各階效果、解鎖條件都是官方繁中（PBE 還沒翻的照原文）。
英雄、羈絆的 id 是遊戲檔的 apiName（DA_Elise19）；舊筆記的 key（DA_19_Elise）由 data/notes-id-map.set<N>.json 帶進
NOTES_DATA.oldIds，頁面載入時 js/note-keys.js 換成新 key。
原畫沿用之前下載的 assets/notes/splash/<舊 key 小寫>.webp（遊戲資料沒有原畫）；沒有的用遊戲資料的方形頭像。
英雄方形頭像、羈絆圖示沿用筆記本已有的 assets/champions、assets/traits（id 規則見 data/gamedata.py）。

用法（在 tft-comp-notebook 執行）：python data/build_notes_data.py --set 19
圖片已經有的不重抓（加 --refresh 全部重抓）。
"""
import json
import os
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import gamedata
from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)

ROLE = {"Attack": "AD", "Magic": "AP", "Hybrid": "混合", "Manaless": "無魔力", "Tank": "坦克", "Fighter": "戰士",
        "Caster": "法師", "Marksman": "射手", "Assassin": "刺客", "Specialist": "特化"}
TYPE = {"unique": "Unique", "class": "Class", "origin": "Origin", "": "Band"}   # 遊戲資料的類型 → 頁面用的（樂團在原始檔是空字串）
STAR_TRAITS = {"DA_KDA19"}   # 門檻數的是「總星等」不是人數，頁面在數字後面加 ★


def role_zh(role: str) -> str:
    """DA_Role_MagicTank → AP 坦克。"""
    w = re.findall(r"[A-Z][a-z]+", role.replace("DA_Role_", ""))
    w = [x for x in w if x in ("Attack", "Magic", "Hybrid")] + [x for x in w if x not in ("Attack", "Magic", "Hybrid")]
    return " ".join(ROLE.get(x, x) for x in w)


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


def build_traits(gt):
    out = []
    for t in gt:
        tiers = [x for x in t["tiers"] if (x.get("min") or 0) > 0]
        bps, styles = [], []
        for x in tiers:   # 同一個人數有好幾階（心之鋼 7、True Damage A／B 面）：圓點只畫一個，顏色取最後一階
            if x["min"] in bps:
                i = bps.index(x["min"])
                styles[i] = x.get("style") or styles[i]
            else:
                bps.append(x["min"])
                styles.append(x.get("style") or ("unique" if t["type"] == "unique" else "bronze"))
        icon = f"assets/traits/{gamedata.trait_slug(t)}.png"
        out.append({
            "id": t["apiName"], "name": t["name"], "name_en": t["name_en"], "type": TYPE.get(t["type"], t["type"]),
            "bps": bps, "styles": styles, "desc": t.get("desc") or "",
            "levels": [{"n": x["min"], "star": t["apiName"] in STAR_TRAITS, "text": re.sub(r"^\(\d+\)\s*", "", x["desc"])} for x in tiers if x.get("desc")],   # 遊戲說明開頭的「(2)」跟圓點重複，拿掉
            "icon": icon if os.path.exists(os.path.join(ROOT, icon)) else "",
            **({"cashouts": t["cashouts"]} if t.get("cashouts") else {}),   # [{stage, options:[{chance, units:[{cost, count}], orb, gold}]}]
        })
    return out


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = current_set()
    gu, gt = gamedata.load("units", set_no), gamedata.load("traits", set_no)
    map_path = os.path.join(BASE, f"notes-id-map.set{set_no}.json")
    idmap = load(map_path) if os.path.exists(map_path) else {"units": {}, "traits": {}}
    old_of = {v: k for k, v in idmap["units"].items()}
    os.makedirs(os.path.join(ROOT, "assets", "notes", "ability"), exist_ok=True)

    out_traits = build_traits(gt)
    known = {t["id"] for t in out_traits}
    jobs, out_units = [], []
    for u in gu:
        ab = u["ability"]
        ability = f"assets/notes/ability/{u['apiName'].lower()}.png"
        jobs.append((ab["icon"], ability))
        old_splash = f"assets/notes/splash/{old_of.get(u['apiName'], '').lower()}.webp"
        out_units.append({
            "id": u["apiName"], "name": u["name"], "name_en": u["name_en"], "cost": u["cost"],
            "traits": [t for t in u["traits"] if t in known],
            "role": role_zh(u.get("role") or ""),
            "unlock": u.get("unlock") or "",
            "ability": ab.get("name") or "",
            "abilityDesc": ab.get("desc") or "",
            "img": f"assets/champions/{gamedata.champ_id(u)}.png",
            "splash": old_splash if old_of.get(u["apiName"]) and os.path.exists(os.path.join(ROOT, old_splash)) else u["face"],
            "abilityIcon": ability,
            "stats": u["stats"],
        })
    out_units.sort(key=lambda u: (u["cost"], u["name_en"]))

    with ThreadPoolExecutor(8) as pool:
        fails = [f for f in pool.map(lambda j: fetch(j, "--refresh" in sys.argv), jobs) if f]
    rel = gamedata.meta(set_no)
    out = os.path.join(ROOT, "js", "notes", "data.js")
    with open(out, "w", encoding="utf-8") as f:
        f.write(f"/* 自動產生（data/build_notes_data.py --set {set_no}），不要手改。來源：遊戲資料 {rel['snapshot']} */\n")
        # 包成一個 NOTES_DATA：筆記本頁（index.html）也載入這份做滑鼠資訊卡，它自己已有 TRAITS，分開取名才不會撞
        f.write("const NOTES_DATA = {\n")
        f.write("set: " + json.dumps(int(set_no)) + ",\n")
        f.write("release: " + json.dumps(rel["release"]) + ",\n")
        f.write("oldIds: " + json.dumps({**idmap["units"], **idmap["traits"]}, ensure_ascii=False) + ",\n")
        f.write("units: " + json.dumps(out_units, ensure_ascii=False) + ",\n")
        f.write("traits: " + json.dumps(out_traits, ensure_ascii=False) + "\n};\n")
    print(f"Set {set_no}（遊戲資料 {rel['snapshot']}）：英雄 {len(out_units)}、羈絆 {len(out_traits)}；圖片失敗 {len(fails)} 張 → {out}")
    for f in fails[:10]:
        print("  下載失敗：", f)
    check_orphans({u["id"] for u in out_units}, known, idmap)


def check_orphans(unit_ids, trait_ids, idmap):
    """筆記用 apiName 當 key；新資料裡找不到的 key（改名、代號變了）只警告，絕對不自動刪。
    舊 key（DA_19_X）照 idmap 換過再比（頁面載入時也是這樣換），換完還對不到的才算。"""
    path = os.path.join(BASE, "unit-notes.json")
    if not os.path.exists(path):
        return
    notes = load(path)
    um, tm = idmap.get("units", {}), idmap.get("traits", {})
    lost = [("英雄", k) for k in notes.get("unit", {}) if um.get(k, k) not in unit_ids] + \
           [("羈絆", k) for k in notes.get("trait", {}) if tm.get(k, k) not in trait_ids]
    for kind, key in (("英雄", "unit"), ("羈絆", "trait")):
        n = len(notes.get(key, {}))
        print(f"{kind}筆記對得到：{n - sum(1 for x in lost if x[0] == kind)}／{n}")
    if lost:
        print(f"⚠ 有 {len(lost)} 段筆記在新資料裡找不到對應（頁面上會看不到，但檔案裡還在，沒有刪）：")
        for kind, k in lost:
            print(f"   {kind} {k}")
        print("   多半是名稱代號改了：在 data/notes-id-map.set<N>.json 補上舊 key → 新 key。")


if __name__ == "__main__":
    main()
