"""從 tftips.app 的「SET<N> Traits」頁抓羈絆各門檻的實際數字（例如 Arcanist (2) 12% AP、25% AP for Arcanists）。

為什麼用它：MetaTFT 和 tactics.tools 的羈絆說明只有門檻、數字是空的（遊戲資料把數字放在另一張表）；
Community Dragon 新季剛開時還沒有。tftips 有把數字填好（標「PBE 初步數值」，改版會跟著更新）。

用法（在 tft-comp-notebook 執行）：python data/scrape_tftips_traits.py --set 19
輸出 data/tftips_set<N>/traits.json：[{key, name, desc, levels: [{n, star, text}]（star：K/DA 這種門檻是星數不是人數）}]
  key 是網址代號（19_arcanist），build_notes_data.py 用它對到 MetaTFT 的 apiName（DA_19_Arcanist）。
數值變了（改版）重跑這支，再跑 build_notes_data.py 就會更新頁面。
網站改版抓不到時會直接報錯停下，不會寫出空檔案。
"""
import html as htmllib
import json
import os
import re
import sys
import urllib.request

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
# 說明裡的屬性小圖示 → 文字（頁面上是 <i class="tft-desc-icon-stat-ap">）
ICON = {"stat-ad": "AD", "stat-ap": "AP", "stat-ar": "Armor", "stat-as": "AS", "stat-cc": "Crit",
        "stat-cd": "Crit Dmg", "stat-da": "Dmg Amp", "stat-dr": "Durability", "stat-hp": "HP",
        "stat-mp": "Mana", "stat-mpr": "Mana Regen", "stat-mr": "MR", "stat-sv": "Omnivamp", "goldcoins": "gold"}


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read().decode("utf-8")


def text(frag):
    """HTML 片段 → 純文字：圖示換成屬性名，「12%&nbsp;(圖示)」變成「12% AP」、兩個圖示相連變「AD/AP」。"""
    frag = re.sub(r"(?:<i class='[^']*tft-desc-icon-[\w-]+'[^>]*></i>)+",
                  lambda m: "/".join(ICON.get(k, "") for k in re.findall(r"tft-desc-icon-([\w-]+)'", m.group(0))), frag)
    frag = re.sub(r"<br\s*/?>", "\n", frag)
    t = htmllib.unescape(re.sub(r"<[^>]+>", "", frag)).replace("\xa0", " ")
    t = re.sub(r"\(\s*([^()]*?)\s*\)",
               lambda m: " " + m.group(1) if m.group(1).split("/")[0] in ICON.values() else m.group(0), t)
    t = re.sub(r"[ \t]+", " ", re.sub(r"[ \t]+([,;.])", r"\1", t))
    # 遊戲內即時計數的欄位（「Health:」「Current Score:」後面本來是數字），網頁上是空的，整行拿掉
    lines = [x.strip() for x in t.split("\n")]
    return "\n".join(x for x in lines if x and not x.endswith(":")).strip()


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = current_set()
    page = get(f"https://tftips.app/en/set{set_no}/traits")
    out = []
    # 每個羈絆：<a href="/traits/19_xxx">名稱</a> … <div class="trait-description …">說明<ul><li>(2) …</li></ul></div>
    for m in re.finditer(r'<a href="/traits/(\d+_\w+)"[^>]*>(.*?)</a>(.*?)class="trait-description[^"]*">(.*?)</div>',
                         page, re.S):
        key, name_html, _, body = m.groups()
        if not key.startswith(f"{set_no}_"):
            continue
        name = text(name_html)
        head, _, lis = body.partition("<ul")
        levels = []
        for li in re.findall(r"<li>(.*?)</li>", lis, re.S):
            t = text(li)
            lv = re.match(r"\(?(\d+)(★?)\)\s*(.*)", t, re.S)   # (2)、3)（Beach Pop）、(5★)（K/DA 算星數）
            if lv:
                levels.append({"n": int(lv.group(1)), "star": bool(lv.group(2)), "text": lv.group(3).strip()})
            elif levels:
                levels[-1]["text"] += "\n" + t   # 沒有門檻號的一行，接在上一個門檻後面
            else:
                head += "\n" + li
        out.append({"key": key, "name": name, "desc": text(head), "levels": levels})
    if len(out) < 20:
        raise SystemExit(f"tftips 只抓到 {len(out)} 個羈絆（網站改版了？），沒有寫檔。")
    dest = os.path.join(BASE, f"tftips_set{set_no}")
    os.makedirs(dest, exist_ok=True)
    with open(os.path.join(dest, "traits.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"Set {set_no}：羈絆 {len(out)}（有門檻數字的 {sum(1 for t in out if t['levels'])}）→ {dest}")


if __name__ == "__main__":
    main()
