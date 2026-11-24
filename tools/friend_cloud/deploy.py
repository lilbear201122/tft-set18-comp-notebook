"""更新朋友版雲端：重新匯出 → 只挑網頁檔 → 插入 cloud-guard.js → 上傳。不碰 D1 裡的存檔。

    python tools/friend_cloud/deploy.py              # 建置並上傳
    python tools/friend_cloud/deploy.py --build-only # 只建置到 .build/site
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
NOTEBOOK = HERE.parent.parent
EXPORT = NOTEBOOK.parent / "筆記本朋友版"
SITE = HERE / ".build" / "site"
CONFIG = HERE / "wrangler.local.jsonc"
FILES = ["index.html", "strategy.html", "notes.html", "style.css", "strategy.css", "notes.css",
         "strategy-seed.json", "data/augments.final.json"]
DIRS = ["js", "assets"]
PAGES = ["index.html", "strategy.html", "notes.html"]
GUARD = '<script src="js/cloud-guard.js"></script>'


def build():
    subprocess.run([sys.executable, str(NOTEBOOK / "tools" / "export_friend.py"), str(EXPORT)], check=True)
    if SITE.exists():
        shutil.rmtree(SITE)
    for f in FILES:
        (SITE / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(EXPORT / f, SITE / f)
    for d in DIRS:
        shutil.copytree(EXPORT / d, SITE / d)
    shutil.copy2(HERE / "cloud-guard.js", SITE / "js" / "cloud-guard.js")
    share_config = NOTEBOOK / "js" / "share-config.js"
    if not share_config.is_file():
        raise SystemExit("缺 js/share-config.js，先跑 python tools/share_site/deploy.py")
    shutil.copy2(share_config, SITE / "js" / "share-config.js")
    for page in PAGES:
        path = SITE / page
        text = path.read_text(encoding="utf-8")
        text, n = re.subn(r"<head>", "<head>\n" + GUARD, text, count=1)
        if n != 1:
            raise SystemExit(f"{page}：找不到 <head>，無法插入 cloud-guard.js")
        first = re.search(r"<script\b", text)
        if not first or not text.startswith(GUARD, first.start()):
            raise SystemExit(f"{page}：cloud-guard.js 不是第一支 script")
        path.write_text(text, encoding="utf-8")
    print(f"建置完成：{SITE}")


def main():
    build()
    if "--build-only" in sys.argv:
        return
    if not CONFIG.is_file():
        raise SystemExit(f"缺 {CONFIG.name}，先照 wrangler.example.jsonc 建一份")
    npx = shutil.which("npx") or shutil.which("npx.cmd")
    if not npx:
        raise SystemExit("找不到 npx，要先裝 Node.js")
    subprocess.run([npx, "--yes", "wrangler@latest", "deploy", "--config", CONFIG.name], cwd=HERE, check=True)


if __name__ == "__main__":
    main()
