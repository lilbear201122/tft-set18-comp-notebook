"""陣容筆記本的小伺服器：放網頁，並把筆記本存成 data/ 裡的 json 檔。只用 Python 標準函式庫。

    python server.py                 # http://127.0.0.1:8000
    HOST=0.0.0.0 PORT=8000 DATA_DIR=/data python server.py   # 放進 Docker 時

存檔 API（網頁會自己呼叫）：
    GET  /api/store/<名字>  → {"rev": 版本, "data": {...}}；檔案還沒有就回 404
    POST /api/store/<名字>  body = {"rev": 載入時拿到的版本, "data": {...}}
         rev 跟檔案現在的不一樣（別的分頁或裝置改過）就回 409，不會蓋掉。
每次寫入前留一份歷史快照在 DATA_DIR/history/（最多 30 份、至少隔 10 分鐘一份）。
"""
import json
import os
import posixpath
import shutil
import time
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("DATA_DIR", ROOT / "data")).resolve()
STORES = {  # 名字 → 檔名
    "notebook": "notebook-state.json",   # 陣容、分級
    "strategy": "strategy-state.json",   # 策略紀錄
    "unitnotes": "unit-notes.json",      # 英雄筆記
}
PUBLIC_FILES = {"index.html", "strategy.html", "notes.html", "style.css", "strategy.css", "notes.css",
                "strategy-seed.json", "data/augments.final.json"}
PUBLIC_DIRS = ("js/", "assets/")
KEEP, GAP = 30, 600
MAX_BODY = 20 * 1024 * 1024


def rev(path: Path) -> str:
    return str(path.stat().st_mtime_ns)


def write(path: Path, data) -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    if path.is_file():
        hist = DATA / "history"
        hist.mkdir(exist_ok=True)
        snaps = sorted(hist.glob(f"{path.stem}_*.json"))
        if not snaps or time.time() - snaps[-1].stat().st_mtime > GAP:
            shutil.copy2(path, hist / f"{path.stem}_{datetime.now():%Y%m%d_%H%M%S}.json")
            for old in snaps[:-(KEEP - 1)] if len(snaps) >= KEEP else []:
                old.unlink()
    tmp = path.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    tmp.replace(path)


def public_path(raw: str) -> bool:
    """白名單：只有網頁本身可以直接下載。先解碼、正規化再比對，存檔只走 /api/store。"""
    rel = unquote(urlsplit(raw).path)
    if "\\" in rel or "\0" in rel:
        return False
    rel = posixpath.normpath("/" + rel.lstrip("/")).lstrip("/")
    if rel in ("", ".") or rel in PUBLIC_FILES:
        return True
    return rel.startswith(PUBLIC_DIRS) and (ROOT / rel).is_file()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(ROOT), **k)

    def send_json(self, obj, status=200):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def store_path(self):
        parts = self.path.split("?")[0].strip("/").split("/")
        if len(parts) == 3 and parts[:2] == ["api", "store"] and parts[2] in STORES:
            return DATA / STORES[parts[2]]
        return None

    def do_GET(self):
        if self.path.startswith("/api/"):
            path = self.store_path()
            if not path or not path.is_file():
                return self.send_json({"error": "not found"}, 404)
            return self.send_json({"rev": rev(path), "data": json.loads(path.read_text(encoding="utf-8"))})
        if not public_path(self.path):
            return self.send_error(404)
        return super().do_GET()

    def do_HEAD(self):
        if self.path.startswith("/api/") or not public_path(self.path):
            return self.send_error(404)
        return super().do_HEAD()

    def do_POST(self):
        path = self.store_path()
        if not path:
            return self.send_json({"error": "not found"}, 404)
        n = int(self.headers.get("Content-Length") or 0)
        if n > MAX_BODY:
            return self.send_json({"error": "too large"}, 413)
        try:
            body = json.loads(self.rfile.read(n) or b"{}")
            data = body["data"]
        except (ValueError, KeyError):
            return self.send_json({"error": "bad body"}, 400)
        if path.is_file() and body.get("rev") != rev(path):
            return self.send_json({"error": "changed elsewhere"}, 409)
        write(path, data)
        return self.send_json({"rev": rev(path)})

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    host, port = os.environ.get("HOST", "127.0.0.1"), int(os.environ.get("PORT", "8000"))
    print(f"http://{'127.0.0.1' if host == '0.0.0.0' else host}:{port}/  資料在 {DATA}（Ctrl+C 結束）")
    ThreadingHTTPServer((host, port), Handler).serve_forever()
