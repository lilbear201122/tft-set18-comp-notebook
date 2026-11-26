/* AI 連接器的網路這一層：/mcp（AI 用個人金鑰進來）和 /api/aikey（朋友登入後產生／作廢金鑰）。
   工具本身在 mcp-tools.js（只動存檔物件）；這裡管金鑰、D1 讀寫、復原紀錄、限流。設計見筆記本 CLAUDE.md「AI 連接器」。
   - 只有 pathname 完全等於 "/mcp" 才會進來（worker.js 判斷）；其他路徑照舊要 Access 登入。
   - email 一律從金鑰查，不收 AI 傳來的；每次都再查白名單，被移出名單＝金鑰失效。不記 Authorization 標頭。
   - MCP：無狀態 Streamable HTTP，只收 POST 的 JSON-RPC，回 JSON（不開 SSE）。 */
import { TOOLS, WRITE_TOOLS, STORE_OF, ToolError, buildIndex, runTool } from "./mcp-tools.js";

const MAX_BODY = 256 * 1024;
const MAX_STORE = 1_500_000;          // 跟 worker.js 的單筆上限一樣
const WRITES_PER_MIN = 30;
const LOG_KEEP = 20, DAILY_KEEP = 14;
const NAMES_TTL_MS = 10 * 60 * 1000;
const KEY_RE = /^tftnb_[A-Za-z0-9_-]{43}$/;
const PROTOCOLS = ["2025-06-18", "2025-03-26", "2024-11-05"];
/* 存檔還不存在時由 AI 第一次建立（目前只有英雄筆記會這樣），復原就回到這個空的樣子 */
const EMPTY = { unitnotes: JSON.stringify({ unit: {}, trait: {}, collab: {} }) };

const json = (obj, status = 200, extra = {}) => new Response(JSON.stringify(obj), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store", ...extra },
});
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const sha256 = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
function newKey() {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return "tftnb_" + btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/* ---------- /api/aikey：要 Access 登入（email 由 worker.js 驗好傳進來） ---------- */
export async function handleKeyApi(request, env, email) {
  if (request.method === "GET") {
    const row = await env.DB.prepare("SELECT created_at, last_used FROM ai_keys WHERE email = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1").bind(email).first();
    return json(row ? { active: true, created_at: row.created_at, last_used: row.last_used } : { active: false });
  }
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "bad origin" }, 403);
  let body; try { body = await request.json(); } catch { return json({ error: "bad body" }, 400); }
  const now = Date.now();
  const revoke = env.DB.prepare("UPDATE ai_keys SET revoked_at = ? WHERE email = ? AND revoked_at IS NULL").bind(now, email);
  if (body && body.action === "revoke") { await revoke.run(); return json({ active: false }); }
  if (!body || body.action !== "create") return json({ error: "bad body" }, 400);
  const key = newKey();
  await env.DB.batch([revoke, env.DB.prepare("INSERT INTO ai_keys (hash, email, created_at) VALUES (?, ?, ?)").bind(await sha256(key), email, now)]);
  return json({ key, created_at: now });   // 只在這裡出現一次，D1 只有雜湊
}

/* ---------- /mcp：用個人金鑰 ---------- */
async function keyEmail(request, env, allowed) {
  const m = /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") || "");
  if (!m || !KEY_RE.test(m[1]) || !allowed.size) return null;
  const hash = await sha256(m[1]);
  const row = await env.DB.prepare("SELECT email FROM ai_keys WHERE hash = ? AND revoked_at IS NULL").bind(hash).first();
  if (!row || !allowed.has(row.email)) return null;
  const now = Date.now();
  await env.DB.prepare("UPDATE ai_keys SET last_used = ? WHERE hash = ? AND (last_used IS NULL OR last_used < ?)").bind(now, hash, now - 60_000).run();
  return row.email;
}

let namesCache = { at: 0, I: null };
async function names(env, request) {
  if (namesCache.I && Date.now() - namesCache.at < NAMES_TTL_MS) return namesCache.I;
  const r = await env.ASSETS.fetch(new Request(new URL("/ai/names.json", request.url)));
  if (!r.ok) throw new ToolError("伺服器少了名字表（ai/names.json），請通知管理者重新部署");
  namesCache = { at: Date.now(), I: buildIndex(await r.json()) };
  return namesCache.I;
}

