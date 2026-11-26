/* AI 連接器（MCP）的工具：讓朋友自己的 AI 讀寫他的筆記本。只處理「存檔物件＋名字表」，不碰 D1、不管登入（那些在 worker.js）。
   設計和安全規則見 ../../CLAUDE.md「AI 連接器」。重點：
   - 名字（英雄、羈絆、裝備）全部在這裡驗：一個對不到或對到兩個以上，整筆不寫，回傳候選讓 AI 重問。
   - 沒有刪除工具；筆記只能接在後面；整份存檔照筆記本網頁的格式（陣容 js/state.js、英雄筆記 js/notes/render.js）。
   - 名字表（names.json）由 build_names.mjs 在部署時從朋友版網頁同一份資料產生；比對規則只在這個檔（buildIndex／lookup）。
   盤面：第 1 排＝最上排（前排、靠敵人，跟 Tactics.tools 的圖一樣），1～4 排 × 1～7 格 → 存檔 cells["<格-1>-<排-1>"]。 */

export const ROWS = 4, COLS = 7, MAX_ITEMS = 3;
const MAX_TEXT = 8000, MAX_NAME = 80;
const ITEM_CATS = new Set(["component", "completed", "radiant", "artifact", "emblem", "support"]);

export class ToolError extends Error {}

/* 比對時忽略大小寫、空白、符號（K/DA＝KDA、Dr. Mundo＝DrMundo） */
export const norm = s => String(s ?? "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/* names.json → 查表。tier 0＝官方名稱（中英），1＝俗稱；同名時官方優先。 */
export function buildIndex(names) {
  const idx = new Map();
  const add = (q, ent, tier) => {
    const k = norm(q); if (!k) return;
    const l = idx.get(k) || []; if (!l.some(e => e.ent === ent)) l.push({ ent, tier }); idx.set(k, l);
  };
  const champs = names.champions.map(c => ({ kind: "hero", id: c.id, api: c.apiName, name: c.name, name_en: c.name_en, cost: c.cost, traits: c.traits || [] }));
  const traits = names.traits.map(t => ({ kind: "trait", api: t.id, name: t.name, name_en: t.name_en }));
  const items = names.items.filter(i => ITEM_CATS.has(i.cat)).map(i => ({ kind: "item", id: i.id, api: i.apiName, name: i.name, name_en: i.name_en, cat: i.cat }));
  for (const e of [...champs, ...traits, ...items]) {
    add(e.name, e, 0); add(e.name_en, e, 0);
    for (const a of names.aliases[e.api] || []) add(a, e, 1);
  }
  const champByApi = new Map(champs.map(c => [c.api, c])), champById = new Map(champs.map(c => [c.id, c]));
  const itemById = new Map(items.map(i => [i.id, i]));
  return { idx, champs, traits, items, champByApi, champById, itemById, collab: names.collab };
}

/* 找名字：可以加「英雄：」「羈絆：」「裝備：」指定種類；「阿璃（Ahri）」整串、括號外、括號裡都試 */
export function lookup(I, raw, kinds) {
  let q = String(raw ?? "").trim().slice(0, MAX_NAME), want = kinds;
  const pre = /^(英雄|羈絆|裝備)\s*[:：]\s*/.exec(q);
  if (pre) { want = [{ 英雄: "hero", 羈絆: "trait", 裝備: "item" }[pre[1]]]; q = q.slice(pre[0].length); }
  const tries = [q], par = /^(.*?)[（(](.+?)[）)]\s*$/.exec(q);
  if (par) tries.push(par[1], par[2]);
  for (const t of tries) {
    let l = (I.idx.get(norm(t)) || []).filter(h => !want || want.includes(h.ent.kind));
    if (!l.length) continue;
    const best = Math.min(...l.map(h => h.tier));
    return l.filter(h => h.tier === best).map(h => h.ent);
  }
  return [];
}
const label = e => e.kind === "hero" ? `${e.name}（${e.name_en}，${e.cost} 費，${e.traits.join("、")}）` : `${e.name}（${e.name_en}）`;
/* 找不到時給接近的候選（包含關係），讓 AI 能改正 */
function suggest(I, raw, kinds) {
  const n = norm(raw); if (!n) return [];
  const out = new Set();
  for (const [k, l] of I.idx) if (k.includes(n) || n.includes(k)) l.forEach(h => (!kinds || kinds.includes(h.ent.kind)) && out.add(h.ent));
  return [...out].slice(0, 8);
}
function one(I, raw, kinds, what) {
  const l = lookup(I, raw, kinds);
  if (l.length === 1) return l[0];
  if (l.length > 1) throw new ToolError(`「${raw}」對到不只一個${what}，請改用更明確的名字：${l.map(label).join("；")}`);
  const s = suggest(I, raw, kinds);
  throw new ToolError(`認不得${what}「${raw}」，沒有寫入任何東西。${s.length ? "是不是：" + s.map(label).join("；") : "可以先用 lookup_names 查正確名字。"}`);
}

/* ---------- 存檔小工具 ---------- */
const clone = o => JSON.parse(JSON.stringify(o));
const newId = p => p + Math.random().toString(36).slice(2, 9);
function text(v, max = MAX_TEXT) {
  if (v == null) return "";
  if (typeof v !== "string") throw new ToolError("文字欄位要是字串");
  const t = v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/\r\n?/g, "\n");
  if (t.length > max) throw new ToolError(`文字太長（${t.length} 字，上限 ${max}），請分段寫`);
  return t;
}
const appendText = (old, add) => (old && old.trim() ? old.replace(/\s+$/, "") + "\n\n" : "") + add.trim();
function versionOf(nb, versionId) {
  if (!nb || !Array.isArray(nb.versions) || !nb.versions.length) throw new ToolError("這個筆記本還沒建立，請先在瀏覽器打開一次朋友版的陣容頁");
  const v = versionId ? nb.versions.find(x => x.id === versionId) : nb.versions.find(x => x.id === nb.activeVersionId) || nb.versions[nb.versions.length - 1];
  if (!v) throw new ToolError(`找不到版本 ${versionId}，可用 list_comps 看有哪些版本`);
  v.compositions = v.compositions || [];
  return v;
}
function findComp(nb, compId) {
  for (const ver of nb.versions || []) for (const c of ver.compositions || []) if (c.id === compId) return { ver, comp: c };
  throw new ToolError(`找不到陣容 ${compId}，可用 list_comps 看有哪些陣容`);
}
function findVar(comp, varId) {
  const v = (comp.variations || []).find(x => x.id === varId);
  if (!v) throw new ToolError(`陣容「${comp.name}」裡找不到組法 ${varId}，可用 get_comp 看有哪些組法`);
  return v;
}

