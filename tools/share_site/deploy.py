"""建置並部署公開分享頁，部署後把網址寫進 js/share-config.js（筆記本的分享按鈕靠它出現）。

    python tools/share_site/deploy.py              # 發布：介面＋資料都用目前的，成功後標記 share-release
    python tools/share_site/deploy.py --content-only  # 只推遊戲資料：介面用 share-release 那版（改版自動部署用；見 tools/release.py）
    python tools/share_site/deploy.py --build-only # 只建置到 .build/site
    python tools/share_site/deploy.py --build-only --base http://127.0.0.1:8799/  # 本機測試用

只帶白名單檔案，不帶任何存檔。換季後要重跑，賽季號來自 data/season.py。
2026-11-30 起分享站多一小段 Worker（worker.js：短網址、預覽標籤，設計見筆記本 短網址與預覽圖.md）：
部署時確認短網址的 D1「tft-share」存在（沒有就建）、套表結構（schema.sql，都是 IF NOT EXISTS），
資料庫 id 記在 share_db.local.json（不進 git），雲端版部署（friend_cloud/deploy.py）從那裡拿來綁 SHARE_DB。
上傳用的設定是這支產生的 .build/wrangler.deploy.jsonc；Worker 程式從骨架來源拿（--content-only 時是 share-release 那版）。
骨架還沒有 worker.js（短網址上線前的標記）就照舊只傳靜態檔。
"""
import json
import urllib.error
import urllib.parse
import urllib.request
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
# 2026-11-29 起分享頁跟筆記本跑同一份頁面和程式（介面三處共用.md），只差模式：js/mode-config.js 寫 share。
OWN_FILES = ["_headers", "privacy.html", "og.png"]   # 分享站自己的：安全標頭；privacy.html 是 Google 登入（OAuth 同意畫面）要的隱私權說明；og.png 聊天軟體的預覽圖
BUILD = HERE / ".build"
WORKER = BUILD / "worker"
DEPLOY_CONFIG = BUILD / "wrangler.deploy.jsonc"
SHARE_DB_NAME = "tft-share"
SHARE_DB_FILE = HERE / "share_db.local.json"   # {"database_name", "database_id"}，雲端版部署也讀
WORKER_FILES = {"share_site/worker.js": "tools/share_site/worker.js", "friend_cloud/short-store.js": "tools/friend_cloud/short-store.js"}
PAGE_FILES = ["index.html", "style.css"]
JS_SKIP = ["strategy", "__pycache__", "share-config.js", "mode-config.js"]   # 整個 js/ 都帶（index.html 載入的每一支），扣掉這些；設定檔由這支自己寫
ASSET_DIRS = ["champions", "items", "traits", "augments", "summons", "favicon"]   # summons：組法上的樂器、煉獄偶像；favicon：分頁小圖標（巴豆龍）
LOGO = NOTEBOOK.parent / "tft-comp-db" / "web" / "logo.png"
sys.path.insert(0, str(NOTEBOOK / "tools"))
import release  # noqa: E402

sys.path.insert(0, str(NOTEBOOK / "data"))
from season import DEFAULT_SET  # noqa: E402


def config_js(base, notebook=""):
    cfg = {"base": base, "season": DEFAULT_SET}
    if notebook:
        cfg["notebook"] = notebook
    return "window.SHARE_CONFIG=" + json.dumps(cfg) + ";\n"


