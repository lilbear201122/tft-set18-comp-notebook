"""匯出朋友版筆記本：只帶當季的頁面、遊戲資料、圖片，不帶任何存檔，附一支能存檔的小伺服器。

    python tools/export_friend.py               # 輸出到 ../筆記本朋友版（Z:\\tft\\筆記本朋友版）
    python tools/export_friend.py <輸出資料夾>
    python tools/export_friend.py <輸出資料夾> --src <來源資料夾>   # 改版只推內容時：來源是 tools/release.py 組好的（骨架＝已發布那版）

- 會帶：陣容、分級／策略紀錄／機制（strategy.html）、英雄筆記（notes.html）的程式、樣式、圖片，
  以及策略頁要讀的 data/augments.final.json。
- 不帶：存檔（notebook-state／strategy-state／unit-notes）、舊季資料、backups、爬蟲腳本、開發文件。
- 會改：頂端列「回到所有工具」的連結（指向本機資料庫網站）拿掉；「新增版本」不去打資料庫的規則 API。
  改法是字串替換，找不到要改的地方會直接報錯停下（代表原始檔改過，要回來更新這支）。
- 範本（server.py、Dockerfile、README.md）在 tools/friend_template/。
- 重跑會整份覆蓋輸出資料夾，但保留 .git 和 data/ 裡朋友自己的存檔。
"""
import re
import shutil
import sys
from pathlib import Path

NOTEBOOK = Path(__file__).resolve().parent.parent
_args = sys.argv[1:]
SRC = Path(_args[_args.index("--src") + 1]).resolve() if "--src" in _args else NOTEBOOK
_pos = [a for i, a in enumerate(_args) if a != "--src" and (i == 0 or _args[i - 1] != "--src")]
TEMPLATE = NOTEBOOK / "tools" / "friend_template"
OUT = Path(_pos[0]).resolve() if _pos else NOTEBOOK.parent / "筆記本朋友版"

FILES = ["index.html", "strategy.html", "notes.html", "style.css", "strategy.css", "notes.css",
         "strategy-seed.json", "data/augments.final.json"]
DIRS = ["js", "assets"]
MARKER = ".friend-export"                    # 標記檔：證明這個資料夾是這支產生的
KEEP = {".git", "data", MARKER}              # 重跑時不刪
FRIEND_DATA = {"notebook-state.json", "strategy-state.json", "unit-notes.json", "history"}

BRAND = re.compile(r'<a class="brand" href="http://127\.0\.0\.1:8765/"[^>]*>.*?</a>', re.S)
PATCHES = {  # 檔案 → [(原字串, 新字串)]，每個原字串必須剛好出現一次
    "js/versions.js": [(
        "async function newVersion(blank){\n  if(storeOk){",
        "async function newVersion(blank){\n  if(false){   // 朋友版：沒有資料庫的規則 API，新增版本只在筆記本裡做",
    )],
}
LOGO = NOTEBOOK.parent / "tft-comp-db" / "web" / "logo.png"   # 頂端列的巴豆龍頭像（原本從資料庫網站讀）
BRAND_HTML = '<span class="brand"><img src="assets/logo.png" alt=""><b>TFT</b></span>'
# 朋友版沒有資料庫，第二排左右的「戰績」「對應陣容」不會出現，筆記改成整排寬、左右對齊上一排
EXTRA_CSS = """
/* ---- 朋友版（export_friend.py 加的）：第二排只有筆記，拉成整排寬 ---- */
.center-col>.side-panel.notes-card{grid-area:2/1/3/4;}
@media (max-width:900px){ .center-col>.side-panel.notes-card{grid-area:auto;} }
"""
# Riot「Legal Jibber Jabber」政策要求分享出去的作品顯眼地放這段（2026-11-26，使用者指定放頂端列最右邊）。只有朋友版加，自己用的筆記本不放。
RIOT_NOTE = ('<span class="riot-note" style="margin-left:auto;max-width:430px;font-size:10.5px;line-height:1.35;'
             'color:var(--muted,#8d96a6);text-align:right">陣容筆記本 was created under Riot Games\' "Legal Jibber Jabber" '
             'policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.</span>')