/* 盤面：[{hero, row, col, items}] → cells；整份驗過才回傳 */
function boardCells(I, board) {
  if (!Array.isArray(board)) throw new ToolError("board 要是陣列：[{hero, row, col, items}]");
  if (board.length > ROWS * COLS) throw new ToolError("盤面最多 28 格");
  const cells = {}, errors = [];
  board.forEach((u, i) => {
    try {
      if (!u || typeof u !== "object") throw new ToolError(`第 ${i + 1} 個不是物件`);
      const row = Number(u.row), col = Number(u.col);
      if (!Number.isInteger(row) || row < 1 || row > ROWS) throw new ToolError(`「${u.hero}」的 row 要是 1～${ROWS}（1＝最上排、前排）`);
      if (!Number.isInteger(col) || col < 1 || col > COLS) throw new ToolError(`「${u.hero}」的 col 要是 1～${COLS}（1＝最左邊）`);
      const key = `${col - 1}-${row - 1}`;
      if (cells[key]) throw new ToolError(`第 ${row} 排第 ${col} 格放了兩隻`);
      const hero = one(I, u.hero, ["hero"], "英雄");
      const items = [];
      for (const it of u.items || []) {
        const e = one(I, it, ["item"], "裝備");
        if (items.length >= MAX_ITEMS) throw new ToolError(`「${hero.name}」最多 ${MAX_ITEMS} 件裝備`);
        items.push(e.id);
      }
      cells[key] = { champ: hero.id, items };
    } catch (e) { if (e instanceof ToolError) errors.push(e.message); else throw e; }
  });
  if (errors.length) throw new ToolError("盤面有問題，整筆沒有寫入：\n- " + errors.join("\n- "));
  return cells;
}

/* 合作組合：給這組的任意幾隻英雄名，找出清單裡唯一包含它們的那組 → 存成員的筆記本 id（同 js/collab.js） */
function compareVersionKeys(a, b) {
  const x = String(a || "").split(".").map(n => parseInt(n, 10) || 0), y = String(b || "").split(".").map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}
