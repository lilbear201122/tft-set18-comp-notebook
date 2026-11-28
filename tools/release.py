"""朋友版／分享頁出貨的來源：骨架（介面程式）＝已發布的 git 標記，內容（遊戲資料）＝HEAD 最新的。

為什麼：改版自動部署原本整包匯出筆記本工作目錄，使用者本機試到一半的介面跟著遊戲資料一起推給朋友（2026-11-26）。
現在：
  - 改版自動部署（--content-only）：骨架從標記拿、只把內容換成 HEAD 的，推出去的介面永遠是使用者發布過的那版。
  - 使用者說「更新朋友版」（不帶參數）：骨架用 HEAD，部署成功後把標記移到 HEAD（＝發布）。
標記：朋友版 friend-release、分享頁 share-release，各管各的（發布分享頁不會偷換朋友版的骨架）。只在本機，不推 GitHub。
找不到標記就停下（不能退回用 HEAD，不然又會把試到一半的介面推出去）。
內容從 HEAD 取（git show），不從工作目錄：資料檔由 sync_gamedata.py 自動提交，手改到一半沒提交的不會被帶出去。

格式檢查（只推內容時）：新內容跟標記那版的內容比，有以下情況就停、印「要找 Claude」（舊骨架可能讀不懂，要一起發布骨架）：
  - 資料表少了欄位（舊骨架會讀到 undefined）；多出欄位不擋。
  - 固定選項出現舊版沒有的值：裝備 cat、增幅 rarity、英雄筆記羈絆 type。
  - 英雄的 traits_en 對不到 TRAITS 的 name_en（盤面算羈絆靠這個對）。

分享格式順序（require_share_decodes，雲端版每次部署都查）：雲端版會產生的分享連結格式（js/share-codec.js 的 SHARE_FORMAT_MAX），
已發布的分享頁（share-release）一定要解得開，不然朋友點新連結只看到「格式比較新」。不靠人記部署順序：分享頁沒先發布就擋。
"""
import io
import json
import re
import shutil
import subprocess
import tarfile
from pathlib import Path

NOTEBOOK = Path(__file__).resolve().parent.parent
TAGS = {"friend": "friend-release", "share": "share-release"}
CONTENT_FILES = ["js/data-generated.js", "js/notes/data.js", "js/collab-data.js", "data/augments.final.json"]
CONTENT_DIRS = ["assets"]
SKELETON_PATHS = ["index.html", "strategy.html", "notes.html", "style.css", "strategy.css", "notes.css",
                  "strategy-seed.json", "js", "tools"]
ENUMS = {"ITEMS": "cat", "AUGMENTS": "rarity"}   # 資料表 → 固定選項的欄位

# 用 node 把內容檔載進來、吐出 JSON（內容檔是 JS，不是純 JSON）
NODE_DUMP = r"""
const vm = require('vm'); const ctx = {window: {}};
const src = require('fs').readFileSync(0, 'utf8');
vm.runInNewContext(src.replace(/^\s*(const|let) /gm, 'var '), ctx);
const out = {};
for (const k of ['CHAMPIONS','ITEMS','AUGMENTS','TRAITS','TEAM_CODE_HEX','NOTES_DATA','COLLAB_COMBOS_BY_VERSION','COLLAB_INNATE'])
  if (ctx[k] !== undefined) out[k] = ctx[k];
process.stdout.write(JSON.stringify(out));
"""


def git(*args) -> bytes:
    r = subprocess.run(["git", *args], cwd=NOTEBOOK, capture_output=True)
    if r.returncode:
        raise SystemExit(f"git {' '.join(args)} 失敗：{r.stderr.decode('utf-8', 'replace')[-300:]}")
    return r.stdout


def has_tag(tag: str) -> bool:
    return subprocess.run(["git", "rev-parse", "-q", "--verify", f"refs/tags/{tag}"], cwd=NOTEBOOK,
                          capture_output=True).returncode == 0


def require_tag(target: str) -> str:
    tag = TAGS[target]
    if not has_tag(tag):
        raise SystemExit(f"要找 Claude：找不到 git 標記 {tag}（換了電腦或被刪了？）。不推，免得把沒發布的介面推出去。"
                         f"確認目前程式可以給朋友用之後，跑一次不帶 --content-only 的部署（會重新標記）。")
    return tag


def extract(ref: str, paths: list, out: Path):
    data = git("archive", "--format=tar", ref, "--", *paths)
    with tarfile.open(fileobj=io.BytesIO(data)) as tar:
        tar.extractall(out)