def notebook_url():
    """分享頁「存到我的雲端筆記本」要開的雲端版網址（2026-11-29，CLAUDE.md「存到自己的筆記本」）。
    Worker 名從 friend_cloud/wrangler.local.jsonc 讀，子網域跟分享站同一個（同一個 Cloudflare 帳號）。
    放上公開頁之前先確認它真的被 Cloudflare Access 擋著（沒登入會轉去 cloudflareaccess.com，而且 ?import= 會跟著帶過去）；
    確認不了就回空字串，按鈕退回「複製連結」，不讓沒上鎖的網址或會掉資料的轉址出現在公開頁。"""
    try:
        name = re.search(r'"name"\s*:\s*"([^"]+)"', FRIEND_CONFIG.read_text(encoding="utf-8")).group(1)
        base = json.loads(re.search(r"=\s*(\{.*\})", (NOTEBOOK / "js" / "share-config.js").read_text(encoding="utf-8")).group(1))["base"]
        sub = re.match(r"https://[\w-]+\.([\w.-]+\.workers\.dev)/", base).group(1)
    except (OSError, AttributeError, KeyError, ValueError):
        print("找不到雲端版或分享站網址：分享頁只放「複製連結」")
        return ""
    url = f"https://{name}.{sub}/"

    class NoFollow(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, *a, **k):
            return None
    try:
        # 要帶瀏覽器標頭：Cloudflare 會把 Python 預設的 User-Agent 當機器人直接回 403（error 1010），
        # 根本走不到 Access 登入頁，檢查就誤判成「沒上鎖」（2026-11-30）。
        req = urllib.request.Request(url + "?import=check", headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
            "Accept": "text/html"})
        urllib.request.build_opener(NoFollow).open(req, timeout=15)
        where = ""   # 沒轉址＝沒上鎖
    except urllib.error.HTTPError as e:
        where = e.headers.get("Location", "") if e.code in (301, 302, 303, 307) else ""
    except OSError:
        where = ""
    host = urllib.parse.urlparse(where).hostname or ""
    if not host.endswith(".cloudflareaccess.com") or "import" not in urllib.parse.unquote(where):
        print(f"雲端版 {url} 沒轉到 Cloudflare 登入頁（或 ?import= 沒帶過去）：分享頁只放「複製連結」")
        return ""
    return url


def build(src: Path = NOTEBOOK):
    """src：筆記本來源（只推內容時是 release.py 組好的資料夾，分享頁自己的檔也從那裡拿）。"""
    own = src / "tools" / "share_site"
    for d in (SITE, WORKER):
        if d.exists():
            shutil.rmtree(d)
    if not release.has_modes(src):
        return build_legacy(src)
    (SITE / "assets").mkdir(parents=True)
    for name in OWN_FILES:
        if (own / name).is_file() or name != "og.png":   # og.png 是 2026-11-30 才加的，舊標記那版沒有
            shutil.copy2(own / name, SITE / name)
    for name in PAGE_FILES:
        shutil.copy2(src / name, SITE / name)
    shutil.copytree(src / "js", SITE / "js", ignore=shutil.ignore_patterns(*JS_SKIP))
    for name in ASSET_DIRS:
        shutil.copytree(src / "assets" / name, SITE / "assets" / name)
    shutil.copy2(LOGO, SITE / "assets" / "logo.png")
    page = SITE / "index.html"
    page.write_text(release.patch_brand(page.read_text(encoding="utf-8"), "index.html"), encoding="utf-8")
    (SITE / "js" / "share-config.js").write_text(config_js("", notebook_url()), encoding="utf-8")
    release.write_mode(SITE, "share")
    release.scan_shipped(SITE, skip_top=())
    copy_worker(src)
    print(f"建置完成：{SITE}")


def copy_worker(src: Path) -> bool:
    """Worker 程式從骨架來源拿到 .build/worker/（保持相對路徑，worker.js 才 import 得到 ../friend_cloud/short-store.js）。"""
    if WORKER.exists():
        shutil.rmtree(WORKER)
    if not (src / "tools" / "share_site" / "worker.js").is_file():
        return False
    for dst, rel in WORKER_FILES.items():
        (WORKER / dst).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src / rel, WORKER / dst)
    shutil.copy2(src / "tools" / "share_site" / "schema.sql", BUILD / "schema.sql")
    return True


def friend_worker_name() -> str:
    try:
        return re.search(r'"name"\s*:\s*"([^"]+)"', FRIEND_CONFIG.read_text(encoding="utf-8")).group(1)
    except (OSError, AttributeError):
        return ""


