-- 短網址（D1「tft-share」，綁定名 SHARE_DB）。雲端版 Worker 寫、分享站 Worker 讀。設計見筆記本 短網址與預覽圖.md。
-- 不存 email：owner 是 email 的雜湊（friend_cloud/short-store.js ownerOf），只拿來限流。
CREATE TABLE IF NOT EXISTS shares (
  id         TEXT    PRIMARY KEY,          -- 8 碼短碼
  code       TEXT    NOT NULL,             -- 分享碼（就是長連結 # 後面那段）
  code_hash  TEXT    NOT NULL UNIQUE,      -- 同一份分享碼只存一次
  title      TEXT    NOT NULL DEFAULT '',  -- 預覽標題（陣容名）
  descr      TEXT    NOT NULL DEFAULT '',  -- 預覽說明（評級、羈絆）
  owner      TEXT    NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS shares_owner ON shares (owner, created_at);