def dump(ref: str, path: str) -> dict:
    try:
        src = git("show", f"{ref}:{path}")
    except SystemExit:
        return {}
    r = subprocess.run(["node", "-e", NODE_DUMP], input=src, capture_output=True)
    if r.returncode:
        raise SystemExit(f"讀不了 {ref}:{path}：{r.stderr.decode('utf-8', 'replace')[-300:]}")
    return json.loads(r.stdout)


def fields(rows) -> set:
    return set().union(*(r.keys() for r in rows if isinstance(r, dict))) if isinstance(rows, list) else set()


def check_format(tag: str):
    problems = []
    for path in ("js/data-generated.js", "js/notes/data.js", "js/collab-data.js"):
        old, new = dump(tag, path), dump("HEAD", path)
        if not old:
            problems.append(f"已發布的骨架裡沒有 {path}（骨架太舊，要先發布一次）")
            continue
        for name in old:
            if name not in new:
                problems.append(f"{path}：少了 {name}")
        tables = [(f"{path} {k}", old[k], new.get(k)) for k in ("CHAMPIONS", "ITEMS", "AUGMENTS", "TRAITS", "SUMMONS") if k in old]
        if "NOTES_DATA" in old:
            tables += [(f"{path} NOTES_DATA.{k}", old["NOTES_DATA"].get(k), new.get("NOTES_DATA", {}).get(k)) for k in ("units", "traits")]
            miss = set(old["NOTES_DATA"]) - set(new.get("NOTES_DATA", {}))
            if miss:
                problems.append(f"{path} NOTES_DATA 少了欄位 {sorted(miss)}")
            o = {t.get("type") for t in old["NOTES_DATA"].get("traits", [])}
            n = {t.get("type") for t in new.get("NOTES_DATA", {}).get("traits", [])}
            if n - o:
                problems.append(f"{path} 羈絆 type 出現新的值 {sorted(n - o)}")
        for label, o, n in tables:
            gone = fields(o) - fields(n or [])
            if gone:
                problems.append(f"{label} 少了欄位 {sorted(gone)}")
        for k, f in ENUMS.items():
            if k in old and k in new:
                extra = {r.get(f) for r in new[k]} - {r.get(f) for r in old[k]}
                if extra:
                    problems.append(f"{path} {k}.{f} 出現新的值 {sorted(map(str, extra))}")
        if "CHAMPIONS" in new and "TRAITS" in new:
            names = {t["name_en"] for t in new["TRAITS"]}
            bad = sorted({t for c in new["CHAMPIONS"] for t in c.get("traits_en", []) if t not in names})
            if bad:
                problems.append(f"{path} 英雄的羈絆對不到 TRAITS：{bad}")
    if problems:
        raise SystemExit("要找 Claude：遊戲資料的格式跟已發布的介面對不上，這次只推內容會出錯，沒有部署：\n  - "
                         + "\n  - ".join(problems) + "\n要一起發布介面（不帶 --content-only 部署）。")


def content_only_source(target: str) -> Path:
    """組一份來源資料夾：骨架＝標記那版，內容＝HEAD。回傳資料夾路徑。"""
    tag = require_tag(target)
    check_format(tag)
    out = NOTEBOOK / ".build" / f"release-src-{target}"
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    extract(tag, SKELETON_PATHS, out)
    for d in CONTENT_DIRS:
        if (out / d).exists():
            shutil.rmtree(out / d)
    extract("HEAD", CONTENT_FILES + CONTENT_DIRS, out)
    print(f"只推內容：骨架用 {tag}（{git('rev-parse', '--short', tag).decode().strip()}），遊戲資料用 HEAD（{git('rev-parse', '--short', 'HEAD').decode().strip()}）")
    return out


def require_clean_skeleton():
    """發布前：介面程式不能有沒提交的改動，不然標記（＝HEAD）跟實際推出去的不一樣。"""
    dirty = git("status", "--porcelain", "--untracked-files=no", "--", *SKELETON_PATHS).decode("utf-8", "replace").strip()
    if dirty:
        raise SystemExit("介面程式有沒提交的改動，先提交再發布（標記要對得到推出去的版本）：\n" + dirty)


