// 驗收 worker.js：登入繞過、兩人資料隔離、防覆蓋、跨站寫入、大小限制；AI 連接器（/mcp）的金鑰、隔離、整筆不寫、復原。不連 Cloudflare。
//   node tools/friend_cloud/test_worker.mjs
import { readFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const worker = (await import("./worker.js")).default;
// 名字表：用筆記本目前的遊戲資料產生（跟部署時同一支程式）
const namesFile = join(mkdtempSync(join(tmpdir(), "tftnb-")), "names.json");
execFileSync(process.execPath, [fileURLToPath(new URL("./build_names.mjs", import.meta.url)), fileURLToPath(new URL("../../", import.meta.url)), namesFile]);
const NAMES = readFileSync(namesFile, "utf8");

const DOMAIN = "test.cloudflareaccess.com", AUD = "aud-test", ORIGIN = "https://notebook.test";
const A = "a@example.test", B = "b@example.test", OUTSIDER = "c@example.test";
const rsa = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
const good = await crypto.subtle.generateKey(rsa, true, ["sign", "verify"]);
const evil = await crypto.subtle.generateKey(rsa, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", good.publicKey)), kid: "k1" };
globalThis.fetch = async u => String(u) === `https://${DOMAIN}/cdn-cgi/access/certs`
  ? new Response(JSON.stringify({ keys: [jwk] })) : new Response("no", { status: 404 });

const b64 = x => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
async function token(claims = {}, { key = good.privateKey, header = {} } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: "RS256", kid: "k1", ...header })}.${b64({ iss: `https://${DOMAIN}`, aud: [AUD], email: A, exp: now + 600, ...claims })}`;
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(body));
  return `${body}.${Buffer.from(sig).toString("base64url")}`;
}

const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const stmt = (q, args = []) => ({
  bind: (...a) => stmt(q, a),
  first: async () => sql.prepare(q).get(...args) ?? null,
  run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...args).changes) } }),
});
const DB = {
  prepare: q => stmt(q),
  batch: async list => {
    sql.exec("BEGIN");
    try { const out = []; for (const s of list) out.push(await s.run()); sql.exec("COMMIT"); return out; }
    catch (e) { sql.exec("ROLLBACK"); throw e; }
  },
};
const ASSETS = { fetch: async req => new URL(req.url).pathname === "/ai/names.json"
  ? new Response(NAMES, { headers: { "Content-Type": "application/json" } })
  : new Response("<html>page</html>", { headers: { "Content-Type": "text/html" } }) };
const env = { DB, ASSETS, ACCESS_TEAM_DOMAIN: DOMAIN, ACCESS_AUD: AUD, ALLOWED_EMAILS: `${A}, ${B}` };

function call(path, { jwt, method = "GET", body, origin = ORIGIN, useEnv = env, headers = {} } = {}) {
  const h = new Headers(headers);
  if (jwt) h.set("Cf-Access-Jwt-Assertion", jwt);
  if (method === "POST" && origin) h.set("Origin", origin);
  return worker.fetch(new Request(ORIGIN + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) }), useEnv);
}
let failed = 0, passed = 0;
function check(name, got, want) {
  if (got === want) passed++; else { failed++; console.log(`FAIL ${name}: got ${got}, want ${want}`); }
}

const ja = await token(), jb = await token({ email: B });
const now = Math.floor(Date.now() / 1000);
const denied = {
  "no token": undefined,
  garbage: "a.b.c",
  "wrong key": await token({}, { key: evil.privateKey }),
  "wrong aud": await token({ aud: ["other"] }),
  "wrong iss": await token({ iss: "https://evil.cloudflareaccess.com" }),
  expired: await token({ exp: now - 10 }),
  "not yet valid": await token({ nbf: now + 3600 }),
  "not on allowlist": await token({ email: OUTSIDER }),
  "alg none": `${b64({ alg: "none", kid: "k1" })}.${b64({ iss: `https://${DOMAIN}`, aud: [AUD], email: A, exp: now + 600 })}.`,
};
for (const [name, jwt] of Object.entries(denied)) {
  check(`page denied: ${name}`, (await call("/index.html", { jwt })).status, 403);
  check(`api denied: ${name}`, (await call("/api/store/notebook", { jwt })).status, 403);
}
check("email header is not trusted", (await call("/index.html", { headers: { "Cf-Access-Authenticated-User-Email": A } })).status, 403);
for (const key of ["ACCESS_TEAM_DOMAIN", "ACCESS_AUD", "ALLOWED_EMAILS"]) {
  check(`fail closed without ${key}`, (await call("/index.html", { jwt: ja, useEnv: { ...env, [key]: "" } })).status, 403);
}

check("page ok", (await call("/index.html", { jwt: ja })).status, 200);
check("uppercase email same person", (await call("/index.html", { jwt: await token({ email: A.toUpperCase() }) })).status, 200);
check("A starts empty", (await call("/api/store/notebook", { jwt: ja })).status, 404);
const first = await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: null, data: { owner: "A" } } });
check("A first save", first.status, 200);
const revA = (await first.json()).rev;
check("B cannot see A", (await call("/api/store/notebook", { jwt: jb })).status, 404);
check("B cannot use A's rev", (await call("/api/store/notebook", { jwt: jb, method: "POST", body: { rev: revA, data: { owner: "B" } } })).status, 409);
check("B saves own", (await call("/api/store/notebook", { jwt: jb, method: "POST", body: { rev: null, data: { owner: "B" } } })).status, 200);
check("A still A", (await (await call("/api/store/notebook", { jwt: ja })).json()).data.owner, "A");
check("B is B", (await (await call("/api/store/notebook", { jwt: jb })).json()).data.owner, "B");

check("no origin rejected", (await call("/api/store/notebook", { jwt: ja, method: "POST", origin: null, body: { rev: revA, data: {} } })).status, 403);
check("cross-site rejected", (await call("/api/store/notebook", { jwt: ja, method: "POST", origin: "https://evil.test", body: { rev: revA, data: {} } })).status, 403);
check("stale rev rejected", (await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: "old", data: {} } })).status, 409);
check("null rev cannot overwrite", (await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: null, data: {} } })).status, 409);
check("multibyte too large", (await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: revA, data: { t: "陣".repeat(600000) } } })).status, 413);
check("bad body", (await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: revA, data: 1 } })).status, 400);
check("unknown store", (await call("/api/store/secret", { jwt: ja })).status, 404);
check("db api absent", (await call("/api/versions/19", { jwt: ja })).status, 404);

const second = await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: revA, data: { owner: "A", v: 2 } } });
check("A update", second.status, 200);
check("old rev now stale", (await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: revA, data: {} } })).status, 409);
const snaps = sql.prepare("SELECT email, data FROM snapshots").all();
check("one snapshot", snaps.length, 1);
check("snapshot belongs to A", snaps[0].email, A);
check("snapshot is old content", JSON.parse(snaps[0].data).v, undefined);

// ---------------- AI 連接器 ----------------
let rpcId = 0;
function mcp(body, { key, method = "POST", path = "/mcp", useEnv = env, raw } = {}) {
  const h = new Headers({ "Content-Type": "application/json", Accept: "application/json, text/event-stream" });
  if (key) h.set("Authorization", `Bearer ${key}`);
  return worker.fetch(new Request(ORIGIN + path, { method, headers: h, body: method === "POST" ? (raw ?? JSON.stringify(body)) : undefined }), useEnv);
}
async function tool(key, name, args = {}, useEnv = env) {
  const r = await mcp({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }, { key, useEnv });
  const j = await r.json();
  return { error: !!j.result?.isError, text: j.result?.content?.[0]?.text || JSON.stringify(j) };
}
async function makeKey(jwt) {
  const r = await call("/api/aikey", { jwt, method: "POST", body: { action: "create" } });
  return (await r.json()).key;
}
const storeOf = (email, name) => sql.prepare("SELECT rev, data FROM stores WHERE email = ? AND name = ?").get(email, name);

check("aikey needs login", (await call("/api/aikey", {})).status, 403);
check("aikey cross-site", (await call("/api/aikey", { jwt: ja, method: "POST", origin: "https://evil.test", body: { action: "create" } })).status, 403);
check("aikey none yet", (await (await call("/api/aikey", { jwt: ja })).json()).active, false);
const keyA = await makeKey(ja), keyB = await makeKey(jb);
check("key format", /^tftnb_[A-Za-z0-9_-]{43}$/.test(keyA), true);
check("key stored hashed", sql.prepare("SELECT COUNT(*) AS n FROM ai_keys WHERE hash = ?").get(keyA).n, 0);
check("aikey active", (await (await call("/api/aikey", { jwt: ja })).json()).active, true);

const init = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } };
check("mcp no key", (await mcp(init)).status, 401);
check("mcp bad key", (await mcp(init, { key: "tftnb_" + "x".repeat(43) })).status, 401);
check("mcp jwt is not a key", (await mcp(init, { key: ja })).status, 401);
check("mcp GET not allowed", (await mcp(null, { key: keyA, method: "GET" })).status, 405);
check("mcp/ subpath needs login", (await mcp(init, { key: keyA, path: "/mcp/x" })).status, 403);
check("mcp trailing slash needs login", (await mcp(init, { key: keyA, path: "/mcp/" })).status, 403);
check("api still needs login with key", (await worker.fetch(new Request(ORIGIN + "/api/store/notebook", { headers: { Authorization: `Bearer ${keyA}` } }), env)).status, 403);
const ir = await mcp(init, { key: keyA });
check("mcp initialize", ir.status, 200);
check("mcp protocol", (await ir.json()).result?.protocolVersion, "2025-06-18");
check("mcp notification 202", (await mcp({ jsonrpc: "2.0", method: "notifications/initialized" }, { key: keyA })).status, 202);
const tl = await (await mcp({ jsonrpc: "2.0", id: 2, method: "tools/list" }, { key: keyA })).json();
check("tools listed", tl.result.tools.some(t => t.name === "create_comp"), true);
check("no delete tool", tl.result.tools.some(t => /delete|remove/.test(t.name)), false);
check("mcp too large", (await mcp(null, { key: keyA, raw: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "ping", x: "a".repeat(300000) }) })).status, 413);

check("A notebook not valid yet", (await tool(keyA, "list_comps")).error, true);
const revNow = storeOf(A, "notebook").rev;
const nbA = { activeVersionId: "ver1", versions: [{ id: "ver1", name: "19.1", rulesVersion: "19.1", activeCompId: "c1", compositions: [{ id: "c1", name: "原本的", rating: {}, augmentTiers: {}, activeVariationId: "v1", variations: [{ id: "v1", name: "標準", cells: {}, bench: {}, notes: "舊筆記" }] }] }] };
check("A real notebook", (await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: revNow, data: nbA } })).status, 200);
const before = storeOf(A, "notebook");
const bad = await tool(keyA, "create_comp", { name: "壞的", board: [{ hero: "納瑟斯", row: 1, col: 1 }, { hero: "亂打一通", row: 4, col: 7 }] });
check("unknown name refused", bad.error, true);
check("unknown name wrote nothing", storeOf(A, "notebook").rev, before.rev);
check("ambiguous name refused", (await tool(keyA, "create_comp", { name: "x", board: [{ hero: "阿卡莉", row: 1, col: 1 }] })).error, true);
const made = await tool(keyA, "create_comp", { name: "K/DA 測試", board: [{ hero: "Nasus", row: 1, col: 2 }, { hero: "KDA 阿卡莉", row: 4, col: 1, items: ["死神之刃"] }, { hero: "Mel", row: 4, col: 7 }], collab: ["莉莉亞", "梅爾"], notes: "前期先…" });
check("create_comp ok", made.error, false);
const afterNb = JSON.parse(storeOf(A, "notebook").data);
const newComp = afterNb.versions[0].compositions.find(c => c.name === "K/DA 測試");
check("comp saved", !!newComp, true);
check("cell row1 col2 = 1-0", newComp.variations[0].cells["1-0"]?.champ, "nasus");
check("cell row4 col1 = 0-3 items", newComp.variations[0].cells["0-3"]?.items?.length, 1);
check("collab stored as combo", newComp.variations[0].collab?.length, 5);
check("old comp kept", afterNb.versions[0].compositions[0].variations[0].notes, "舊筆記");
check("ai_log row", sql.prepare("SELECT COUNT(*) AS n FROM ai_log WHERE email = ?").get(A).n, 1);
check("daily snapshot is pre-AI", JSON.parse(sql.prepare("SELECT data FROM daily_snapshots WHERE email = ?").get(A).data).versions[0].compositions.length, 1);
check("B untouched", JSON.parse(storeOf(B, "notebook").data).owner, "B");
check("B key cannot see A comp", (await tool(keyB, "get_comp", { comp_id: newComp.id })).error, true);
check("A get_comp", (await tool(keyA, "get_comp", { comp_id: newComp.id })).text.includes("納瑟斯"), true);

const revBeforeAppend = storeOf(A, "notebook").rev;
await tool(keyA, "update_variation", { comp_id: "c1", variation_id: "v1", append_notes: "AI 補的" });
check("append notes", JSON.parse(storeOf(A, "notebook").data).versions[0].compositions[0].variations[0].notes, "舊筆記\n\nAI 補的");
check("undo ok", (await tool(keyA, "undo_last_change")).error, false);
check("undo restored notes", JSON.parse(storeOf(A, "notebook").data).versions[0].compositions[0].variations[0].notes, "舊筆記");
check("undo puts rev back", storeOf(A, "notebook").rev, revBeforeAppend);
check("undo again removes created comp", (await tool(keyA, "undo_last_change")).error, false);
check("comp gone after chained undo", JSON.parse(storeOf(A, "notebook").data).versions[0].compositions.length, 1);
await tool(keyA, "update_variation", { comp_id: "c1", variation_id: "v1", append_notes: "再補" });
const webRev = storeOf(A, "notebook").rev;
check("web edits after AI", (await call("/api/store/notebook", { jwt: ja, method: "POST", body: { rev: webRev, data: { ...JSON.parse(storeOf(A, "notebook").data), webEdit: 1 } } })).status, 200);
check("undo refused after web edit", (await tool(keyA, "undo_last_change")).error, true);
check("web edit kept", JSON.parse(storeOf(A, "notebook").data).webEdit, 1);

check("hero note creates store", (await tool(keyA, "append_hero_note", { name: "ahri", text: "第一行" })).error, false);
await tool(keyA, "append_hero_note", { name: "阿璃", text: "第二行" });
check("hero note appended", JSON.parse(storeOf(A, "unitnotes").data).unit.DA_19_Ahri.text, "第一行\n\n第二行");
check("undo second line", (await tool(keyA, "undo_last_change")).error, false);
check("undo first create → empty notes", (await tool(keyA, "undo_last_change")).error, false);
check("notes empty after undo", Object.keys(JSON.parse(storeOf(A, "unitnotes").data).unit).length, 0);

const now2 = Date.now();
for (let i = 0; i < 30; i++) sql.prepare("INSERT INTO ai_log (email, name, tool, after_rev, created_at) VALUES (?, 'x', 't', 'r', ?)").run(B, now2);
check("rate limited", (await tool(keyB, "append_hero_note", { name: "阿璃", text: "x" })).text.includes("太多次"), true);

check("off allowlist key dead", (await mcp(init, { key: keyA, useEnv: { ...env, ALLOWED_EMAILS: B } })).status, 401);
check("empty allowlist fail closed", (await mcp(init, { key: keyA, useEnv: { ...env, ALLOWED_EMAILS: "" } })).status, 401);
const keyA2 = await makeKey(ja);
check("old key revoked on new", (await mcp(init, { key: keyA })).status, 401);
check("new key works", (await mcp(init, { key: keyA2 })).status, 200);
await call("/api/aikey", { jwt: ja, method: "POST", body: { action: "revoke" } });
check("revoked key dead", (await mcp(init, { key: keyA2 })).status, 401);

console.log(failed ? `${failed} FAILED, ${passed} passed` : `ALL PASS (${passed})`);
process.exit(failed ? 1 : 0);