# 朋友版不准出現的數據（Riot TFT 政策：不能顯示增幅／英雄的勝率、平均名次）。匯出後掃一遍程式和遊戲資料，出現這類欄位名就停。
FORBIDDEN = re.compile(r"""["']?(win_?rate|avg_?place(ment)?|average_?place(ment)?|top_?4_?rate|placement_avg)["']?\s*:""", re.I)
GITIGNORE ="data/*.json\n!data/augments.final.json\ndata/history/\ndata/*.tmp\n__pycache__/\n"


def replace_once(text, old, new, where):
    n = text.count(old)
    if n != 1:
        raise SystemExit(f"{where}：要替換的字串應該剛好 1 處，找到 {n} 處，原始檔可能改過，先更新 export_friend.py")
    return text.replace(old, new)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    # 下面會清空輸出資料夾：只清空的，或有標記檔（確定是這支產生過）的，路徑打錯才不會刪到別的東西
    if any(OUT.iterdir()) and not (OUT / MARKER).is_file():
        raise SystemExit(f"{OUT} 不是空的，也不是朋友版資料夾（沒有 {MARKER}），不動它")
    (OUT / MARKER).write_text("由 tft-comp-notebook/tools/export_friend.py 產生\n", encoding="utf-8")
    for p in OUT.iterdir():
        if p.name in KEEP:
            continue
        shutil.rmtree(p) if p.is_dir() else p.unlink()
    data = OUT / "data"
    if data.is_dir():
        for p in data.iterdir():
            if p.name not in FRIEND_DATA:
                shutil.rmtree(p) if p.is_dir() else p.unlink()

    for f in FILES:
        (OUT / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(SRC / f, OUT / f)
    for d in DIRS:
        shutil.copytree(SRC / d, OUT / d, ignore=shutil.ignore_patterns("__pycache__", "share-config.js"))
    for p in TEMPLATE.iterdir():
        shutil.copy2(p, OUT / p.name)
    (OUT / ".gitignore").write_text(GITIGNORE, encoding="utf-8")
    shutil.copy2(LOGO, OUT / "assets" / "logo.png")
    with open(OUT / "style.css", "a", encoding="utf-8") as f:
        f.write(EXTRA_CSS)

    for html in ("index.html", "strategy.html", "notes.html"):
        path = OUT / html
        text = path.read_text(encoding="utf-8")
        text, n = BRAND.subn(BRAND_HTML, text)
        if n != 1:
            raise SystemExit(f"{html}：頂端列連結應該剛好 1 處，找到 {n} 處，先更新 export_friend.py")
        text, n = re.subn(r"</header>", RIOT_NOTE + "</header>", text, count=1)
        if n != 1:
            raise SystemExit(f"{html}：找不到頂端列的 </header>，免責聲明放不進去")
        path.write_text(text, encoding="utf-8")
    for rel, pairs in PATCHES.items():
        path = OUT / rel
        text = path.read_text(encoding="utf-8")
        for old, new in pairs:
            text = replace_once(text, old, new, rel)
        path.write_text(text, encoding="utf-8")

    shipped = [p for p in OUT.rglob("*") if p.is_file() and p.suffix in (".js", ".json")
               and ".git" not in p.parts and p.relative_to(OUT).parts[0] != "data"]   # data/ 是朋友自己的存檔，不掃
    shipped.append(OUT / "data" / "augments.final.json")
    bad = [str(p.relative_to(OUT)) for p in shipped
           if p.is_file() and FORBIDDEN.search(p.read_text(encoding="utf-8", errors="ignore"))]
    if bad:
        raise SystemExit("朋友版裡出現勝率／平均名次類的欄位（Riot 規定不能給別人看）：" + "、".join(bad))
    left = [str(p.relative_to(OUT)) for p in OUT.rglob("*")
            if p.is_file() and p.suffix in (".html", ".js", ".css")
            and ".git" not in p.parts and "127.0.0.1:8765" in p.read_text(encoding="utf-8", errors="ignore")]
    if left:
        raise SystemExit("還有指向本機資料庫網站的連結：" + "、".join(left))
    size = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file() and ".git" not in p.parts)
    print(f"匯出完成：{OUT}（{size / 1e6:.1f} MB）")


if __name__ == "__main__":
    main()
