"""從 MetaTFT 的「New Set」頁抓新季資料：英雄（含解鎖條件、技能、數值）、羈絆（含門檻、效果）、增幅。

為什麼用它：新季剛開 PBE 時 Community Dragon 常常還沒更新；MetaTFT 把整季資料直接打包在網頁程式
（main-*.js）裡，三種資料都有，解鎖條件也比 tactics.tools 完整。
英雄方形頭像 MetaTFT 沒有，用 tactics.tools 的（scrape_tactics_tools.py 同一套網址）。

用法（在 tft-comp-notebook 執行）：
  python data/scrape_metatft.py --set 19
輸出到 data/metatft_set<N>/：
  units.json      英雄：apiName、name、cost、traits、role、unlockable、unlockCondition、stats、ability，另加 face（方形頭像網址）
  traits.json     羈絆：apiName、name、type（Band／Class／Unique…）、effects（門檻、顏色、效果）、units，另加 iconUrl
  augments.json   增幅：apiName、name、description、rarity（Silver／Gold／Prismatic）、tags，另加 iconUrl
只存原始資料，不動筆記本流程用的 *_raw.json；要灌進筆記本等 Community Dragon 有中文名再接。
網站改版抓不到時會直接報錯停下，不會寫出空檔案。
"""
import json
import os
import re
import sys
import urllib.request

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
SITE = "https://www.metatft.com"
CDN = "https://cdn.metatft.com/file/metatft"
FACE = "https://ap.tft.tools/img/s99/face/{api}.jpg"
# 兩個網站名稱不一樣的英雄：MetaTFT 的 apiName → tactics.tools 頭像用的名稱
FACE_ALIAS = {"DA_19_Akali": "DA_19_Akali_Kda", "DA_19_NunuWillump": "DA_19_Nunu"}


def get(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode("utf-8")


def embedded_json(js: str):
    """網頁程式裡每一段 JSON.parse(`...`) 的內容，一段一段解出來。"""
    for m in re.finditer(r"JSON\.parse\(`", js):
        body = js[m.end():js.find("`)", m.end())]
        # 這是 JavaScript 的反引號字串：\\ \` \$ 要還原成單一字元，其他跳脫留給 JSON 處理
        text = re.sub(r"\\(.)", lambda x: x.group(1) if x.group(1) in "\\`$" else "\\" + x.group(1), body)
        try:
            yield json.loads(text)
        except ValueError:
            continue


def classify(blocks, set_no: str) -> dict:
    """依欄位認出哪一段是英雄、羈絆、增幅（變數名稱每次改版都會變，不能靠名字找）。"""
    prefix = f"DA_{set_no}_"
    found = {}
    for b in blocks:
        if not (isinstance(b, list) and b and isinstance(b[0], dict)):
            continue
        keys = set(b[0])
        if {"cost", "unlockable", "traits"} <= keys and any(x.get("apiName", "").startswith(prefix) for x in b):
            found["units"] = b
        elif {"effects", "units", "type"} <= keys and any(x.get("apiName", "").startswith(prefix) for x in b):
            found["traits"] = b
        elif {"rarity", "description"} <= keys and len(b) > 100:
            found.setdefault("augments", b)   # 增幅的 apiName 沒有賽季號碼，取第一段夠大的
    return found


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = current_set()
    page = get(f"{SITE}/new-set")
    script = re.search(r'src="(/assets/main-[\w-]+\.js)"', page)
    if not script:
        raise SystemExit("MetaTFT 首頁找不到 main-*.js（網站改版了？），沒有寫檔。")
    data = classify(embedded_json(get(SITE + script.group(1))), set_no)
    missing = {"units", "traits", "augments"} - set(data)
    if missing:
        raise SystemExit(f"MetaTFT 上找不到 Set {set_no} 的 {sorted(missing)}（還沒上，或網站改版了），沒有寫檔。")

    for u in data["units"]:
        u["face"] = FACE.format(api=FACE_ALIAS.get(u["apiName"], u["apiName"]))
    for t in data["traits"]:
        t["iconUrl"] = f"{CDN}/traits/{t['apiName'].lower()}.png"
    for a in data["augments"]:
        a["iconUrl"] = f"{CDN}/augments/{(a.get('icon') or 'missing-t1').lower()}.png"

    out_dir = os.path.join(BASE, f"metatft_set{set_no}")
    os.makedirs(out_dir, exist_ok=True)
    for name, rows in data.items():
        with open(os.path.join(out_dir, f"{name}.json"), "w", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False, indent=1)

    units, augs = data["units"], data["augments"]
    by_cost, by_rarity = {}, {}
    for u in units:
        by_cost[u["cost"]] = by_cost.get(u["cost"], 0) + 1
    for a in augs:
        by_rarity[a["rarity"]] = by_rarity.get(a["rarity"], 0) + 1
    locked = [u for u in units if u.get("unlockable")]
    print(f"Set {set_no}：英雄 {len(units)}（各費用 {dict(sorted(by_cost.items()))}；"
          f"需解鎖 {len(locked)}，沒寫條件 {sum(1 for u in locked if not u.get('unlockCondition'))}）、"
          f"羈絆 {len(data['traits'])}、增幅 {len(augs)} {by_rarity} → {out_dir}")


if __name__ == "__main__":
    main()
