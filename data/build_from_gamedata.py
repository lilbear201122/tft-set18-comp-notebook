"""從根目錄 ../遊戲資料/ 產生筆記本陣容頁的英雄、羈絆、增幅（data/champions|traits|augments.final.json），再灌回 js/data.js。

2026-11-25 起取代 build_from_metatft.py（MetaTFT 網頁爬蟲）。裝備另外由 build_items.py 產生。
- id 不變：英雄、羈絆是英文名轉的小寫（elise、k_da），增幅也是英文名轉的再接 _plus（advanced_loan_plus）；
  存檔（陣容、增幅分級）用的就是這些 id，規則在 data/gamedata.py。
- name 換成官方繁中；name_en、traits_en 保留英文（盤面羈絆計算、隊伍代碼、tft-comp-db 的 links.py 都用英文對）。
- apiName 換成遊戲檔的（DA_Elise19），英雄筆記、合作組合、滑鼠資訊卡用它找英雄。
- 圖片沿用 assets/ 已有的（英雄頭像、羈絆圖、增幅圖都是遊戲原圖）；新英雄的頭像從遊戲資料的 face 下載。
  增幅沒有圖的留空（file: null），**不拿 MetaTFT 的霓虹佔位圖補**（使用者明講不要）。

用法（在 tft-comp-notebook 執行）：python data/build_from_gamedata.py --set 19
"""
import json
import os
import re
import sys
import urllib.request

import gamedata
from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
COLOR = {"bronze": "bronze", "silver": "silver", "gold": "gold", "prismatic": "prism", "unique": "unique"}
RARITY = {"prismatic": "prism"}   # 筆記本頁的增幅品階寫 prism（augments.js 的顏色、排序都用這個）
VARIANTS = ("gray", "bronze", "silver", "gold", "prism", "unique")


def role_en(role: str) -> str:
    """DA_Role_MagicTank → Magic Tank（board.js 用 Tank|Fighter 判斷前排）。"""
    return " ".join(re.findall(r"[A-Z][a-z]+", role.replace("DA_Role_", "")))


def aug_id(a: dict) -> str:
    """advanced_loan、advanced_loan_plus：英文名轉小寫，再接 _plus（apiName 結尾的 Plus／+ 個數和英文名結尾 + 個數取大的）。"""
    if a["apiName"] in gamedata.AUG_ID_EXCEPTION:
        return gamedata.AUG_ID_EXCEPTION[a["apiName"]]
    base = gamedata.slug(a["name_en"].rstrip("+"))
    m = re.search(r"((?:Plus|\+)+)$", a.get("apiName_raw") or a["apiName"])   # 遊戲資料為了不撞 key 補的 + 不算
    n_api = len(re.findall(r"Plus|\+", m.group(1))) if m else 0
    n_name = len(a["name_en"]) - len(a["name_en"].rstrip("+"))    # 英文名後面的 +（暴擊符文+ 的 apiName 沒有 Plus）
    return base + "_plus" * max(n_api, n_name)


def download(url: str, rel: str) -> bool:
    dest = os.path.join(ROOT, rel)
    if os.path.exists(dest):
        return True
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            data = r.read()
        with open(dest, "wb") as f:
            f.write(data)
        return True
    except Exception as e:
        print(f"  下載失敗 {rel}：{e}")
        return False


def champions(gu, trait_name):
    out = []
    for u in gu:
        cid = gamedata.champ_id(u)
        rel = f"assets/champions/{cid}.png"
        if not os.path.exists(os.path.join(ROOT, rel)):
            print(f"新英雄頭像：{u['name']} → {rel}")
            download(u["face"], rel)
        tr = [t for t in u["traits"] if t in trait_name]
        row = {"id": cid, "name": u["name"], "name_en": u["name_en"], "cost": u["cost"],
               "traits": [trait_name[t][0] for t in tr], "traits_en": [trait_name[t][1] for t in tr],
               "file": rel, "apiName": u["apiName"], "role": role_en(u.get("role") or "")}
        if u.get("unlock"):
            row["unlock"] = True
        out.append(row)
    out.sort(key=lambda c: (c["cost"], c["name_en"], c["id"]))
    return out


def traits(gt):
    out = []
    for t in gt:
        tid = gamedata.trait_slug(t)
        tiers = []
        for x in t["tiers"]:
            if (x.get("min") or 0) <= 0:
                continue
            color = COLOR.get(x.get("style"), "unique" if t["type"] == "unique" else "bronze")
            if tiers and tiers[-1]["min"] == x["min"]:
                tiers[-1]["color"] = color                 # 同人數好幾階（心之鋼 7）：取最後一階的顏色
            else:
                tiers.append({"min": x["min"], "color": color})
        rel = f"assets/traits/{tid}.png"
        if not os.path.exists(os.path.join(ROOT, rel)) and t.get("icon"):   # 新羈絆：下載圖示、染好六色（不然頁面是破圖）
            print(f"新羈絆圖示：{t['name']} → {rel}")
            if download(t["icon"], rel):
                from tint_trait_icons import make_variants
                make_variants(rel)
        out.append({"id": tid, "name": t["name"], "name_en": t["name_en"], "file": rel,
                     "tiers": tiers, "variants": {v: f"assets/traits/{tid}_{v}.png" for v in VARIANTS}})
    out.sort(key=lambda t: t["name_en"].lower())
    return out