async function readRow(env, email, name) {
  return env.DB.prepare("SELECT rev, data FROM stores WHERE email = ? AND name = ?").bind(email, name).first();
}

/* AI 寫入：讀最新 → 跑工具 → 條件式寫回（rev 沒變才寫），被搶先就重來一次。
   同一批：今天第一次寫的話留原樣（daily_snapshots）、寫回、記復原紀錄（寫回成功才記）、清掉太舊的紀錄。 */
async function aiWrite(env, email, I, tool, args) {
  const name = STORE_OF[tool];
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM ai_log WHERE email = ? AND created_at > ?").bind(email, Date.now() - 60_000).first();
  if (recent && recent.n >= WRITES_PER_MIN) throw new ToolError(`一分鐘內寫太多次了（上限 ${WRITES_PER_MIN} 次），請等一下再試`);
  for (let attempt = 0; attempt < 2; attempt++) {
    const row = await readRow(env, email, name);
    const res = runTool(I, tool, args, row ? JSON.parse(row.data) : null);
    const data = JSON.stringify(res.data);
    if (new TextEncoder().encode(data).byteLength > MAX_STORE) throw new ToolError("寫進去之後存檔會超過 1.5MB 上限，沒有寫入");
    const now = Date.now(), rev = crypto.randomUUID(), day = new Date(now).toISOString().slice(0, 10);
    const steps = [];
    if (row) {
      steps.push(env.DB.prepare("INSERT OR IGNORE INTO daily_snapshots (email, name, day, data) SELECT email, name, ?, data FROM stores WHERE email = ? AND name = ? AND rev = ?").bind(day, email, name, row.rev));
      steps.push(env.DB.prepare("UPDATE stores SET rev = ?, data = ?, updated_at = ? WHERE email = ? AND name = ? AND rev = ?").bind(rev, data, now, email, name, row.rev));
    } else {
      steps.push(env.DB.prepare("INSERT OR IGNORE INTO stores (email, name, rev, data, updated_at) VALUES (?, ?, ?, ?, ?)").bind(email, name, rev, data, now));
    }
    const at = steps.length - 1;
    steps.push(env.DB.prepare(
      "INSERT INTO ai_log (email, name, tool, before_rev, after_rev, data, created_at) SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM stores WHERE email = ? AND name = ? AND rev = ?)"
    ).bind(email, name, tool, row ? row.rev : crypto.randomUUID(), rev, row ? row.data : EMPTY[name] ?? null, now, email, name, rev));
    steps.push(env.DB.prepare(
      "DELETE FROM ai_log WHERE email = ? AND name = ? AND id NOT IN (SELECT id FROM ai_log WHERE email = ? AND name = ? ORDER BY id DESC LIMIT ?)"
    ).bind(email, name, email, name, LOG_KEEP));
    steps.push(env.DB.prepare(
      "DELETE FROM daily_snapshots WHERE email = ? AND name = ? AND day NOT IN (SELECT day FROM daily_snapshots WHERE email = ? AND name = ? ORDER BY day DESC LIMIT ?)"
    ).bind(email, name, email, name, DAILY_KEEP));
    const out = await env.DB.batch(steps);
    if (out[at].meta.changes) return res.text + "\n（朋友版網頁如果正開著，存檔時會請你重新整理，重新整理就會看到。）";
  }
  throw new ToolError("剛好有別處（可能是網頁）在改同一份存檔，這次沒有寫入，請再試一次");
}

/* 復原上一次 AI 修改：只有那份存檔現在還是 AI 寫完的樣子（rev 沒變）才准，不蓋掉朋友後來在網頁改的。
   還原後 rev 用回寫入前的 rev，所以可以一次一次往回復原。 */
