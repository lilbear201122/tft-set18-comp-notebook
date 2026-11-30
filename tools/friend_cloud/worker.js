/* 朋友版筆記本的 Cloudflare Worker：驗證登入、按 email 分開存檔、放靜態網頁。
   需要的設定（缺一個就全部拒絕）：
     ACCESS_TEAM_DOMAIN  例如 myteam.cloudflareaccess.com
     ACCESS_AUD          Access 應用程式的 AUD
     ALLOWED_EMAILS      逗號分隔的白名單（放 secret，不進 git）
   綁定：DB（D1）、ASSETS（靜態檔）。
   例外只有一條：pathname 完全等於 "/mcp" 給 AI 連接器用，改驗個人金鑰（mcp-route.js），Access 對這條路徑設 Bypass。
   另有 "/short"（短網址，share-route.js）也不靠 Access 登入、改驗分享金鑰，但 Access 沒有對它開 Bypass：
   外面打不進來，只有分享站經服務綁定（不經過 Access）轉進來。綁定 SHARE_DB（短網址的 D1「tft-share」）沒設時，短網址相關都回 503。 */
import { handleMcp, handleKeyApi } from "./mcp-route.js";
import { handleShareApi, handleShareKeyApi, handleShortWithKey } from "./share-route.js";

const STORES = new Set(["notebook", "strategy", "unitnotes"]);
const MAX_BYTES = 1_500_000;
const SNAPSHOT_KEEP = 30;
const SNAPSHOT_GAP_MS = 10 * 60 * 1000;
const KEY_TTL_MS = 60 * 60 * 1000;
const KEY_REFRESH_GAP_MS = 60 * 1000;

let keyCache = { domain: "", at: 0, keys: new Map() };

const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" },
});

function b64urlBytes(s) {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "="));
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}
const b64urlJson = s => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

async function loadKeys(domain) {
  const r = await fetch(`https://${domain}/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error("certs unavailable");
  const keys = new Map();
  for (const jwk of (await r.json()).keys || []) {
    if (jwk.kty !== "RSA" || !jwk.kid) continue;
    keys.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]));
  }
  keyCache = { domain, at: Date.now(), keys };
}

async function keyFor(domain, kid) {
  const age = Date.now() - keyCache.at;
  if (keyCache.domain !== domain || age > KEY_TTL_MS) await loadKeys(domain);
  else if (!keyCache.keys.has(kid) && age > KEY_REFRESH_GAP_MS) await loadKeys(domain);
  return keyCache.keys.get(kid);
}

/* 回傳驗過的 email；任何一項不對就回 null。 */
const allowedEmails = env => new Set((env.ALLOWED_EMAILS || "").split(",").map(e => e.trim().toLowerCase()).filter(Boolean));

async function verifiedEmail(request, env) {
  const domain = (env.ACCESS_TEAM_DOMAIN || "").trim();
  const aud = (env.ACCESS_AUD || "").trim();
  const allowed = allowedEmails(env);
  if (!domain || !aud || !allowed.size) return null;
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const header = b64urlJson(parts[0]);
    if (header.alg !== "RS256" || !header.kid) return null;
    const key = await keyFor(domain, header.kid);
    if (!key) return null;
    const signed = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(parts[2]), signed)) return null;
    const p = b64urlJson(parts[1]);
    const now = Date.now() / 1000;
    const auds = Array.isArray(p.aud) ? p.aud : [p.aud];
    if (p.iss !== `https://${domain}` || !auds.includes(aud)) return null;
    if (typeof p.exp !== "number" || p.exp <= now) return null;
    if (typeof p.nbf === "number" && p.nbf > now + 60) return null;
    if (typeof p.email !== "string") return null;
    const email = p.email.trim().toLowerCase();
    return allowed.has(email) ? email : null;
  } catch {
    return null;
  }
}

async function readStore(env, email, name) {
  const row = await env.DB.prepare("SELECT rev, data FROM stores WHERE email = ? AND name = ?").bind(email, name).first();
  if (!row) return json({ error: "not found" }, 404);
  return json({ rev: row.rev, data: JSON.parse(row.data) });
}