ACADEMY_AUG = "https://assets.tftacademy.com/augments/{api}.webp"
# --refresh-augment-icons：已有的增幅圖也全部重抓 TFT Academy 的（使用者 2026-11-26：統一一個來源，舊的 Community Dragon／MetaTFT 圖跟新圖長得不一樣）。
# Academy 沒有的保留原本的檔，不會刪。
REFRESH_AUG = "--refresh-augment-icons" in sys.argv


def _mask(im):
    from PIL import Image
    return [1 if a > 128 else 0 for a in im.convert("RGBA").resize((32, 32), Image.BILINEAR).getchannel("A").getdata()]


_T_MASK = None


def looks_like_T(im) -> bool:
    """跟 TFT Academy 的缺圖 T（data/augment_placeholder_T.webp）形狀比，重疊 85% 以上就當佔位圖。
    佔位圖有藍灰、金色等不同顏色（2026-11-26：利害關係人管理+ 是金色的），所以比形狀不比顏色。"""
    global _T_MASK
    from PIL import Image
    if _T_MASK is None:
        _T_MASK = _mask(Image.open(os.path.join(BASE, "augment_placeholder_T.webp")))
    m = _mask(im)
    inter = sum(a & b for a, b in zip(m, _T_MASK)); union = sum(a | b for a, b in zip(m, _T_MASK))
    return union > 0 and inter / union > 0.85


def is_placeholder(im) -> bool:
    """遊戲的「缺圖 T」佔位圖（藍灰底大 T）：真的增幅圖四個角是透明或黑底，佔位圖四角是不透明的藍灰色。
    TFT Academy 有些等級版本（金字塔計畫等級 2～8）就是這張，不能拿來用。"""
    im = im.convert("RGBA")
    w, h = im.size
    ins = [int(w * 0.12), int(w * 0.88)]   # 佔位圖是圓角方塊，最角落是透明的，往內一點取樣
    corners = [im.getpixel((x, y)) for x in ins for y in ins]
    return all(a > 200 and max(r, g, b) > 40 and b > r for r, g, b, a in corners)   # 不透明的藍灰色


PLACEHOLDER_MD5 = {"c7146ab6bfbc97083f859d7f6273c7a4"}   # TFT Academy 的缺圖 T（2026-11-26 金字塔計畫等級 2～8 是這張）


