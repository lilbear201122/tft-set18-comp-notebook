/* 短網址的網路這一層（2026-11-30，設計見筆記本 短網址與預覽圖.md；資料那層在 short-store.js）。
   - /api/share     要 Access 登入（email 由 worker.js 驗好傳進來）：雲端版按分享時產短碼。
   - /api/sharekey  要 Access 登入：產生／作廢「分享金鑰」（給本機筆記本用，只在產生當下顯示一次，D1 只存雜湊）。
   - /short         pathname 完全相同才進來、不靠 Access 登入，改驗分享金鑰：本機筆記本 → 分享站 /api/short → 服務綁定轉到這裡。
                    從外面直接打這個網址會先被 Access 擋下（沒有設 Bypass），所以實際上只有分享站轉得進來；就算進來也要金鑰。
     每次都再查白名單，被移出名單＝金鑰失效（跟 AI 連接器的金鑰一樣）。 */
import { createShort } from "./short-store.js";

const MAX_BODY = 20 * 1024;
const KEY_RE = /^tftsh_[A-Za-z0-9_-]{43}$/;

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
});
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
function newKey() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return "tftsh_" + btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function readBody(request) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > MAX_BODY) return null;
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) return null;
  try { return JSON.parse(new TextDecoder().decode(raw)); } catch { return null; }
}
async function make(request, env, email) {
  const body = await readBody(request);
  if (!body) return json({ error: "bad body" }, 400);
  const r = await createShort(env.SHARE_DB, body, email);
  return r.id ? json({ id: r.id }) : json({ error: r.error }, r.status);
}

/* /api/share：雲端版自己的頁面打的，只收同網域 */
export async function handleShareApi(request, env, email) {
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "bad origin" }, 403);
  return make(request, env, email);
}

/* /api/sharekey */
export async function handleShareKeyApi(request, env, email) {
  if (request.method === "GET") {
    const row = await env.DB.prepare("SELECT created_at, last_used FROM share_keys WHERE email = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(email).first();
    return json(row ? { active: true, created_at: row.created_at, last_used: row.last_used } : { active: false });
  }
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "bad origin" }, 403);
  const body = await readBody(request);
  const now = Date.now();
  const revoke = env.DB.prepare("UPDATE share_keys SET revoked_at = ? WHERE email = ? AND revoked_at IS NULL").bind(now, email);
  if (body && body.action === "revoke") { await revoke.run(); return json({ active: false }); }
  if (!body || body.action !== "create") return json({ error: "bad body" }, 400);
  const key = newKey();
  await env.DB.batch([revoke, env.DB.prepare("INSERT INTO share_keys (hash, email, created_at) VALUES (?, ?, ?)").bind(await sha256(key), email, now)]);
  return json({ key, created_at: now });   // 只在這裡出現一次
}

/* /short：分享金鑰 */
export async function handleShortWithKey(request, env, allowed) {
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  const m = /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") || "");
  if (!m || !KEY_RE.test(m[1]) || !allowed.size) return json({ error: "bad key" }, 401);
  const hash = await sha256(m[1]);
  const row = await env.DB.prepare("SELECT email FROM share_keys WHERE hash = ? AND revoked_at IS NULL").bind(hash).first();
  if (!row || !allowed.has(row.email)) return json({ error: "bad key" }, 401);
  const now = Date.now();
  await env.DB.prepare("UPDATE share_keys SET last_used = ? WHERE hash = ? AND (last_used IS NULL OR last_used < ?)").bind(now, hash, now - 60_000).run();
  return make(request, env, row.email);
}
