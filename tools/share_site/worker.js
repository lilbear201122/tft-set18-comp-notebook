/* 分享站的 Worker（2026-11-30 起；之前是純靜態）。設計見筆記本 短網址與預覽圖.md。
   靜態檔照舊由 assets 直接給（不經過這裡）；只有下面這幾條路徑會進來（wrangler 設定 run_worker_first 只列 "/"，其他是「找不到靜態檔」才進來）：
     GET /                 首頁（長連結 #...）：同一份 index.html，插固定的預覽標籤（預覽機器人看不到 # 後面，只能給通用的）。
     GET /<8 碼>           短網址：從 SHARE_DB 讀分享碼，插這個陣容的預覽標籤，分享碼放 <meta name="share-code">（CSP 不准 inline script）。
     GET /<8 碼>/code      給筆記本「匯入」貼短網址時換回分享碼（公開內容，CORS 全開、只讀）。
     POST /api/short       本機筆記本帶分享金鑰來產短網址：原封不動經服務綁定 NOTEBOOK 轉給雲端版 Worker 的 /short（驗金鑰、白名單、寫入都在那邊）。
   這裡只綁 SHARE_DB（只讀）和 NOTEBOOK（服務綁定），不綁有 email 的筆記本資料庫。
   Worker 自己產的回應不會套 _headers，所以安全標頭在這裡再設一次（SECURITY_HEADERS，test_worker.mjs 會比對兩邊一樣）。 */
import { SHORT_ID_RE, readShort } from "../friend_cloud/short-store.js";

export const SECURITY_HEADERS = {
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};
const SITE_NAME = "TFT 陣容分享";
const SITE_DESC = "聯盟戰棋陣容筆記：站位、裝備、備戰席、海克斯分級。";
const LOCAL_ORIGIN = /^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?$/;   // 本機筆記本（tft-comp-db 的 serve.py，只聽 127.0.0.1）
const MAX_BODY = 20 * 1024;

const esc = s => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...SECURITY_HEADERS, ...extra },
});

function previewTags(origin, { title, desc, url, code, missing }) {
  const meta = (attr, key, value) => `<meta ${attr}="${key}" content="${esc(value)}">`;
  const tags = [
    meta("name", "description", desc),
    meta("property", "og:site_name", SITE_NAME),
    meta("property", "og:type", "website"),
    meta("property", "og:title", title),
    meta("property", "og:description", desc),
    meta("property", "og:url", url),
    meta("property", "og:image", origin + "/og.png"),
    meta("property", "og:image:width", "1200"),
    meta("property", "og:image:height", "630"),
    meta("name", "twitter:card", "summary_large_image"),
    meta("name", "theme-color", "#6b6ff5"),
  ];
  if (code) tags.push(meta("name", "share-code", code));
  if (missing) tags.push(meta("name", "share-missing", "1"));
  return tags.join("\n");
}

async function page(request, env, info, status = 200) {
  const origin = new URL(request.url).origin;
  const asset = await env.ASSETS.fetch(new Request(origin + "/", { headers: { Accept: "text/html" } }));   // 用 "/"：靜態檔會把 /index.html 轉址到 /
  if (!asset.ok) return asset;
  let html = await asset.text();
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(info.title)}</title>`);
  html = html.replace("</head>", previewTags(origin, info) + "\n</head>");
  return new Response(request.method === "HEAD" ? null : html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300", ...SECURITY_HEADERS },
  });
}

function corsFor(request) {
  const origin = request.headers.get("Origin") || "";
  return LOCAL_ORIGIN.test(origin) ? {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  } : null;
}

async function forwardShort(request, env) {
  const cors = corsFor(request);
  if (!cors) return json({ error: "bad origin" }, 403);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405, cors);
  if (!env.NOTEBOOK) return json({ error: "short links not configured" }, 503, cors);
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) return json({ error: "too large" }, 413, cors);
  const r = await env.NOTEBOOK.fetch(new Request("https://notebook.internal/short", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: request.headers.get("Authorization") || "" },
    body: raw,
  }));
  let body;
  try { body = await r.json(); } catch { body = { error: "server error" }; }
  const out = typeof body.id === "string" ? { id: body.id } : { error: String(body.error || "server error") };   // 只轉需要的欄位
  return json(out, r.status, cors);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/short") {
      try { return await forwardShort(request, env); } catch { return json({ error: "server error" }, 500, corsFor(request) || {}); }
    }
    if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method Not Allowed", { status: 405, headers: SECURITY_HEADERS });
    if (url.pathname === "/") {
      return page(request, env, { title: SITE_NAME, desc: SITE_DESC, url: url.origin + "/" });
    }
    const m = /^\/([^/]+)(\/code)?$/.exec(url.pathname);
    if (m && SHORT_ID_RE.test(m[1])) {
      let row = null;
      try { row = await readShort(env.SHARE_DB, m[1]); } catch { row = null; }
      if (m[2]) {
        const open = { "Access-Control-Allow-Origin": "*" };
        return row ? json({ code: row.code }, 200, open) : json({ error: "not found" }, 404, open);
      }
      if (!row) return page(request, env, { title: SITE_NAME, desc: SITE_DESC, url: url.origin + "/", missing: true }, 404);
      return page(request, env, {
        title: row.title || "分享的陣容", desc: row.descr || SITE_DESC, url: url.origin + "/" + m[1], code: row.code,
      });
    }
    return env.ASSETS.fetch(request);
  },
};
