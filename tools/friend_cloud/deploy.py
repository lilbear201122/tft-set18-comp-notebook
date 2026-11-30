"""更新朋友版雲端：重新匯出 → 只挑網頁檔 → 插入 cloud-guard.js、ai-key.js → 產生 AI 名字表 → 套用 D1 表結構 → 上傳。不碰 D1 裡的存檔。

    python tools/friend_cloud/deploy.py                 # 發布：介面＋資料都用目前的，成功後標記 friend-release（使用者說「更新朋友版」）
    python tools/friend_cloud/deploy.py --content-only  # 只推遊戲資料：介面用 friend-release 那版（改版自動部署用）
    python tools/friend_cloud/deploy.py --build-only    # 只建置到 .build/（可跟 --content-only 一起用）
內容／骨架怎麼分、格式檢查，見 tools/release.py。
Worker 程式（worker.js、mcp-route.js、mcp-tools.js）、cloud-guard.js、ai-key.js、build_names.mjs、schema.sql 都算骨架：
--content-only 時從 friend-release 那版拿，不拿工作目錄（不然本機試到一半的 Worker 會跟著改版被推出去，2026-11-27 架構師指出）。
上傳用的設定是從 wrangler.local.jsonc 產生的 .build/wrangler.deploy.jsonc（只改 main 和 assets 路徑）。
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
NOTEBOOK = HERE.parent.parent
EXPORT = NOTEBOOK.parent / "筆記本朋友版"
BUILD = HERE / ".build"
SITE = BUILD / "site"
WORKER = BUILD / "worker"
CONFIG = HERE / "wrangler.local.jsonc"
DEPLOY_CONFIG = BUILD / "wrangler.deploy.jsonc"
FILES = ["index.html", "strategy.html", "notes.html", "style.css", "strategy.css", "notes.css",
         "strategy-seed.json", "data/augments.final.json"]
DIRS = ["js", "assets"]
PAGES = ["index.html", "strategy.html", "notes.html"]
GUARD = '<script src="js/cloud-guard.js"></script>'
AI_KEY = '<script src="js/ai-key.js"></script>'
WORKER_FILES = ["worker.js", "mcp-route.js", "mcp-tools.js", "share-route.js", "short-store.js", "package.json"]
SHARE_DB_FILE = HERE.parent / "share_site" / "share_db.local.json"   # 短網址的 D1，share_site/deploy.py 建好後寫的


sys.path.insert(0, str(NOTEBOOK / "tools"))
import release  # noqa: E402


def node():
    exe = shutil.which("node") or shutil.which("node.exe")
    if not exe:
        raise SystemExit("找不到 node，要先裝 Node.js")
    return exe


def build(content_only: bool) -> Path:
    """建好 .build/site 和 .build/worker，回傳這次用的骨架資料夾（tools/friend_cloud 那層）。"""
    cmd = [sys.executable, str(NOTEBOOK / "tools" / "export_friend.py"), str(EXPORT)]
    src = NOTEBOOK
    if content_only:
        src = release.content_only_source("friend")
        cmd += ["--src", str(src)]
    elif "--build-only" not in sys.argv:
        release.require_clean_skeleton()
    if "--build-only" not in sys.argv:   # 分享頁要先認得雲端版會產的連結格式（tools/release.py）
        release.require_share_decodes(release.TAGS["friend"] if content_only else "HEAD")
    cloud = src / "tools" / "friend_cloud"
    subprocess.run(cmd, check=True)
    for d in (SITE, WORKER):
        if d.exists():
            shutil.rmtree(d)
    for f in FILES:
        (SITE / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(EXPORT / f, SITE / f)
    for d in DIRS:
        shutil.copytree(EXPORT / d, SITE / d)
    shutil.copy2(cloud / "cloud-guard.js", SITE / "js" / "cloud-guard.js")
    has_ai = (cloud / "ai-key.js").is_file()
    if has_ai:
        shutil.copy2(cloud / "ai-key.js", SITE / "js" / "ai-key.js")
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
        if has_ai:
            text, n = re.subn(r"</body>", AI_KEY + "\n</body>", text, count=1)
            if n != 1:
                raise SystemExit(f"{page}：找不到 </body>，無法插入 ai-key.js")
        path.write_text(text, encoding="utf-8")
    # AI 名字表：從要推出去的這份網頁資料產生（改版只推內容時也會跟著換）
    if (cloud / "build_names.mjs").is_file():
        subprocess.run([node(), str(cloud / "build_names.mjs"), str(SITE), str(SITE / "ai" / "names.json")], check=True)
    WORKER.mkdir(parents=True)
    for f in WORKER_FILES:
        if (cloud / f).is_file():
            shutil.copy2(cloud / f, WORKER / f)
    if (cloud / "schema.sql").is_file():
        shutil.copy2(cloud / "schema.sql", BUILD / "schema.sql")
    print(f"建置完成：{SITE}、{WORKER}（骨架來源：{cloud}）")
    return cloud


def deploy_config() -> str:
    """wrangler.local.jsonc → .build/wrangler.deploy.jsonc（路徑改成相對 .build），回傳資料庫名稱。"""
    text = CONFIG.read_text(encoding="utf-8")
    text, a = re.subn(r'"main"\s*:\s*"[^"]*"', '"main": "worker/worker.js"', text, count=1)
    text, b = re.subn(r'"directory"\s*:\s*"[^"]*"', '"directory": "site"', text, count=1)
    db = re.search(r'"database_name"\s*:\s*"([^"]+)"', text)
    if a != 1 or b != 1 or not db:
        raise SystemExit(f"{CONFIG.name} 格式跟預期不同（找不到 main／assets.directory／database_name），先更新 deploy.py")
    if '"ratelimits"' not in text:   # /mcp 每個 IP 每分鐘 60 次（mcp-route.js 的 MCP_LIMIT）；workers.dev 不能設 WAF 限流，用這個
        limit = ',\n  "ratelimits": [{ "name": "MCP_LIMIT", "namespace_id": "1001", "simple": { "limit": 60, "period": 60 } }]\n}\n'
        text, c = re.subn(r"\}\s*$", lambda m: limit, text.rstrip(), count=1)
        if c != 1:
            raise SystemExit(f"{CONFIG.name} 結尾不是 }}，加不進限流設定")
    if SHARE_DB_FILE.is_file() and '"SHARE_DB"' not in text:   # 短網址（share-route.js）：沒有這個綁定時，雲端版照舊給長連結
        share = json.loads(SHARE_DB_FILE.read_text(encoding="utf-8"))
        bind = '"d1_databases": [\n    { "binding": "SHARE_DB", "database_name": "%s", "database_id": "%s" },' % (share["database_name"], share["database_id"])
        text, d = re.subn(r'"d1_databases"\s*:\s*\[', lambda m: bind, text, count=1)
        if d != 1:
            raise SystemExit(f"{CONFIG.name} 找不到 d1_databases，加不進短網址資料庫")
    elif not SHARE_DB_FILE.is_file():
        print("還沒有短網址資料庫（先跑 python tools/share_site/deploy.py）：雲端版分享照舊給長連結")
    DEPLOY_CONFIG.write_text(text, encoding="utf-8")
    return db.group(1)


def main():
    content_only = "--content-only" in sys.argv
    build(content_only)
    if "--build-only" in sys.argv:
        return
    if not CONFIG.is_file():
        raise SystemExit(f"缺 {CONFIG.name}，先照 wrangler.example.jsonc 建一份")
    npx = shutil.which("npx") or shutil.which("npx.cmd")
    if not npx:
        raise SystemExit("找不到 npx，要先裝 Node.js")
    db = deploy_config()
    wrangler = [npx, "--yes", "wrangler@latest"]
    if (BUILD / "schema.sql").is_file():   # 表結構都是 IF NOT EXISTS，重跑不會動到資料
        subprocess.run(wrangler + ["d1", "execute", db, "--remote", "--yes", "--file", "schema.sql", "--config", DEPLOY_CONFIG.name],
                       cwd=BUILD, check=True)
    subprocess.run(wrangler + ["deploy", "--config", DEPLOY_CONFIG.name], cwd=BUILD, check=True)
    if not content_only:
        release.mark_released("friend")


if __name__ == "__main__":
    main()