def ensure_share_db(wrangler, env) -> str:
    """確認短網址的 D1 存在（沒有就建），回傳 database_id，順便記到 share_db.local.json。"""
    run = subprocess.run(wrangler + ["d1", "list", "--json"], cwd=BUILD, env=env,
                         capture_output=True, text=True, encoding="utf-8", errors="replace")
    if run.returncode:
        raise SystemExit("讀不到 D1 清單：\n" + run.stderr[-1500:])
    found = [d for d in json.loads(run.stdout[run.stdout.find("["):]) if d.get("name") == SHARE_DB_NAME]
    if not found:
        made = subprocess.run(wrangler + ["d1", "create", SHARE_DB_NAME], cwd=BUILD, env=env,
                              capture_output=True, text=True, encoding="utf-8", errors="replace")
        if made.returncode:
            raise SystemExit("建立短網址資料庫失敗：\n" + made.stderr[-1500:])
        return ensure_share_db(wrangler, env)
    db_id = found[0]["uuid"]
    SHARE_DB_FILE.write_text(json.dumps({"database_name": SHARE_DB_NAME, "database_id": db_id}, indent=2) + "\n", encoding="utf-8")
    return db_id


def write_deploy_config(db_id: str, notebook_worker: str):
    cfg = {
        "name": "tft-comp-share",
        "compatibility_date": "2026-11-01",
        "main": "worker/share_site/worker.js",
        # 只有首頁先進 Worker（插通用預覽標籤）；其他靜態檔照舊直接給，找不到的（短網址、/api/short）才進 Worker
        "assets": {"directory": "site", "binding": "ASSETS", "run_worker_first": ["/"]},
        "d1_databases": [{"binding": "SHARE_DB", "database_name": SHARE_DB_NAME, "database_id": db_id}],
    }
    if notebook_worker:   # 本機帶分享金鑰產短網址：轉給雲端版 Worker 的 /short（服務綁定不經過 Access）
        cfg["services"] = [{"binding": "NOTEBOOK", "service": notebook_worker}]
    DEPLOY_CONFIG.write_text("// 由 share_site/deploy.py 產生，不要手改\n" + json.dumps(cfg, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def build_legacy(src: Path):
    """舊骨架（share-release 還指在 2026-11-29 前、分享頁自己一份 share-view.js 的那版）：照舊的做法組。
    只會在「還沒完整發布過新介面」時的 --content-only 走到；兩邊都發布過一次後刪掉這段。"""
    own = src / "tools" / "share_site"
    (SITE / "js").mkdir(parents=True)
    (SITE / "assets").mkdir()
    for name in ["index.html", "share.css", "share-view.js", "_headers", "privacy.html"]:
        if (own / name).is_file():
            shutil.copy2(own / name, SITE / name)
    shutil.copy2(src / "style.css", SITE / "style.css")
    for name in ["data-generated.js", "data.js", "collab-data.js", "board-rules.js", "share-codec.js", "section-scroll.js"]:
        if (src / "js" / name).is_file():
            shutil.copy2(src / "js" / name, SITE / "js" / name)
    for name in ASSET_DIRS:
        if (src / "assets" / name).is_dir():
            shutil.copytree(src / "assets" / name, SITE / "assets" / name)
    shutil.copy2(LOGO, SITE / "assets" / "logo.png")
    (SITE / "js" / "share-config.js").write_text(config_js(""), encoding="utf-8")
    release.scan_shipped(SITE, skip_top=())
    print(f"建置完成（舊骨架）：{SITE}")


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
    wrangler = [npx, "--yes", "wrangler@latest"]
    if (WORKER / "share_site" / "worker.js").is_file():
        db_id = ensure_share_db(wrangler, env)
        notebook_worker = friend_worker_name()
        if not notebook_worker:
            print("找不到雲端版 Worker 名稱：本機產短網址先不開（雲端版照樣能產）")
        write_deploy_config(db_id, notebook_worker)
        subprocess.run(wrangler + ["d1", "execute", SHARE_DB_NAME, "--remote", "--yes", "--file", "schema.sql",
                                   "--config", DEPLOY_CONFIG.name], cwd=BUILD, env=env, check=True)
        deploy_cmd = wrangler + ["deploy", "--config", DEPLOY_CONFIG.name]
        cwd = BUILD
    else:   # 骨架還是短網址上線前那版：照舊只傳靜態檔
        deploy_cmd, cwd = wrangler + ["deploy"], HERE
    run = subprocess.run(deploy_cmd, cwd=cwd, env=env,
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
