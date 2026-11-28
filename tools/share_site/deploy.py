"""建置並部署公開分享頁，部署後把網址寫進 js/share-config.js（筆記本的分享按鈕靠它出現）。

    python tools/share_site/deploy.py              # 發布：介面＋資料都用目前的，成功後標記 share-release
    python tools/share_site/deploy.py --content-only  # 只推遊戲資料：介面用 share-release 那版（改版自動部署用；見 tools/release.py）
    python tools/share_site/deploy.py --build-only # 只建置到 .build/site
    python tools/share_site/deploy.py --build-only --base http://127.0.0.1:8799/  # 本機測試用

只帶白名單檔案，不帶任何存檔。換季後要重跑，賽季號來自 data/season.py。
"""
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
NOTEBOOK = HERE.parent.parent
SITE = HERE / ".build" / "site"
FRIEND_CONFIG = HERE.parent / "friend_cloud" / "wrangler.local.jsonc"
OWN_FILES = ["index.html", "share.css", "share-view.js", "_headers", "privacy.html"]   # privacy.html：Google 登入（OAuth 同意畫面）要的隱私權說明
JS_FILES = ["data-generated.js", "data.js", "collab-data.js", "board-rules.js", "share-codec.js", "section-scroll.js"]   # section-scroll：滾輪分段，跟陣容頁同一支
ASSET_DIRS = ["champions", "items", "traits", "augments", "summons"]   # summons：組法上的樂器、煉獄偶像
LOGO = NOTEBOOK.parent / "tft-comp-db" / "web" / "logo.png"
sys.path.insert(0, str(NOTEBOOK / "tools"))
import release  # noqa: E402

sys.path.insert(0, str(NOTEBOOK / "data"))
from season import DEFAULT_SET  # noqa: E402


def config_js(base):
    return "window.SHARE_CONFIG=" + json.dumps({"base": base, "season": DEFAULT_SET}) + ";\n"


def build(src: Path = NOTEBOOK):
    """src：筆記本來源（只推內容時是 release.py 組好的資料夾，分享頁自己的檔也從那裡拿）。"""
    own = src / "tools" / "share_site"
    if SITE.exists():
        shutil.rmtree(SITE)
    (SITE / "js").mkdir(parents=True)
    (SITE / "assets").mkdir()
    for name in OWN_FILES:
        shutil.copy2(own / name, SITE / name)
    shutil.copy2(src / "style.css", SITE / "style.css")
    for name in JS_FILES:
        shutil.copy2(src / "js" / name, SITE / "js" / name)
    for name in ASSET_DIRS:
        shutil.copytree(src / "assets" / name, SITE / "assets" / name)
    shutil.copy2(LOGO, SITE / "assets" / "logo.png")
    (SITE / "js" / "share-config.js").write_text(config_js(""), encoding="utf-8")
    print(f"建置完成：{SITE}")


def write_notebook_config(base):
    (NOTEBOOK / "js" / "share-config.js").write_text(config_js(base), encoding="utf-8")


def main():
    content_only = "--content-only" in sys.argv
    if content_only:
        build(release.content_only_source("share"))
    else:
        if "--build-only" not in sys.argv:
            release.require_clean_skeleton()
        build()
    if "--base" in sys.argv:
        write_notebook_config(sys.argv[sys.argv.index("--base") + 1])
    if "--build-only" in sys.argv:
        return
    npx = shutil.which("npx") or shutil.which("npx.cmd")
    if not npx:
        raise SystemExit("找不到 npx，要先裝 Node.js")
    env = dict(os.environ)
    if FRIEND_CONFIG.is_file():   # 跟朋友版用同一個 Cloudflare 帳號
        m = re.search(r'"account_id"\s*:\s*"([^"]+)"', FRIEND_CONFIG.read_text(encoding="utf-8"))
        if m:
            env["CLOUDFLARE_ACCOUNT_ID"] = m.group(1)
    run = subprocess.run([npx, "--yes", "wrangler@latest", "deploy"], cwd=HERE, env=env,
                         capture_output=True, text=True, encoding="utf-8", errors="replace")
    if run.returncode:
        raise SystemExit("部署失敗：\n" + run.stderr[-1500:])
    found = re.search(r"https://[\w.-]+\.workers\.dev", run.stdout)
    if not found:
        raise SystemExit("部署完成，但輸出裡找不到網址，js/share-config.js 沒更新")
    write_notebook_config(found.group(0) + "/")
    print("分享站已部署，js/share-config.js 已更新")
    if not content_only:
        release.mark_released("share")


if __name__ == "__main__":
    main()
