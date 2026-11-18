"""從 tactics.tools 的「Set Update」頁爬當季英雄：名稱、費用、羈絆、頭像、解鎖條件。

為什麼用它：新季剛開 PBE 時，Community Dragon 常常還沒更新，tactics.tools 通常比較早有完整名單，
而且費用是遊戲裡真的費用（Community Dragon 會把需要解鎖的 7 費標成 5 費）。

用法（在 tft-comp-notebook 執行）：
  python data/scrape_tactics_tools.py --set 19                      # 寫進 data/champions_raw.json
  python data/scrape_tactics_tools.py --set 19 --out 某路徑.json     # 只看看，不動流程用的檔案

輸出格式跟 champions_raw.json 一樣（name / cost / url / traits），多兩個欄位：
  apiName：遊戲內部名稱（例如 DA_19_Kobuko，跟資料庫規則用的名稱同一套）
  unlock ：需要解鎖的英雄才有，值是解鎖條件原文（網站沒寫條件時是空字串）
網站改版時這支會抓不到東西，會直接報錯停下，不會寫出空檔案。
"""
import html as htmllib
import json
import os
import re
import sys
import urllib.request

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
URL = "https://tactics.tools/info/set-update"
FACE = "https://ap.tft.tools/img/s99/face/{api}.jpg"   # 方形頭像（實際是 webp，瀏覽器照樣能顯示）


def fetch() -> str:
    req = urllib.request.Request(URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8")


def parse(page: str, set_no: str) -> list:
    page = re.sub(r'class="[^"]*"', "", page)   # 樣式類別很長又常變，先拿掉比較好比對
    card = re.compile(
        r'>([^<>]+)<div >(\d+)<img  alt="gold"[^>]*/></div></div>'
        r'<img  alt="[^"]*" src="[^"]*face_full_ultrawide/(DA_%s_\w+)\.jpg' % set_no)
    units = {}
    for m in card.finditer(page):
        name, cost, api = htmllib.unescape(m.group(1)), int(m.group(2)), m.group(3)
        block = page[m.end():page.find('role="tablist"', m.end())]   # 這張卡片到能力分頁為止
        traits = [htmllib.unescape(t) for t in
                  re.findall(r'<img alt="([^"]+?) \d+"\s+src="[^"]*trait-icons', block)]
        u = {"name": name, "cost": cost, "url": FACE.format(api=api), "traits": traits, "apiName": api}
        if "unlock.svg" in block:
            cond = re.search(r'Unlock: </span><div ><span ><span>(.*?)</span>', block)
            u["unlock"] = htmllib.unescape(cond.group(1)) if cond else ""
        units[api] = u
    return sorted(units.values(), key=lambda u: (u["cost"], u["name"]))


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = current_set()
    out = os.path.join(BASE, "champions_raw.json")
    if "--out" in sys.argv:
        out = sys.argv[sys.argv.index("--out") + 1]
    units = parse(fetch(), set_no)
    if not units:
        raise SystemExit(f"tactics.tools 上找不到 Set {set_no} 的英雄（還沒上，或網站改版了），沒有寫檔。")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(units, f, ensure_ascii=False, indent=1)
    by_cost = {}
    for u in units:
        by_cost[u["cost"]] = by_cost.get(u["cost"], 0) + 1
    locked = [u for u in units if "unlock" in u]
    print(f"Set {set_no}：{len(units)} 位英雄，各費用 {dict(sorted(by_cost.items()))}；"
          f"需解鎖 {len(locked)} 位（{sum(1 for u in locked if not u['unlock'])} 位網站沒寫條件）→ {out}")


if __name__ == "__main__":
    main()
