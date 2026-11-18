"""把英雄筆記頁還沒翻的英文說明（data/zh_draft_todo.json）用免費 GPT 翻成繁中，併進 data/zh_draft_set<N>.json。

為什麼：新季剛開時沒有官方繁中資料，先用機器暫譯；有正式繁中後整套換掉。
送出的只有公開的遊戲說明文字（技能、羈絆、解鎖條件），透過 ~/tools/shared_gpt.py（免費額度、有安全檢查）。

用法（在 tft-comp-notebook 執行）：
  python data/build_notes_data.py --set 19     # 產生待翻清單
  python data/translate_draft.py --set 19      # 翻譯、併進對照檔
  python data/build_notes_data.py --set 19     # 再跑一次，頁面換成中文
想改某條譯文：直接改 zh_draft_set<N>.json 的值（key 是英文原文，不要動）。
"""
import json
import os
import re
import subprocess
import sys
import tempfile

from season import current_set

BASE = os.path.dirname(os.path.abspath(__file__))
GPT = os.path.expanduser("~/tools/shared_gpt.py")
BATCH = 12   # 一批太多（35）時 GPT 會偷懶只翻一半、或把長句截斷

PROMPT = """把下面 JSON 陣列裡每一段《聯盟戰棋》(TFT) 的英文說明翻成台灣繁體中文，口語、簡潔，像遊戲內說明。
規則：
- 回傳一個 JSON 陣列，長度和順序跟輸入完全一樣，每個元素是對應的譯文字串。只回 JSON，不要其他文字。
- 英雄名、羈絆名、技能名、裝備名、增幅名、歌名等專有名詞保留英文原文。
- 數字、百分比、斜線分隔的星級數值（如 200/300/450）、換行 \\n 原樣保留。
- 數字後面緊接的 AD／AP／HP／Armor／MR 是「這個數值隨該屬性成長」，譯成括號，例如 300/470/4000 AD → 300/470/4000 (攻擊力)。
- 「Place on board:」譯「場上要有：」；Lv7+ 這類等級條件原樣保留。
- 用詞統一：AD=攻擊力、AP=法術強度、AS=攻速、HP/Health=生命、Armor=護甲、MR/Magic Resist=魔抗、
  Armor/MR=雙抗、Dmg Amp/Damage Amp=傷害增幅、Durability=耐久、Omnivamp=全能吸血、Mana=魔力、
  Mana Regen=魔力回復、Crit=爆擊率、Crit Dmg=爆擊傷害、Shield=護盾、Stun=暈眩、Knock up=擊飛、
  True Damage（傷害種類時）=真實傷害、magic damage=魔法傷害、physical damage=物理傷害、Burn=燃燒、Wound=重傷、
  Sunder=碎甲、Shred=碎魔、Chill=冰緩、Combat Start=戰鬥開始、takedown=擊殺或助攻、star level=星級、
  emblem=紋章、trait=羈絆、champion=英雄、bench=備戰區、shop=商店、player combat=玩家對戰、round=回合、Hex=格子。

輸入：
"""


def ask(batch):
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8") as f:
        f.write(PROMPT + json.dumps(batch, ensure_ascii=False, indent=0))
        path = f.name
    try:
        r = subprocess.run([sys.executable, GPT, "--prompt-file", path, "--max-output-tokens", "20000"],
                           capture_output=True, text=True, encoding="utf-8",
                           env={**os.environ, "PYTHONIOENCODING": "utf-8"})   # Windows 預設用 Big5 輸出中文，讀回來會壞
    finally:
        os.remove(path)
    if r.returncode:
        raise SystemExit(f"shared_gpt 失敗：{(r.stderr or r.stdout)[-500:]}")
    print("  " + r.stderr.strip().splitlines()[-1] if r.stderr.strip() else "")
    text = r.stdout.strip()
    text = text[text.find("["):text.rfind("]") + 1]
    out = json.loads(text)
    if not (isinstance(out, list) and len(out) == len(batch) and all(isinstance(x, str) for x in out)):
        raise ValueError(f"回傳數量不對（送 {len(batch)}、回 {len(out) if isinstance(out, list) else '?'}）")
    return out


NUM = re.compile(r"\d+(?:\.\d+)?")
CJK = re.compile(r"[一-鿿]")


def ok(en, zh):
    """譯文檢查：數字都要來自原文（「2」可以譯成「兩」，所以只查譯文多出來的）、
    原文最後一個數字要在（抓截斷）、長句要真的有翻成中文（不是只換了幾個詞）。"""
    src, out = NUM.findall(en), NUM.findall(zh)
    if any(n not in src for n in out) or (src and src[-1] not in out and len(src) > 1):
        return False
    letters = sum(len(w) for w in re.findall(r"(?<![A-Za-z])[a-z][a-z']+", zh))   # 只算小寫開頭的英文字：沒翻的句子；專有名詞大寫不算
    return len(en) < 25 or len(CJK.findall(zh)) >= letters   # 沒翻的小寫英文字母不能比中文字多


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = current_set()
    todo = json.load(open(os.path.join(BASE, "zh_draft_todo.json"), encoding="utf-8"))
    dest = os.path.join(BASE, f"zh_draft_set{set_no}.json")
    zh = json.load(open(dest, encoding="utf-8")) if os.path.exists(dest) else {}
    bad = [k for k, v in zh.items() if not ok(k, v)]   # 之前翻壞的也一起重翻
    for k in bad:
        del zh[k]
    todo = [t for t in todo if t not in zh] + [k for k in bad if k not in todo]
    print(f"檢查舊譯文：{len(bad)} 條不合格，重翻")
    print(f"要翻 {len(todo)} 條，分 {-(-len(todo) // BATCH)} 批")
    for i in range(0, len(todo), BATCH):
        batch = todo[i:i + BATCH]
        for attempt in (1, 2):
            try:
                got = dict(zip(batch, ask(batch)))
                fail = [k for k, v in got.items() if not ok(k, v)]
                zh.update({k: v for k, v in got.items() if k not in fail})
                if fail:
                    print(f"  {len(fail)} 條沒通過檢查，下次再翻：{[k[:40] for k in fail]}")
                break
            except ValueError as e:
                print(f"  第 {i // BATCH + 1} 批第 {attempt} 次：{e}")
        with open(dest, "w", encoding="utf-8") as f:   # 每批都存，中途失敗不會白翻
            json.dump(zh, f, ensure_ascii=False, indent=1)
        print(f"第 {i // BATCH + 1} 批完成（累計 {len(zh)} 條）")
    print(f"→ {dest}；接著跑 build_notes_data.py")


if __name__ == "__main__":
    main()