function combosFor(I, rulesVersion) {
  const by = I.collab.byVersion || {}, keys = Object.keys(by).sort(compareVersionKeys);
  if (!keys.length) return [];
  const older = keys.filter(k => compareVersionKeys(k, rulesVersion) <= 0);
  const k = keys.includes(rulesVersion) ? rulesVersion : older.length ? older[older.length - 1] : keys[keys.length - 1];
  return by[k].combos.map(c => c.map(api => I.champByApi.get(api)).filter(Boolean));
}
function pickCombo(I, ver, names) {
  if (!Array.isArray(names) || !names.length) throw new ToolError("collab 要是英雄名字陣列（這組合作的成員，給一兩隻能分辨就好）");
  const want = names.map(n => one(I, n, ["hero"], "英雄")).filter(h => !(I.collab.innate || []).includes(h.api));
  if (!want.length) throw new ToolError("collab 要給這組合作的成員（索娜本身就有合作，不算）");
  const combos = combosFor(I, ver.rulesVersion);
  const hits = combos.filter(c => want.every(w => c.includes(w)));
  if (hits.length === 1) return hits[0].map(h => h.id);
  if (!hits.length) throw new ToolError(`合作組合清單裡沒有同時包含 ${want.map(h => h.name).join("、")} 的組合，沒有寫入。可用 list_collab_combos 看清單`);
  throw new ToolError(`有 ${hits.length} 組都包含這些英雄，請多給一隻成員：${hits.slice(0, 6).map(c => c.map(h => h.name).join("、")).join("；")}${hits.length > 6 ? "…" : ""}`);
}

/* ---------- 讀出來給 AI 看的樣子 ---------- */
function showBoard(I, cells) {
  return Object.entries(cells || {}).map(([k, c]) => {
    const [col, row] = k.split("-").map(Number), h = I.champById.get(c.champ);
    return { hero: h ? h.name : c.champ, row: row + 1, col: col + 1, items: (c.items || []).map(id => (I.itemById.get(id) || { name: id }).name) };
  }).sort((a, b) => a.row - b.row || a.col - b.col);
}
const showCollab = (I, ids) => Array.isArray(ids) ? ids.map(id => (I.champById.get(id) || { name: id }).name) : null;

