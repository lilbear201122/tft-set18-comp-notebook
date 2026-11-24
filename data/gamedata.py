"""筆記本讀根目錄 ../遊戲資料/ 的共用小工具：讀檔、筆記本自己的 id 怎麼從遊戲資料算出來。

筆記本陣容存的英雄 id 是英文小寫（elise），羈絆、增幅 id 也是英文名轉的；遊戲資料的 key 是 apiName（DA_Elise19）。
id 規則只寫在這裡，build_notes_data.py、build_from_gamedata.py 都用它，兩邊才不會各算各的。
"""
import json
import os
import re

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
GAME = os.path.join(os.path.dirname(ROOT), "遊戲資料")

# 同英文名的兩隻英雄（Set 19 阿卡莉有 K/DA 和 True Damage 兩隻），舊的那隻沿用 akali，新的另取 id
CHAMP_ID_EXCEPTION = {"DA_Akali_TrueDamage19": "akali_true_damage"}
# 增幅同理：英文名只差大小寫（Tons of Stats! ／ TONS of Stats!），舊的（稜彩）沿用 tons_of_stats
AUG_ID_EXCEPTION = {"DA_TonsOfStatsI": "tons_of_stats_i"}


def load(kind: str, set_no) -> list:
    path = os.path.join(GAME, f"set{set_no}", f"{kind}.json")
    if not os.path.exists(path):
        raise SystemExit(f"沒有 {path}：先在 Z:\\tft 跑 python 遊戲資料/update.py --set {set_no} --line pbe")
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def meta(set_no) -> dict:
    with open(os.path.join(GAME, f"set{set_no}", "meta.json"), encoding="utf-8") as f:
        return json.load(f)


def slug(name: str) -> str:
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", name.lower())).strip("_")


def champ_id(u: dict) -> str:
    return CHAMP_ID_EXCEPTION.get(u["apiName"]) or slug(u["name_en"])


def trait_slug(t: dict) -> str:
    return slug(t["name_en"])
