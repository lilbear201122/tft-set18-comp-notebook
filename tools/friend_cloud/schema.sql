-- 每個 email 每種存檔一筆。email 只來自驗證過的登入憑證。
CREATE TABLE IF NOT EXISTS stores (
  email      TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  rev        TEXT    NOT NULL,
  data       TEXT    NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (email, name)
);

-- 歷史快照：每人每份最多 30 筆、至少隔 10 分鐘（由 worker.js 控制）。
CREATE TABLE IF NOT EXISTS snapshots (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  data       TEXT    NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS snapshots_owner ON snapshots (email, name, id);