async function aiUndo(env, email) {
  const log = await env.DB.prepare("SELECT id, name, tool, before_rev, after_rev, data, created_at FROM ai_log WHERE email = ? ORDER BY id DESC LIMIT 1").bind(email).first();
  if (!log) throw new ToolError("沒有可以復原的 AI 修改");
  if (log.data == null || log.before_rev == null) throw new ToolError("上一次 AI 修改是第一次建立這份存檔，沒有舊的可以還原；請到網頁上手動改");
  const row = await readRow(env, email, log.name);
  if (!row || row.rev !== log.after_rev) throw new ToolError("上一次 AI 修改之後，這份存檔又在網頁上被改過，為了不蓋掉那些修改，不能自動復原；請到網頁上手動改");
  const out = await env.DB.batch([
    env.DB.prepare("UPDATE stores SET rev = ?, data = ?, updated_at = ? WHERE email = ? AND name = ? AND rev = ?").bind(log.before_rev, log.data, Date.now(), email, log.name, log.after_rev),
    env.DB.prepare("DELETE FROM ai_log WHERE id = ? AND EXISTS (SELECT 1 FROM stores WHERE email = ? AND name = ? AND rev = ?)").bind(log.id, email, log.name, log.before_rev),
  ]);
  if (!out[0].meta.changes) throw new ToolError("剛好有別處在改，沒有復原，請再試一次");
  return `已復原上一次 AI 修改（${log.tool}，${new Date(log.created_at).toISOString().slice(0, 16).replace("T", " ")} UTC）。`;
}

async function callTool(env, email, request, tool, args) {
  if (tool === "undo_last_change") return aiUndo(env, email);
  if (!TOOLS.some(t => t.name === tool)) throw new ToolError(`沒有這個工具：${tool}`);
  const I = await names(env, request);
  if (WRITE_TOOLS.has(tool)) return aiWrite(env, email, I, tool, args);
  const store = STORE_OF[tool];
  const row = store ? await readRow(env, email, store) : null;
  return runTool(I, tool, args, row ? JSON.parse(row.data) : null).text;
}

const INSTRUCTIONS = "這是使用者自己的聯盟戰棋（TFT）陣容筆記本。陣容盤面用「第幾排第幾格」：第 1 排是最上排（前排、靠敵人，跟 Tactics.tools 的圖一樣），1～4 排、1～7 格。名字不確定先用 lookup_names 查；寫入前先跟使用者確認內容。不能刪除東西，筆記只能接在後面；寫錯可以用 undo_last_change 復原。";

export async function handleMcp(request, env, allowed) {
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405, { Allow: "POST" });
  if (env.MCP_LIMIT) {   // 每個 IP 每分鐘最多 60 次（Workers 限流綁定，deploy.py 加進設定）；擋亂猜金鑰和洗流量
    const { success } = await env.MCP_LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") || "?" });
    if (!success) return json({ error: "too many requests" }, 429);
  }
  const email = await keyEmail(request, env, allowed);
  if (!email) return json({ error: "unauthorized" }, 401);
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > MAX_BODY) return json({ error: "too large" }, 413);
  const raw = await request.arrayBuffer();
  if (raw.byteLength > MAX_BODY) return json({ error: "too large" }, 413);
  let msg;
  try { msg = JSON.parse(new TextDecoder().decode(raw)); } catch { return json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "parse error" } }, 400); }
  if (!msg || typeof msg !== "object" || Array.isArray(msg) || msg.jsonrpc !== "2.0" || typeof msg.method !== "string")
    return json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "invalid request" } }, 400);
  if (msg.id === undefined) return new Response(null, { status: 202 });   // 通知（notifications/initialized 等）不用回
  const ok = result => json({ jsonrpc: "2.0", id: msg.id, result });
  switch (msg.method) {
    case "initialize": {
      const want = msg.params && msg.params.protocolVersion;
      return ok({ protocolVersion: PROTOCOLS.includes(want) ? want : PROTOCOLS[0], capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "tft-notebook", version: "1.0.0" }, instructions: INSTRUCTIONS });
    }
    case "ping": return ok({});
    case "tools/list": return ok({ tools: TOOLS });
    case "tools/call": {
      const p = msg.params || {};
      try {
        return ok({ content: [{ type: "text", text: await callTool(env, email, request, p.name, p.arguments) }] });
      } catch (e) {
        if (e instanceof ToolError) return ok({ content: [{ type: "text", text: e.message }], isError: true });
        return ok({ content: [{ type: "text", text: "伺服器出錯，沒有寫入，請再試一次" }], isError: true });
      }
    }
  }
  return json({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "method not found" } });
}
