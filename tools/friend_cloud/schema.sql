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

-- AI 連接器（/mcp，見 mcp-tools.js 和筆記本 CLAUDE.md「AI 連接器」）
-- 個人金鑰：只存 SHA-256，每人同時只有一把有效（重產＝舊的作廢）。
CREATE TABLE IF NOT EXISTS ai_keys (
  hash       TEXT    PRIMARY KEY,
  email      TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  last_used  INTEGER,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS ai_keys_owner ON ai_keys (email);

-- AI 每次寫入前的舊內容（復原用），每人每份留最近 20 筆；也拿來算每分鐘寫幾次。
CREATE TABLE IF NOT EXISTS ai_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  email      TEXT    NOT NULL,
  name       TEXT    NOT NULL,
  tool       TEXT    NOT NULL,
  before_rev TEXT,
  after_rev  TEXT    NOT NULL,
  data       TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_log_owner ON ai_log (email, id);

-- 每天第一次 AI 寫入前的原樣，AI 寫再多次也擠不掉（每人每份留 14 天）。還原要管理者用 wrangler d1 手動做。
CREATE TABLE IF NOT EXISTS daily_snapshots (
  email TEXT NOT NULL,
  name  TEXT NOT NULL,
  day   TEXT NOT NULL,
  data  TEXT NOT NULL,
  PRIMARY KEY (email, name, day)
);

-- 分享金鑰（短網址，見 share-route.js）：本機筆記本沒登入 Access，帶這把金鑰經分享站轉來產短網址。
-- 只存 SHA-256，每人同時只有一把有效（重產＝舊的作廢）；只能產短網址，不能讀寫筆記本。
CREATE TABLE IF NOT EXISTS share_keys (
  hash       TEXT    PRIMARY KEY,
  email      TEXT    NOT NULL,
  created_at INTEGER NOT NULL,
  last_used  INTEGER,
  revoked_at INTEGER
);
CREATE INDEX IF NOT EXISTS share_keys_owner ON share_keys (email);