/* ---------- 工具清單（MCP tools/list） ---------- */
const BOARD_SCHEMA = {
  type: "array", description: "盤面上的每一隻。row：1＝最上排（前排、靠敵人，跟 Tactics.tools 的圖一樣）到 4＝最下排（後排）；col：1＝最左到 7＝最右。",
  items: { type: "object", required: ["hero", "row", "col"], properties: {
    hero: { type: "string", description: "英雄名（繁中、英文、常見俗稱都可以）" },
    row: { type: "integer", minimum: 1, maximum: ROWS }, col: { type: "integer", minimum: 1, maximum: COLS },
    items: { type: "array", items: { type: "string" }, maxItems: MAX_ITEMS, description: "裝備名（可省略）" } } },
};
const COLLAB_SCHEMA = { type: "array", items: { type: "string" }, description: "這個組法用的合作組合：給這組的一兩隻英雄名，能分辨出是哪一組就好（索娜不用給）" };
export const TOOLS = [
  { name: "lookup_names", description: "查英雄、羈絆、裝備的正確名字（中文、英文、俗稱都可以查）。寫入前名字不確定就先查。",
    inputSchema: { type: "object", required: ["names"], properties: { names: { type: "array", items: { type: "string" }, maxItems: 50 } } } },
  { name: "list_comps", description: "列出筆記本所有版本和裡面的陣容、組法（id 和名稱）。",
    inputSchema: { type: "object", properties: {} } },
  { name: "get_comp", description: "看一個陣容的全部內容：陣容筆記、每個組法的盤面（英雄、第幾排第幾格、裝備）、合作組合、組法筆記。",
    inputSchema: { type: "object", required: ["comp_id"], properties: { comp_id: { type: "string" } } } },
  { name: "list_collab_combos", description: "列出合作羈絆的組合清單（每局隨機一組，這裡是全部可能的組合）。",
    inputSchema: { type: "object", properties: { version_id: { type: "string", description: "筆記本版本 id，省略＝目前版本" } } } },
  { name: "create_comp", description: "新增一個陣容（含第一個組法）到筆記本。名字有一個對不到就整筆不寫。",
    inputSchema: { type: "object", required: ["name", "board"], properties: {
      name: { type: "string", description: "陣容名稱" }, variation_name: { type: "string", description: "組法名稱，省略＝「標準站位」" },
      board: BOARD_SCHEMA, collab: COLLAB_SCHEMA,
      notes: { type: "string", description: "這個組法的筆記" }, comp_notes: { type: "string", description: "整個陣容共用的筆記" },
      version_id: { type: "string", description: "放進哪個版本，省略＝目前版本" } } } },
  { name: "add_variation", description: "在現有陣容裡新增一個組法（例如前期站位、另一種打法）。",
    inputSchema: { type: "object", required: ["comp_id", "name", "board"], properties: {
      comp_id: { type: "string" }, name: { type: "string" }, board: BOARD_SCHEMA, collab: COLLAB_SCHEMA, notes: { type: "string" } } } },
  { name: "update_variation", description: "修改一個組法：board 給了就整個換成新盤面；collab 給了就換合作組合；append_notes 接在組法筆記後面；append_comp_notes 接在陣容共用筆記後面（筆記只能接在後面，不會蓋掉）。",
    inputSchema: { type: "object", required: ["comp_id", "variation_id"], properties: {
      comp_id: { type: "string" }, variation_id: { type: "string" }, board: BOARD_SCHEMA, collab: COLLAB_SCHEMA,
      append_notes: { type: "string" }, append_comp_notes: { type: "string" } } } },
  { name: "get_hero_notes", description: "讀英雄或羈絆筆記。names 省略＝列出所有寫過的。",
    inputSchema: { type: "object", properties: { names: { type: "array", items: { type: "string" }, maxItems: 50 } } } },
  { name: "append_hero_note", description: "把一段文字接在某個英雄或羈絆的筆記後面（不會蓋掉原本的）。英雄和羈絆同名時，名字前加「英雄：」或「羈絆：」。",
    inputSchema: { type: "object", required: ["name", "text"], properties: { name: { type: "string" }, text: { type: "string" } } } },
  { name: "undo_last_change", description: "復原上一次由 AI 做的修改。如果之後朋友自己在網頁上又改過，為了不蓋掉，會拒絕。",
    inputSchema: { type: "object", properties: {} } },
];
export const WRITE_TOOLS = new Set(["create_comp", "add_variation", "update_variation", "append_hero_note"]);
/* 每個工具要讀哪份存檔（worker 照這個去 D1 拿） */
export const STORE_OF = { list_comps: "notebook", get_comp: "notebook", list_collab_combos: "notebook", create_comp: "notebook",
  add_variation: "notebook", update_variation: "notebook", get_hero_notes: "unitnotes", append_hero_note: "unitnotes" };

