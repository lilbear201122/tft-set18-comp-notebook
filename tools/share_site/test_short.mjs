// 驗收短網址（2026-11-30，設計見筆記本 短網址與預覽圖.md）：分享站 worker.js ＋ 雲端版 share-route.js／short-store.js。不連 Cloudflare。
//   node tools/share_site/test_short.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const shareWorker = (await import("./worker.js")).default;
const { SECURITY_HEADERS } = await import("./worker.js");
const cloudWorker = (await import("../friend_cloud/worker.js")).default;

function d1(schemaUrl) {
  const sql = new DatabaseSync(":memory:");
  sql.exec(readFileSync(schemaUrl, "utf8"));
  const stmt = (q, args = []) => ({
    bind: (...a) => stmt(q, a),
    first: async () => sql.prepare(q).get(...args) ?? null,
    run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...args).changes) } }),
  });
  return { sql, prepare: q => stmt(q), batch: async list => { const out = []; for (const s of list) out.push(await s.run()); return out; } };
}
const SHARE_DB = d1(new URL("./schema.sql", import.meta.url));
const DB = d1(new URL("../friend_cloud/schema.sql", import.meta.url));

const DOMAIN = "test.cloudflareaccess.com", AUD = "aud-test", CLOUD = "https://notebook.test", SITE = "https://share.test";
const A = "a@example.test", B = "b@example.test";
const rsa = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
const good = await crypto.subtle.generateKey(rsa, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", good.publicKey)), kid: "k1" };
globalThis.fetch = async u => String(u) === `https://${DOMAIN}/cdn-cgi/access/certs`
  ? new Response(JSON.stringify({ keys: [jwk] })) : new Response("no", { status: 404 });
const b64 = x => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
async function token(email = A) {
  const body = `${b64({ alg: "RS256", kid: "k1" })}.${b64({ iss: `https://${DOMAIN}`, aud: [AUD], email, exp: Math.floor(Date.now() / 1000) + 600 })}`;
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", good.privateKey, new TextEncoder().encode(body));
  return `${body}.${Buffer.from(sig).toString("base64url")}`;
}

const PAGE = '<!DOCTYPE html><html><head>\n<meta charset="utf-8">\n<title>筆記本</title>\n</head><body>x</body></html>';
const ASSETS = { fetch: async req => new URL(req.url).pathname === "/" ? new Response(PAGE, { headers: { "Content-Type": "text/html" } }) : new Response("asset", { status: 200 }) };
const cloudEnv = { DB, SHARE_DB, ASSETS, ACCESS_TEAM_DOMAIN: DOMAIN, ACCESS_AUD: AUD, ALLOWED_EMAILS: `${A}, ${B}` };
let viaBinding = 0;
const siteEnv = { SHARE_DB, ASSETS, NOTEBOOK: { fetch: req => { viaBinding++; return cloudWorker.fetch(req, cloudEnv); } } };

const cloud = (path, { jwt, method = "GET", body, origin = CLOUD, headers = {}, env = cloudEnv } = {}) => {
  const h = new Headers(headers);
  if (jwt) h.set("Cf-Access-Jwt-Assertion", jwt);
  if (method === "POST" && origin) h.set("Origin", origin);
  return cloudWorker.fetch(new Request(CLOUD + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }), env);
};
const site = (path, { method = "GET", body, headers = {}, env = siteEnv } = {}) =>
  shareWorker.fetch(new Request(SITE + path, { method, headers, body: body === undefined ? undefined : (typeof body === "string" ? body : JSON.stringify(body)) }), env);

let failed = 0, passed = 0;
const check = (name, got, want) => { if (got === want) passed++; else { failed++; console.log(`FAIL ${name}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`); } };

const ja = await token(), jb = await token(B);
const CODE = "19.1.abcDEF_-123";

// ---- 雲端版 /api/share（要登入） ----
check("share no login", (await cloud("/api/share", { method: "POST", body: { code: CODE } })).status, 403);
check("share bad origin", (await cloud("/api/share", { jwt: ja, method: "POST", body: { code: CODE }, origin: "https://evil.test" })).status, 403);
check("share bad code", (await cloud("/api/share", { jwt: ja, method: "POST", body: { code: "<script>" } })).status, 400);
check("share too long", (await cloud("/api/share", { jwt: ja, method: "POST", body: { code: "19.1." + "a".repeat(16001) } })).status, 400);
const evilTitle = '"><script>alert(1)</script>\u0000陣容';
let r = await cloud("/api/share", { jwt: ja, method: "POST", body: { code: CODE, title: evilTitle, desc: "評級 S｜奧術大師 4" } });
check("share ok", r.status, 200);
const id = (await r.json()).id;
check("id format", /^[A-Za-z0-9]{8}$/.test(id), true);
r = await cloud("/api/share", { jwt: jb, method: "POST", body: { code: "#" + CODE, title: "別的" } });
check("same code same id", (await r.json()).id, id);
check("no email stored", JSON.stringify(SHARE_DB.sql.prepare("SELECT * FROM shares").all()).includes("example.test"), false);
check("share without SHARE_DB", (await cloud("/api/share", { jwt: ja, method: "POST", body: { code: "19.1.zz" }, env: { ...cloudEnv, SHARE_DB: undefined } })).status, 503);

