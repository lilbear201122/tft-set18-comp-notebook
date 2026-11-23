// 驗收 worker.js：登入繞過、兩人資料隔離、防覆蓋、跨站寫入、大小限制。不連 Cloudflare。
//   node tools/friend_cloud/test_worker.mjs
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const source = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
const worker = (await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"))).default;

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
const ASSETS = { fetch: async () => new Response("<html>page</html>", { headers: { "Content-Type": "text/html" } }) };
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

console.log(failed ? `${failed} FAILED, ${passed} passed` : `ALL PASS (${passed})`);
process.exit(failed ? 1 : 0);
