"""增幅圖示改用 Community Dragon 的遊戲真圖，不用 MetaTFT 的霓虹佔位圖。

為什麼：新季剛開時 MetaTFT 給的增幅圖是桃紅／深藍的霓虹示意圖（或灰底「T」缺圖），不是遊戲裡的樣子。
Community Dragon 雖然還沒有新季的整季資料，但 items 清單裡常常已經有新季增幅的代號（例如 DA_GlassCannon_Silver），
沿用舊季的增幅也有舊圖。先用代號對、對不到再用英文名稱對；兩邊都沒有（或只有 missing-t 佔位）就把 file 設成 null，
筆記本會改顯示文字色塊。

用法（在 tft-comp-notebook 執行）：
  python data/augment_icons_cdragon.py --set 19   只重做 augments.final.json 的圖示
  接著：python data/update_augments_in_index.py
build_from_metatft.py 也會呼叫這裡的 real_icon_urls()，重產新季時不會又抓回霓虹圖。
"""
import json
import os
import re
import urllib.request

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
CDRAGON = "https://raw.communitydragon.org/"
HEADERS = {"User-Agent": "Mozilla/5.0"}


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9+]+", " ", (s or "").lower().replace("’", "'")).strip()


def _get(url: str, timeout=120) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=timeout) as r:
        return r.read()


def real_icon_urls(metatft_augs: list) -> dict:
    """{MetaTFT 增幅的 apiName: 遊戲真圖網址}，找不到真圖的不放。"""
    by_api, by_name = {}, {}
    for branch in ("latest", "pbe"):
        items = json.loads(_get(f"{CDRAGON}{branch}/cdragon/tft/en_us.json"))["items"]
        for it in items:
            path = (it.get("icon") or "").lower()
            if not path or "missing" in path:
                continue
            url = f"{CDRAGON}{branch}/game/{path.replace('.tex', '.png')}"
            by_api.setdefault(it["apiName"], url)
            if "/augments/" in path:
                by_name.setdefault(_norm(it.get("name")), url)
    out = {}
    for a in metatft_augs:
        url = by_api.get(a["apiName"]) or by_name.get(_norm(a["name"]))
        if url:
            out[a["apiName"]] = url
    return out


def main():
    set_no = current_set()
    src = load(os.path.join(BASE, f"metatft_set{set_no}", "augments.json"))
    final_path = os.path.join(BASE, "augments.final.json")
    augs = load(final_path)
    urls = real_icon_urls(src)
    by_name = {a["name"]: urls.get(a["apiName"]) for a in src}
    real = none = 0
    for a in augs:
        rel = f"assets/augments/{a['id']}.png"
        url = by_name.get(a["name_en"])
        dest = os.path.join(ROOT, rel)
        if url:
            with open(dest, "wb") as f:
                f.write(_get(url, 30))
            a["file"] = rel
            real += 1
        else:
            if os.path.exists(dest):
                os.remove(dest)   # 霓虹佔位圖刪掉，免得之後又被誤用
            a["file"] = None
            none += 1
    with open(final_path, "w", encoding="utf-8") as f:
        json.dump(augs, f, ensure_ascii=False, separators=(",", ":"))
    print(f"增幅 {len(augs)}：真圖 {real}、沒有圖（顯示文字色塊）{none}")


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


if __name__ == "__main__":
    import sys
    sys.stdout.reconfigure(encoding="utf-8")
    main()
