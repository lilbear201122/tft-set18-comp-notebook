"""產生「英雄筆記」頁（notes.html）的資料 js/notes/data.js，並把原畫、技能圖示下載到 assets/notes/。

來源：scrape_metatft.py 的輸出 data/metatft_set<N>/（英雄、羈絆、技能、基礎數值、解鎖條件）；
羈絆各門檻、技能（1/2/3 星數字）、解鎖條件的說明另外從 scrape_tftips.py 的 data/tftips_set<N>/ 來（MetaTFT 的說明數字是空的），
用羈絆名稱對上；對不到的羈絆就只有 MetaTFT 的沒數字說明。改版數值變了：兩支爬蟲重跑，再跑這支。
基礎數值（生命、雙防、攻速、攻擊距離、魔力）改讀根目錄 ../遊戲資料/set<N>/units.json（從遊戲檔抽的，跟著改版更新），
用英文名對上（同名取第一筆，例如 Akali 對到 K/DA 版）；對不到才退回 MetaTFT 預覽頁的值。
英雄方形頭像、羈絆圖示沿用筆記本已有的 assets/champions、assets/traits（build_from_metatft.py 下載的）。

用法（在 tft-comp-notebook 執行）：python data/build_notes_data.py --set 19
圖片已經有的不重抓（加 --refresh 全部重抓，例如換季或改版換了原畫）。
中文（暫譯）：說明文字查 data/zh_draft_set<N>.json（英文原文 → 譯文，translate_draft.py 用免費 GPT 翻的）。
  查不到的（新的或改版改了字）照英文顯示，並列進 data/zh_draft_todo.json，跑 translate_draft.py 補翻。
  有正式繁中資料後換掉這套（見 IDEAS.md）。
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
GAME_DATA = os.path.join(os.path.dirname(ROOT), "遊戲資料", "set{n}", "units.json")


def game_stats(set_no):
    """遊戲資料的基礎數值，key 是小寫英文名（同名取第一筆）。檔案不在就回空的。"""
    path = GAME_DATA.format(n=set_no)
    if not os.path.exists(path):
        print(f"⚠ 沒有 {path}，基礎數值只能用 MetaTFT 預覽頁的（多半是空的）")
        return {}
    out = {}
    for u in load(path):
        out.setdefault(u["name_en"].lower(), u["stats"])
    return out


def game_cashouts(set_no):
    """遊戲資料 traits.json 裡羈絆的寶珠表（合作：每累積幾次鼓舞開一顆，依階段機率），key 是小寫英文名。檔案不在就回空的。"""
    path = os.path.join(os.path.dirname(GAME_DATA), "traits.json").format(n=set_no)
    if not os.path.exists(path):
        return {}
    return {t["name_en"].lower(): t["cashouts"] for t in load(path) if t.get("cashouts")}


def slug(name):
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", name.lower())).strip("_")


TIPS_ALIAS = {"DA_19_Akali": "19_akalikda"}   # tftips 網址代號跟 MetaTFT 對不起來的英雄


def tip_of(champ_tips, u):
    """MetaTFT 的英雄 → tftips 的資料：先用網址代號（DA_19_Ahri → 19_ahri），再用名稱。"""
    api = u["apiName"]
    return champ_tips.get(TIPS_ALIAS.get(api, api.lower().replace("da_", "", 1))) or champ_tips.get(tnorm(u["name"]))


def tnorm(name):
    """羈絆名稱比對用：K|DA 和 K/DA、R&B 和 RB 當成同一個。"""
    return re.sub(r"[^a-z0-9]", "", name.lower())


ZH, TODO, USED = {}, [], set()


def zh(text):
    """英文說明 → 暫譯中文；沒譯到的記進待翻清單、先回英文。"""
    if not text:
        return text
    if text in ZH:
        USED.add(text)
        return ZH[text]
    if text not in TODO:
        TODO.append(text)
    return text


ROLE = {"Attack": "AD", "Magic": "AP", "Hybrid": "混合", "Manaless": "無魔力", "Tank": "坦克", "Fighter": "戰士",
        "Caster": "法師", "Marksman": "射手", "Assassin": "刺客", "Specialist": "特化"}


def role_zh(role):
    """英雄定位（Magic Caster、Manaless Tank Magic）→ 中文，固定對照不用翻譯。"""
    w = role.split()
    w = [x for x in w if x in ("Attack", "Magic", "Hybrid")] + [x for x in w if x not in ("Attack", "Magic", "Hybrid")]
    return " ".join(ROLE.get(x, x) for x in w)   # AP 法師、AD 無魔力 坦克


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

    zh_path = os.path.join(BASE, f"zh_draft_set{set_no}.json")
    ZH.update(load(zh_path) if os.path.exists(zh_path) else {})
    tips_path = os.path.join(BASE, f"tftips_set{set_no}", "traits.json")
    tips = {tnorm(x["name"]): x for x in load(tips_path)} if os.path.exists(tips_path) else {}
    if not tips:
        print(f"⚠ 沒有 {tips_path}，羈絆門檻沒有數字（先跑 scrape_tftips.py）")

    cash = game_cashouts(set_no)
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
            "desc": zh((tip["desc"] if tip else (t.get("description_dedeved") or "")).replace("�", " ")),
            "levels": [dict(l, text=zh(l["text"])) for l in tip["levels"]] if tip else [],   # [{n, star, text}]：每個門檻的效果（有數字）
            "icon": icon if os.path.exists(os.path.join(ROOT, icon)) else "",
            **({"cashouts": cash[t["name"].lower()]} if t["name"].lower() in cash else {}),   # [{stage, options:[{chance, units:[{cost, count}], orb, gold}]}]
        })
    known = {t["id"] for t in out_traits}

    cp_path = os.path.join(BASE, f"tftips_set{set_no}", "champs.json")
    champ_tips = {}
    for c in (load(cp_path) if os.path.exists(cp_path) else []):   # 用網址代號（19_ahri）和名稱都能查
        if c["desc"]:
            champ_tips[c["key"]] = champ_tips[tnorm(c["name"])] = c

    real_stats = game_stats(set_no)
    out_units = []
    for u in units:
        api, low = u["apiName"], u["apiName"].lower()
        st = u.get("stats") or {}
        ab = u.get("ability") or {}
        cp = tip_of(champ_tips, u)
        splash, ability = f"assets/notes/splash/{low}.webp", f"assets/notes/ability/{low}.png"
        jobs += [(SPLASH.format(api=low), splash), (ABILITY.format(api=ALIAS.get(api, api)), ability)]
        out_units.append({
            "id": api, "name": u["name"], "cost": u["cost"],
            "traits": [t["apiName"] for t in u["traits"] if t["apiName"] in known],
            "role": role_zh(u.get("role") or ""),
            "unlock": zh((cp or {}).get("unlock") or u.get("unlockCondition") or "") if u.get("unlockable") else "",   # 有條件文字不一定要解鎖（Nasus、Renata…），以 unlockable 為準
            "ability": (cp or {}).get("ability") or ab.get("name", ""),
            "abilityDesc": zh((cp or {}).get("desc") or (ab.get("description_dedeved") or "").replace("�", " ")),
            "img": f"assets/champions/{slug(u['name'])}.png",
            "splash": splash, "abilityIcon": ability,
            "stats": real_stats.get(u["name"].lower())
                     or {k: (st.get(s) or None) for k, s in STAT_KEYS.items()},   # 0 代表來源還沒公開，存成 None
        })
    out_units.sort(key=lambda u: (u["cost"], u["name"]))

    with ThreadPoolExecutor(8) as pool:
        fails = [f for f in pool.map(lambda j: fetch(j, "--refresh" in sys.argv), jobs) if f]
    out = os.path.join(ROOT, "js", "notes", "data.js")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(f"/* 自動產生（data/build_notes_data.py --set {set_no}），不要手改。來源：MetaTFT Set {set_no} */\n")
        # 包成一個 NOTES_DATA：筆記本頁（index.html）也載入這份做滑鼠資訊卡，它自己已有 TRAITS，分開取名才不會撞
        f.write("const NOTES_DATA = {\n")
        f.write("set: " + json.dumps(int(set_no)) + ",\n")
        f.write("units: " + json.dumps(out_units, ensure_ascii=False) + ",\n")
        f.write("traits: " + json.dumps(out_traits, ensure_ascii=False) + "\n};\n")
    no_cp = [u["name"] for u in units if not tip_of(champ_tips, u)]
    print(f"英雄技能沒對到 tftips（用 MetaTFT 沒數字的說明）：{no_cp or '無'}")
    print(f"Set {set_no}：英雄 {len(out_units)}、羈絆 {len(out_traits)}（有門檻數字 {sum(1 for t in out_traits if t['levels'])}、"
          f"對不到 tftips 的：{[t['name'] for t in out_traits if t['name'] and tnorm(t['name']) not in tips] or '無'}）；圖片失敗 {len(fails)} 張 → {out}")
    for f in fails[:10]:
        print("  下載失敗：", f)
    with open(os.path.join(BASE, "zh_draft_todo.json"), "w", encoding="utf-8") as f:
        json.dump(TODO, f, ensure_ascii=False, indent=1)
    stale = set(ZH) - USED   # 原文已經不用了（改版、換來源）的舊譯文，清掉免得越積越多
    if stale:
        with open(zh_path, "w", encoding="utf-8") as f:
            json.dump({k: v for k, v in ZH.items() if k in USED}, f, ensure_ascii=False, indent=1)
    print(f"中文暫譯：{len(USED)} 條用到（清掉不用的 {len(stale)} 條）、{len(TODO)} 條還沒翻（data/zh_draft_todo.json；跑 translate_draft.py 補）")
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
