"""這次資料要抓第幾季。資料腳本都從這裡讀，不在各自的檔案裡寫死。

換季：改 DEFAULT_SET 這一行；或執行時加參數臨時指定，例如
  python data/build_traits.py --set 19
"""
import sys

DEFAULT_SET = "18"


def current_set() -> str:
    """回傳賽季號碼字串（Community Dragon 的 sets 用字串當 key）。"""
    args = sys.argv[1:]
    if "--set" in args:
        i = args.index("--set")
        if i + 1 < len(args):
            return str(int(args[i + 1]))
        raise SystemExit("--set 後面要接賽季號碼，例如 --set 19")
    return DEFAULT_SET


def cdragon_set(cdragon: dict, set_no: str) -> dict:
    """從 Community Dragon 資料取出某一季；沒有就直接停下來，說清楚現在有哪幾季。"""
    sets = cdragon.get("sets", {})
    if set_no not in sets:
        have = sorted(sets, key=lambda s: int(s) if s.isdigit() else 0)
        raise SystemExit(f"Community Dragon 資料裡沒有 Set {set_no}（現有：{have}）。"
                         f"PBE 剛開時要抓 pbe 版，見 data/README.md。")
    return sets[set_no]