def academy_icon(api: str, rel: str) -> bool:
    """新增幅沒圖時，從 TFT Academy 的圖庫拿（用遊戲 apiName 對，是遊戲圖示、不是 MetaTFT 的霓虹佔位圖）。
    為什麼：Set 19 起遊戲換 Unreal，Community Dragon 拆不出新增幅圖；TFT Academy 有（2026-11-26 查過，看過不是霓虹圖）。
    跟舊圖一樣存成 128×128、黑底的 PNG，畫面上才不會一半透明一半黑底。對不到就留空（畫面顯示文字膠囊）。"""
    try:
        req = urllib.request.Request(ACADEMY_AUG.format(api=api), headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        from io import BytesIO
        from PIL import Image
        import hashlib
        if hashlib.md5(data).hexdigest() in PLACEHOLDER_MD5:
            return False
        im = Image.open(BytesIO(data)).convert("RGBA")
        if is_placeholder(im) or looks_like_T(im):
            return False
        im = im.resize((128, 128), Image.LANCZOS)
        bg = Image.new("RGBA", im.size, (0, 0, 0, 255))
        bg.alpha_composite(im)
        bg.convert("RGB").save(os.path.join(ROOT, rel))
        return True
    except Exception:
        return False


def augments(ga):
    out, seen = [], set()
    for a in ga:
        aid = aug_id(a)
        if aid in seen:
            raise SystemExit(f"增幅 id 撞了：{aid}（{a['apiName']}），看 aug_id 的規則")
        seen.add(aid)
        rel = f"assets/augments/{aid}.png"
        dest = os.path.join(ROOT, rel)
        if os.path.exists(dest):
            from PIL import Image
            with Image.open(dest) as cur:
                if is_placeholder(cur):
                    os.remove(dest)   # 之前抓到的缺圖佔位圖，刪掉重找
        if REFRESH_AUG or not os.path.exists(dest):
            # TFT Academy 的檔名多半是遊戲 apiName；有些是英文名拼起來（盲盒 DA_VIPAccess → DA_BlindBox）
            camel = "DA_" + re.sub(r"[^A-Za-z0-9]", "", (a.get("name_en") or "").title().replace("Ii", "II").replace("IIi", "III"))
            for cand in (a["apiName"], camel, camel + "I"):
                if academy_icon(cand, rel):
                    break
        out.append({"id": aid, "apiName": a["apiName"], "name": a["name"], "name_en": a["name_en"], "rarity": RARITY.get(a["rarity"], a["rarity"]),
                    "file": rel if os.path.exists(os.path.join(ROOT, rel)) else None, "desc": a["desc"]})
    # 還沒圖的「+／Plus／II」等級版本，借同一個增幅基本版的圖（遊戲裡同系列共用圖示），例：暴擊符文+ 用 暴擊符文
    by_api = {a["apiName"]: a for a in out}
    for a in out:
        if a["file"]:
            continue
        base = re.sub(r"_?Level\d+$", "", re.sub(r"(\+|Plus|Minus)+$", "", a["apiName"]))   # 金字塔計畫等級 2～8 借等級 1
        for cand in (base, re.sub(r"(III|II|I)$", "", base), re.sub(r"(III|II|I)$", "", base) + "I"):
            b = by_api.get(cand)
            if b and b is not a and b["file"]:
                a["file"] = b["file"]
                break
    out.sort(key=lambda a: (a["name_en"].lower(), a["id"]))
    return out


ACADEMY_UNIT = "https://assets.tftacademy.com/champions/champion_icons/{api}.webp"
METATFT_UNIT = "https://cdn.metatft.com/file/metatft/champions/{api}.png"   # 只給 TFT Academy 沒有的召喚物用（使用者 2026-11-27 同意，限樂器）


def summon_icon(api: str, rel: str) -> bool:
    """召喚物（樂器、煉獄偶像）的圖：先拿 TFT Academy；它沒有（邦哥鼓、排笛、雨笙、鋼鐵鼓）才拿 MetaTFT 英雄圖庫的同一張遊戲貼圖。
    MetaTFT 的增幅圖是霓虹佔位圖不能用，但英雄圖庫是遊戲原圖（2026-11-27 看過）。Academy 的找不到佔位檔不收。存 128×128 PNG。"""
    from io import BytesIO
    from PIL import Image
    import hashlib
    for url in (ACADEMY_UNIT.format(api=api), METATFT_UNIT.format(api=api.lower())):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=30) as r:
                data = r.read()
            if len(data) == 27150 or hashlib.md5(data).hexdigest() in PLACEHOLDER_MD5:   # Academy 找不到時回的佔位檔
                continue
            im = Image.open(BytesIO(data)).convert("RGBA")   # 增幅那套「缺圖 T」判斷是照增幅圖調的，這裡不用（烏克麗麗這種細長圖會誤判）
            os.makedirs(os.path.dirname(os.path.join(ROOT, rel)), exist_ok=True)
            im.resize((128, 128), Image.LANCZOS).save(os.path.join(ROOT, rel))
            return True
        except Exception:
            continue
    return False


def summons(gs, trait_name):
    """羈絆給、玩家自己放的召喚物 → SUMMONS（js/summons.js 用）。trait 存英文名，跟盤面羈絆計數（name_en）對。"""
    out = []
    for s in gs:
        rel = f"assets/summons/{s['apiName'].lower()}.png"
        if not os.path.exists(os.path.join(ROOT, rel)):
            summon_icon(s["apiName"], rel)
        out.append({"id": s["apiName"], "apiName": s["apiName"], "name": s["name"], "name_en": s["name_en"],
                    "trait": trait_name.get(s["trait"], ("", ""))[1], "grants": s["grants"],
                    "file": rel if os.path.exists(os.path.join(ROOT, rel)) else None})
    return out


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = current_set()
    gu, gt, ga = (gamedata.load(k, set_no) for k in ("units", "traits", "augments"))
    trait_name = {t["apiName"]: (t["name"], t["name_en"]) for t in gt}
    old = {k: {x["id"]: x for x in json.load(open(os.path.join(BASE, f"{k}.final.json"), encoding="utf-8"))}
           if os.path.exists(os.path.join(BASE, f"{k}.final.json")) else {}
           for k in ("champions", "traits", "augments", "summons")}
    new = {"champions": champions(gu, trait_name), "traits": traits(gt), "augments": augments(ga),
           "summons": summons(gamedata.load("summons", set_no), trait_name)}
    for k, rows in new.items():
        ids = {r["id"] for r in rows}
        if len(ids) != len(rows):
            raise SystemExit(f"{k} 有重複的 id，停下（看 data/gamedata.py 的 id 規則）")
        gone = sorted(set(old[k]) - ids)
        added = sorted(ids - set(old[k]))
        print(f"{k}：{len(rows)} 筆；新增 {len(added)} {added[:12]}；拿掉 {len(gone)} {gone[:12]}")
        with open(os.path.join(BASE, f"{k}.final.json"), "w", encoding="utf-8") as f:
            json.dump(rows, f, ensure_ascii=False)
    no_icon = [a["name"] for a in new["augments"] if not a["file"]]
    print(f"增幅沒有圖（留空，不用霓虹圖）：{len(no_icon)} 個")
    no_icon = [x["name"] for x in new["summons"] if not x["file"]]
    if no_icon:
        print(f"召喚物沒有圖：{no_icon}")


if __name__ == "__main__":
    main()
