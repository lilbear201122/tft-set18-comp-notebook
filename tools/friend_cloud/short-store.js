/* 短網址的資料這一層（2026-11-30，設計見筆記本 短網址與預覽圖.md）。
   分享碼存進獨立的 D1「tft-share」（綁定名 SHARE_DB），換一個 8 碼短碼：分享站網址/<短碼>。
   - 寫入（createShort）只有雲端版 Worker 會叫：登入後的 /api/share，或本機帶分享金鑰、經分享站轉過來的 /short（share-route.js）。
   - 分享站 Worker（tools/share_site/worker.js）只叫 readShort，而且只綁 SHARE_DB，碰不到有 email 的筆記本資料庫。
   - 不存 email：owner 是 email 的雜湊，只拿來算每人每天產了幾個（限流）。
   - 標題、說明是產生的人給的文字，會出現在別人的聊天預覽：這裡限長、拿掉控制字元，分享站輸出時再跳脫 HTML。 */
export const SHORT_ID_RE = /^[A-Za-z0-9]{8}$/;
export const SHORT_LIMITS = { code: 16000, title: 80, desc: 200, perDay: 200 };   // code 跟 share-codec.js 的 SHARE_MAX_CODE 一樣
const CODE_RE = /^\d{1,3}\.\d{1,3}\.[A-Za-z0-9_-]+$/;                              // 跟 share-codec.js shareDecode 的格式一樣
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const DAY_MS = 24 * 60 * 60 * 1000;

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
export const ownerOf = email => sha256("tft-share-owner:" + email);

function newId() {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return [...bytes].map(b => ALPHABET[b % ALPHABET.length]).join("");   // 256 % 62 有一點偏，短碼只要猜不到，不影響
}
export function cleanText(s, max) {
  if (typeof s !== "string") return "";
  return s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

/* 回傳 { id } 或 { error, status } */
export async function createShort(db, body, email) {
  if (!db) return { error: "short links not configured", status: 503 };
  const code = body && typeof body.code === "string" ? body.code.replace(/^#/, "") : "";
  if (!code || code.length > SHORT_LIMITS.code || !CODE_RE.test(code)) return { error: "bad code", status: 400 };
  const title = cleanText(body.title, SHORT_LIMITS.title);
  const desc = cleanText(body.desc, SHORT_LIMITS.desc);
  const codeHash = await sha256(code);
  const same = await db.prepare("SELECT id FROM shares WHERE code_hash = ?").bind(codeHash).first();
  if (same) return { id: same.id };   // 同一份分享碼（誰產的都一樣）給同一個短碼，不會越存越多
  const owner = await ownerOf(email);
  const now = Date.now();
  const used = await db.prepare("SELECT COUNT(*) AS n FROM shares WHERE owner = ? AND created_at > ?").bind(owner, now - DAY_MS).first();
  if (used && used.n >= SHORT_LIMITS.perDay) return { error: "too many", status: 429 };
  for (let i = 0; i < 5; i++) {
    const id = newId();
    const r = await db.prepare(
      "INSERT OR IGNORE INTO shares (id, code, code_hash, title, descr, owner, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, code, codeHash, title, desc, owner, now).run();
    if (r.meta.changes) return { id };
    const raced = await db.prepare("SELECT id FROM shares WHERE code_hash = ?").bind(codeHash).first();
    if (raced) return { id: raced.id };   // 同時有人存了同一份
  }
  return { error: "storage error", status: 500 };
}

export async function readShort(db, id) {
  if (!db || !SHORT_ID_RE.test(id)) return null;
  return await db.prepare("SELECT code, title, descr FROM shares WHERE id = ?").bind(id).first();
}