async function writeStore(request, env, email, name) {
  const url = new URL(request.url);
  if (request.headers.get("Origin") !== url.origin) return json({ error: "bad origin" }, 403);
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > MAX_BYTES + 1024) return json({ error: "too large" }, 413);
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BYTES + 1024) return json({ error: "too large" }, 413);
  let body;
  try { body = JSON.parse(new TextDecoder().decode(raw)); } catch { return json({ error: "bad body" }, 400); }
  if (!body || typeof body.data !== "object" || body.data === null) return json({ error: "bad body" }, 400);
  const data = JSON.stringify(body.data);
  if (new TextEncoder().encode(data).byteLength > MAX_BYTES) return json({ error: "too large" }, 413);

  const now = Date.now();
  const rev = crypto.randomUUID();
  const current = await env.DB.prepare("SELECT rev FROM stores WHERE email = ? AND name = ?").bind(email, name).first();
  if (!current) {
    if (body.rev != null) return json({ error: "changed elsewhere" }, 409);
    const r = await env.DB.prepare(
      "INSERT OR IGNORE INTO stores (email, name, rev, data, updated_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(email, name, rev, data, now).run();
    return r.meta.changes ? json({ rev }) : json({ error: "changed elsewhere" }, 409);
  }
  if (body.rev !== current.rev) return json({ error: "changed elsewhere" }, 409);

  const last = await env.DB.prepare(
    "SELECT MAX(created_at) AS at FROM snapshots WHERE email = ? AND name = ?"
  ).bind(email, name).first();
  const steps = [];
  const snapshot = !last || last.at == null || now - last.at > SNAPSHOT_GAP_MS;
  if (snapshot) {
    steps.push(env.DB.prepare(
      "INSERT INTO snapshots (email, name, data, created_at) SELECT email, name, data, ? FROM stores WHERE email = ? AND name = ? AND rev = ?"
    ).bind(now, email, name, body.rev));
  }
  const updateAt = steps.length;
  steps.push(env.DB.prepare(
    "UPDATE stores SET rev = ?, data = ?, updated_at = ? WHERE email = ? AND name = ? AND rev = ?"
  ).bind(rev, data, now, email, name, body.rev));
  if (snapshot) {
    steps.push(env.DB.prepare(
      `DELETE FROM snapshots WHERE email = ? AND name = ? AND id NOT IN
       (SELECT id FROM snapshots WHERE email = ? AND name = ? ORDER BY id DESC LIMIT ?)`
    ).bind(email, name, email, name, SNAPSHOT_KEEP));
  }
  const results = await env.DB.batch(steps);
  return results[updateAt].meta.changes ? json({ rev }) : json({ error: "changed elsewhere" }, 409);
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/mcp") {   // 完全相同才算；/mcp/xxx、/mcp/ 照下面走 Access
      try { return await handleMcp(request, env, allowedEmails(env)); }
      catch { return json({ error: "server error" }, 500); }
    }
    if (new URL(request.url).pathname === "/short") {
      try { return await handleShortWithKey(request, env, allowedEmails(env)); }
      catch { return json({ error: "server error" }, 500); }
    }
    const email = await verifiedEmail(request, env);
    if (!email) return new Response("Forbidden", { status: 403, headers: { "Cache-Control": "no-store" } });

    const url = new URL(request.url);
    if (url.pathname === "/api/aikey") {
      try { return await handleKeyApi(request, env, email); } catch { return json({ error: "storage error" }, 500); }
    }
    if (url.pathname === "/api/share" || url.pathname === "/api/sharekey") {
      try { return await (url.pathname === "/api/share" ? handleShareApi : handleShareKeyApi)(request, env, email); }
      catch { return json({ error: "storage error" }, 500); }
    }
    if (url.pathname.startsWith("/api/")) {
      const m = url.pathname.match(/^\/api\/store\/([a-z]+)$/);
      if (!m || !STORES.has(m[1])) return json({ error: "not found" }, 404);
      try {
        if (request.method === "GET") return await readStore(env, email, m[1]);
        if (request.method === "POST") return await writeStore(request, env, email, m[1]);
      } catch {
        return json({ error: "storage error" }, 500);
      }
      return json({ error: "method not allowed" }, 405);
    }
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method Not Allowed", { status: 405 });
    const asset = await env.ASSETS.fetch(request);
    const res = new Response(asset.body, asset);
    res.headers.set("Cache-Control", "private, max-age=0, must-revalidate");
    return res;
  },
};