// ---- 分享站：短網址頁 ----
r = await site("/" + id);
let html = await r.text();
check("short page 200", r.status, 200);
check("share-code meta", html.includes(`<meta name="share-code" content="${CODE}">`), true);
check("title escaped", html.includes("<script>alert"), false);
check("og:title escaped", html.includes('og:title" content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt; 陣容"'), true);
check("og:image absolute", html.includes(`og:image" content="${SITE}/og.png"`), true);
check("og:url short", html.includes(`og:url" content="${SITE}/${id}"`), true);
check("og:description", html.includes("評級 S｜奧術大師 4"), true);
check("CSP on page", r.headers.get("Content-Security-Policy"), SECURITY_HEADERS["Content-Security-Policy"]);
r = await site("/ZZZZZZZZ");
html = await r.text();
check("missing 404", r.status, 404);
check("missing meta", html.includes('name="share-missing"'), true);
check("missing no code", html.includes('name="share-code"'), false);
r = await site("/");
html = await r.text();
check("home generic og", html.includes('og:title" content="TFT 陣容分享"'), true);
check("home no code", html.includes('name="share-code"'), false);
check("asset passthrough", await (await site("/style.css")).text(), "asset");
check("short id only 8", await (await site("/abc")).text(), "asset");
r = await site(`/${id}/code`);
check("code api", (await r.json()).code, CODE);
check("code api cors", r.headers.get("Access-Control-Allow-Origin"), "*");
check("code api missing", (await site("/ZZZZZZZZ/code")).status, 404);
check("no POST elsewhere", (await site("/" + id, { method: "POST", body: "{}" })).status, 405);

// _headers 跟 Worker 的安全標頭要一樣（Worker 自己產的回應不會套 _headers）
const headersFile = readFileSync(new URL("./_headers", import.meta.url), "utf8");
for (const [k, v] of Object.entries(SECURITY_HEADERS)) check(`_headers ${k}`, headersFile.includes(`${k}: ${v}`), true);

// ---- 分享金鑰（本機） ----
check("key api no login", (await cloud("/api/sharekey")).status, 403);
check("key status none", (await (await cloud("/api/sharekey", { jwt: ja })).json()).active, false);
const makeKey = async jwt => (await (await cloud("/api/sharekey", { jwt, method: "POST", body: { action: "create" } })).json()).key;
const keyA = await makeKey(ja);
check("key format", /^tftsh_[A-Za-z0-9_-]{43}$/.test(keyA), true);
check("key not stored plain", JSON.stringify(DB.sql.prepare("SELECT * FROM share_keys").all()).includes(keyA), false);
const LOCAL = "http://127.0.0.1:8765";
const local = (key, body = { code: "19.1.local1", title: "本機" }, origin = LOCAL) =>
  site("/api/short", { method: "POST", body, headers: { Origin: origin, Authorization: "Bearer " + key, "Content-Type": "application/json" } });
r = await site("/api/short", { method: "OPTIONS", headers: { Origin: LOCAL } });
check("preflight", r.status, 204);
check("preflight origin", r.headers.get("Access-Control-Allow-Origin"), LOCAL);
check("preflight other origin", (await site("/api/short", { method: "OPTIONS", headers: { Origin: "https://evil.test" } })).status, 403);
r = await local(keyA);
check("local ok", r.status, 200);
const localId = (await r.json()).id;
check("local cors", r.headers.get("Access-Control-Allow-Origin"), LOCAL);
check("local via binding", viaBinding > 0, true);
check("local short works", (await (await site(`/${localId}/code`)).json()).code, "19.1.local1");
check("local evil origin", (await local(keyA, undefined, "https://evil.test")).status, 403);
check("local bad key", (await local("tftsh_" + "x".repeat(43))).status, 401);
check("local no key", (await site("/api/short", { method: "POST", body: { code: "19.1.a" }, headers: { Origin: LOCAL } })).status, 401);
check("ai key not share key", (await local("tftnb_" + "x".repeat(43))).status, 401);
check("no NOTEBOOK binding", (await site("/api/short", { method: "POST", body: {}, headers: { Origin: LOCAL }, env: { ...siteEnv, NOTEBOOK: undefined } })).status, 503);
// 外面直接打雲端版 /short 也要金鑰（正式環境還會先被 Access 擋）
check("cloud /short no key", (await cloud("/short", { method: "POST", body: { code: "19.1.b" } })).status, 401);
check("off allowlist key dead", (await cloud("/short", { method: "POST", body: { code: "19.1.b" }, headers: { Authorization: "Bearer " + keyA }, env: { ...cloudEnv, ALLOWED_EMAILS: B } })).status, 401);
const keyA2 = await makeKey(ja);
check("old key revoked", (await local(keyA, { code: "19.1.c" })).status, 401);
check("new key works", (await local(keyA2, { code: "19.1.c" })).status, 200);
await cloud("/api/sharekey", { jwt: ja, method: "POST", body: { action: "revoke" } });
check("revoked key dead", (await local(keyA2, { code: "19.1.d" })).status, 401);
check("key status active", (await (await cloud("/api/sharekey", { jwt: ja })).json()).active, false);

// ---- 限流：每人每天 200 個 ----
const owner = SHARE_DB.sql.prepare("SELECT owner FROM shares WHERE id = ?").get(id).owner;
for (let i = 0; i < 200; i++) SHARE_DB.sql.prepare("INSERT INTO shares (id, code, code_hash, owner, created_at) VALUES (?, 'x', ?, ?, ?)").run("f" + String(i).padStart(7, "0"), "h" + i, owner, Date.now());
check("rate limited", (await cloud("/api/share", { jwt: ja, method: "POST", body: { code: "19.1.new" } })).status, 429);
check("other user fine", (await cloud("/api/share", { jwt: jb, method: "POST", body: { code: "19.1.new" } })).status, 200);

console.log(failed ? `${failed} FAILED, ${passed} passed` : `ALL PASS (${passed})`);
process.exit(failed ? 1 : 0);