/* 跑工具。data＝那份存檔（可能是 null＝還沒建）；回傳 {text}（讀）或 {text, data}（寫，data 是改好的新存檔，舊的不動） */
export function runTool(I, name, args, data) {
  args = args && typeof args === "object" ? args : {};
  switch (name) {
    case "lookup_names": {
      if (!Array.isArray(args.names)) throw new ToolError("names 要是陣列");
      return { text: args.names.slice(0, 50).map(n => {
        const l = lookup(I, n);
        return `${n} → ${l.length ? l.map(e => `${{ hero: "英雄", trait: "羈絆", item: "裝備" }[e.kind]} ${label(e)}`).join("；") : "認不得" + (suggest(I, n).length ? "（接近的：" + suggest(I, n).map(label).join("；") + "）" : "")}`;
      }).join("\n") };
    }
    case "list_comps": {
      const nb = data; versionOf(nb);
      return { text: JSON.stringify(nb.versions.map(v => ({ version_id: v.id, name: v.name, current: v.id === nb.activeVersionId,
        comps: (v.compositions || []).map(c => ({ comp_id: c.id, name: c.name, variations: (c.variations || []).map(x => ({ variation_id: x.id, name: x.name, units: Object.keys(x.cells || {}).length })) })) })), null, 1) };
    }
    case "get_comp": {
      const { comp } = findComp(data || {}, args.comp_id);
      return { text: JSON.stringify({ comp_id: comp.id, name: comp.name, comp_notes: comp.sharedNotes || "",
        variations: (comp.variations || []).map(v => ({ variation_id: v.id, name: v.name, board: showBoard(I, v.cells), collab: showCollab(I, v.collab), notes: v.notes || "" })) }, null, 1) };
    }
    case "list_collab_combos": {
      const ver = versionOf(data, args.version_id);
      return { text: combosFor(I, ver.rulesVersion).map((c, i) => `${i + 1}. ${c.map(h => h.name).join("、")}`).join("\n") || "這個版本沒有合作組合清單" };
    }
    case "create_comp": {
      const nb = clone(data), ver = versionOf(nb, args.version_id);
      const name = text(args.name, MAX_NAME).trim(); if (!name) throw new ToolError("陣容要有名稱");
      const v = { id: newId("v"), name: text(args.variation_name, MAX_NAME).trim() || "標準站位", cells: boardCells(I, args.board), bench: {}, notes: text(args.notes) };
      if (args.collab != null) v.collab = pickCombo(I, ver, args.collab);
      const comp = { id: newId("comp"), name, rating: {}, augmentTiers: {}, activeVariationId: v.id, variations: [v] };
      const shared = text(args.comp_notes); if (shared.trim()) comp.sharedNotes = shared;
      ver.compositions.push(comp);
      return { data: nb, text: `已新增陣容「${name}」（comp_id ${comp.id}，組法 ${v.id}，${Object.keys(v.cells).length} 隻）到版本「${ver.name}」。` };
    }
    case "add_variation": {
      const nb = clone(data || {}), { ver, comp } = findComp(nb, args.comp_id);
      const name = text(args.name, MAX_NAME).trim(); if (!name) throw new ToolError("組法要有名稱");
      const v = { id: newId("v"), name, cells: boardCells(I, args.board), bench: {}, notes: text(args.notes) };
      if (args.collab != null) v.collab = pickCombo(I, ver, args.collab);
      comp.variations = comp.variations || []; comp.variations.push(v);
      return { data: nb, text: `已在「${comp.name}」新增組法「${name}」（variation_id ${v.id}）。` };
    }
    case "update_variation": {
      const nb = clone(data || {}), { ver, comp } = findComp(nb, args.comp_id), v = findVar(comp, args.variation_id);
      const did = [];
      if (args.board != null) { v.cells = boardCells(I, args.board); did.push(`盤面換成 ${Object.keys(v.cells).length} 隻`); }
      if (args.collab != null) { v.collab = pickCombo(I, ver, args.collab); did.push("換了合作組合"); }
      const n = text(args.append_notes); if (n.trim()) { v.notes = appendText(v.notes, n); did.push("組法筆記接上一段"); }
      const s = text(args.append_comp_notes); if (s.trim()) { comp.sharedNotes = appendText(comp.sharedNotes, s); did.push("陣容筆記接上一段"); }
      if (!did.length) throw new ToolError("沒有要改的東西（board、collab、append_notes、append_comp_notes 至少給一個）");
      return { data: nb, text: `「${comp.name}／${v.name}」：${did.join("、")}。` };
    }
    case "get_hero_notes": {
      const notes = data || { unit: {}, trait: {} };
      const get = e => ((e.kind === "hero" ? notes.unit : notes.trait) || {})[e.api]?.text || "";
      let list;
      if (Array.isArray(args.names)) list = args.names.slice(0, 50).map(n => one(I, n, ["hero", "trait"], "英雄或羈絆"));
      else list = [...I.champs, ...I.traits].filter(get);
      return { text: list.map(e => `## ${e.kind === "trait" ? "羈絆：" : ""}${e.name}\n${get(e) || "（還沒寫）"}`).join("\n\n") || "還沒有任何英雄或羈絆筆記" };
    }
    case "append_hero_note": {
      const e = one(I, args.name, ["hero", "trait"], "英雄或羈絆");
      const add = text(args.text); if (!add.trim()) throw new ToolError("text 是空的");
      const notes = clone(data || {}); notes.unit = notes.unit || {}; notes.trait = notes.trait || {}; notes.collab = notes.collab || {};
      const box = e.kind === "hero" ? notes.unit : notes.trait, old = box[e.api] || {};
      box[e.api] = { ...old, text: appendText(old.text, add), at: Date.now() };
      return { data: notes, text: `已接在${e.kind === "hero" ? "英雄" : "羈絆"}「${e.name}」的筆記後面。` };
    }
  }
  throw new ToolError(`沒有這個工具：${name}`);
}
