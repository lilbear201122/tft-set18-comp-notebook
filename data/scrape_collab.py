"""從 tftips.app 抓「合作」羈絆的英雄組合，產生 js/collab-data.js。

合作每局從 N 組（Set 19 是 40 組）裡隨機選一組，那組的英雄額外獲得「合作」；索娜本身就有、不在組合裡。
筆記本每個站位版本可以設定「這版是哪一組」（js/collab.js），這支只負責把組合清單抓下來。

用法（在 tft-comp-notebook 執行）：python data/scrape_collab.py --set 19 --version 19.1
組合會改版，所以照遊戲版本分開存（--version 跟筆記本「版本」的規則版本號一樣，例如 19.1）：
同一版重跑會覆蓋那一版，新版本就多一份，舊版本留著；換季時舊季的會清掉。
對不到遊戲資料的英雄或抓到 0 組會直接報錯停下，不寫檔。
"""
import datetime
import json
import os
import re
import sys
import urllib.request

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
# tftips 圖片名稱跟遊戲內部名稱對不上的，手寫在這裡（對不到時腳本會報錯，照錯誤訊息補一行）
ALIAS = {}
# 本身就有合作、不在組合清單裡的英雄（兩頁都讀 collab-data.js 的 COLLAB_INNATE）；用遊戲檔的 apiName（2026-11-25 起）
INNATE = {19: ["DA_Sona19"]}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode("utf-8")


def tips_key(api: str) -> str:
    """遊戲檔 apiName → tftips 圖片代號：DA_RenataGlasc19 → 19_renataglasc，DA_19_Ahri → 19_ahri。"""
    m = re.match(r"DA_(\d+)_(\w+)$", api) or None
    if m:
        return f"{m.group(1)}_{m.group(2).lower()}"
    m = re.match(r"DA_(\w+?)(\d+)$", api)
    return f"{m.group(2)}_{m.group(1).lower()}" if m else api.lower()


def notebook_champions():
    """遊戲資料的英雄 → {tftips 圖片代號（例如 19_renataglasc）: 遊戲檔 apiName（DA_RenataGlasc19）}"""
    import gamedata
    champs = gamedata.load("units", current_set())
    m = {tips_key(c["apiName"]): c["apiName"] for c in champs}
    ids = {c["apiName"] for c in champs}
    for k, v in ALIAS.items():
        if v not in ids:
            sys.exit(f"別名表的 {k} → {v} 在遊戲資料找不到")
        m[k] = v
    return m


def load_existing(path):
    if not os.path.exists(path):
        return {}
    m = re.search(r"const COLLAB_COMBOS_BY_VERSION = (\{.*\});", open(path, encoding="utf-8").read(), re.S)
    return json.loads(m.group(1)) if m else {}


def main():
    set_no = current_set()
    if "--set" in sys.argv:
        set_no = int(sys.argv[sys.argv.index("--set") + 1])
    if "--version" not in sys.argv:
        sys.exit("要給 --version（例如 19.1），跟筆記本版本的規則版本號一樣")
    version = sys.argv[sys.argv.index("--version") + 1]

    html = get(f"https://tftips.app/en/set{set_no}/tables/collab-patterns")
    body = html[html.find("<tbody"):html.find("</tbody>")]
    by_img = notebook_champions()
    combos = []
    for row in re.findall(r"<tr>(.*?)</tr>", body, re.S):
        ids = []
        for k in re.findall(rf"champ/sm/({set_no}_[a-z0-9]+)\.avif", row):
            if k not in by_img:
                sys.exit(f"對不到筆記本英雄：{k}（在 ALIAS 補一行，或遊戲資料還沒更新）")
            ids.append(by_img[k])
        if ids:
            combos.append(ids)
    if not combos:
        sys.exit("一組都沒抓到：tftips 頁面可能改版了")

    out = os.path.join(ROOT, "js", "collab-data.js")
    data = {k: v for k, v in load_existing(out).items() if k.startswith(f"{set_no}.")}
    data[version] = {"fetched": datetime.date.today().isoformat(), "combos": combos}
    data = dict(sorted(data.items(), key=lambda kv: [int(x) for x in kv[0].split(".")]))
    with open(out, "w", encoding="utf-8") as f:
        f.write('"use strict";\n')
        f.write(f"/* 由 data/scrape_collab.py 產生，不要手改。Set {set_no} 合作羈絆的英雄組合，照遊戲版本分開存\n"
                f"   （版本號＝筆記本版本的規則版本號；每局隨機一組，索娜不在內）。 */\n")
        f.write("const COLLAB_INNATE = " + json.dumps(INNATE.get(set_no, [])) + ";\n")
        f.write("const COLLAB_COMBOS_BY_VERSION = " + json.dumps(data, ensure_ascii=False) + ";\n")
    print(f"{version}：寫出 {len(combos)} 組 → {out}（共 {len(data)} 個版本）")


if __name__ == "__main__":
    main()
