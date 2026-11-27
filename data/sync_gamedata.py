"""遊戲資料改版後，把筆記本的遊戲資料全部重產一次，並自動提交產生出來的檔案。

給根目錄 遊戲資料/下游.json 叫的（遊戲資料 update.py 抓到新版本、或 check_patch.py 補跑時），也可以手動跑：
  python tft-comp-notebook/data/sync_gamedata.py --set 19      （在 Z:\\tft 或 tft-comp-notebook 執行都行）

依序：裝備（build_items.py）→ 英雄／羈絆／增幅（build_from_gamedata.py）→ 灌回 js/data.js → 英雄筆記資料（build_notes_data.py）。
自動提交只碰產生出來的檔（GENERATED），訊息固定「遊戲資料自動同步 <release>」；
跑之前這些檔就有沒提交的改動（有人正在手改或做到一半）→ 照樣重產，但不提交，印「要找 Claude：…」讓 check_patch 跳通知。
朋友版（tools/friend_cloud/deploy.py）由遊戲資料的下游接著自動部署（登記在 ../遊戲資料/下游.json），這支不管。
"""
import json
import os
import subprocess
import sys

BASE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(BASE)
GENERATED = ["js/data-generated.js", "js/notes/data.js", "data/champions.final.json", "data/traits.final.json",
             "data/augments.final.json", "data/items.final.json", "data/summons.final.json", "assets/notes/ability", "assets/champions", "assets/traits", "assets/augments", "assets/summons"]
STEPS = [["data/build_items.py"], ["data/build_from_gamedata.py"], ["data/update_all_data_in_index.py"], ["data/build_notes_data.py"]]


def git(*args) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8").stdout


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    set_no = sys.argv[sys.argv.index("--set") + 1] if "--set" in sys.argv else "19"
    dirty_before = git("status", "--porcelain", "--", *GENERATED).strip()
    for step in STEPS:
        r = subprocess.run([sys.executable, *step, "--set", set_no], cwd=ROOT)
        if r.returncode != 0:
            raise SystemExit(f"筆記本同步失敗在 {step[0]}（代碼 {r.returncode}），沒有提交")
    if not git("status", "--porcelain", "--", *GENERATED).strip():
        print("筆記本的遊戲資料沒有變，不用提交")
        return
    if dirty_before:
        print("警告：要找 Claude：筆記本的產生檔本來就有沒提交的改動，這次重產完沒有自動提交（git status 看是哪些）")
        return
    meta = json.load(open(os.path.join(os.path.dirname(ROOT), "遊戲資料", f"set{set_no}", "meta.json"), encoding="utf-8"))
    git("add", "--", *GENERATED)
    git("commit", "-q", "-m", f"遊戲資料自動同步 {meta['snapshot']}")
    print(f"筆記本已自動提交：遊戲資料自動同步 {meta['snapshot']}（朋友版由遊戲資料下游接著自動部署）")


if __name__ == "__main__":
    main()