def share_format_max(ref: str) -> int:
    """某一版的 share-codec.js 解得開（也會產生）的最新格式；舊版只有 SHARE_FORMAT。"""
    src = git("show", f"{ref}:js/share-codec.js").decode("utf-8")
    m = re.search(r"SHARE_FORMAT_MAX\s*=\s*(\d+)", src) or re.search(r"SHARE_FORMAT\s*=\s*(\d+)", src)
    if not m:
        raise SystemExit(f"要找 Claude：{ref} 的 js/share-codec.js 找不到 SHARE_FORMAT_MAX")
    return int(m.group(1))


def require_share_decodes(friend_ref: str):
    """雲端版骨架（friend_ref）會產的分享格式，已發布的分享頁要解得開，不然停。"""
    need = share_format_max(friend_ref)
    have = share_format_max(require_tag("share"))
    if have < need:
        raise SystemExit(f"分享頁還不認得新的分享格式（分享頁 {have}、雲端版要 {need}）：先跑 python tools/share_site/deploy.py 發布分享頁，再部署雲端版。")


def mark_released(target: str):
    git("tag", "-f", TAGS[target], "HEAD")
    print(f"已發布：{TAGS[target]} → {git('rev-parse', '--short', 'HEAD').decode().strip()}")


# ---- 三處共用一份介面（2026-11-29，介面三處共用.md）：模式設定檔、舊骨架相容 ----
def has_modes(src: Path) -> bool:
    """這份來源（工作目錄或標記那版）是不是已經是「三處共用、靠模式切換」的介面。
    還沒完整發布前，--content-only 用的是舊標記的骨架（沒有 js/mode.js），匯出／部署要照舊的做法組（見各支的 legacy 段）。
    兩邊都完整發布過一次之後，舊做法就可以刪掉。"""
    return (src / "js" / "mode.js").is_file()


def write_mode(site: Path, mode: str):
    """把模式寫進建出來的網站（js/mode-config.js 整份換掉；不用 inline script：雲端版 cloud-guard 要是第一支、分享站 CSP 不准 inline）。"""
    path = site / "js" / "mode-config.js"
    path.write_text('"use strict";\n/* 由部署工具產生（tools/release.py write_mode），不要手改 */\nwindow.NB_MODE="' + mode + '";\n',
                    encoding="utf-8")


# ---- 雲端版和分享頁都要做的檢查與替換（原本只寫在 export_friend.py，分享頁改跑同一份頁面後兩邊共用） ----
# 頂端列「回到所有工具」連的是本機資料庫網站，雲端版和分享頁都沒有：換成不連結的 TFT 頭像（logo 由各自的部署複製進 assets/）
BRAND = re.compile(r'<a class="brand" href="http://127\.0\.0\.1:8765/"[^>]*>.*?</a>', re.S)
BRAND_HTML = '<span class="brand"><img src="assets/logo.png" alt=""><b>TFT</b></span>'
# Riot TFT 政策：不能給別人看增幅／英雄的勝率、平均名次。推出去的程式和遊戲資料出現這類欄位名就停。
FORBIDDEN = re.compile(r"""["']?(win_?rate|avg_?place(ment)?|average_?place(ment)?|top_?4_?rate|placement_avg)["']?\s*:""", re.I)


def patch_brand(text: str, where: str) -> str:
    text, n = BRAND.subn(BRAND_HTML, text)
    if n != 1:
        raise SystemExit(f"{where}：頂端列連結應該剛好 1 處，找到 {n} 處，先更新 tools/release.py 的 BRAND")
    return text


def scan_shipped(site: Path, skip_top=("data",)):
    """推出去之前掃一遍：勝率類欄位（Riot）、還指著本機資料庫網站的連結。skip_top：不掃的第一層資料夾（雲端版 data/ 是朋友自己的存檔）。"""
    files = [p for p in site.rglob("*") if p.is_file() and ".git" not in p.parts
             and p.relative_to(site).parts[0] not in skip_top]
    bad = [str(p.relative_to(site)) for p in files if p.suffix in (".js", ".json")
           and FORBIDDEN.search(p.read_text(encoding="utf-8", errors="ignore"))]
    if bad:
        raise SystemExit("出現勝率／平均名次類的欄位（Riot 規定不能給別人看）：" + "、".join(bad))
    left = [str(p.relative_to(site)) for p in files if p.suffix in (".html", ".js", ".css")
            and "127.0.0.1:8765" in p.read_text(encoding="utf-8", errors="ignore")]
    if left:
        raise SystemExit("還有指向本機資料庫網站的連結：" + "、".join(left))
