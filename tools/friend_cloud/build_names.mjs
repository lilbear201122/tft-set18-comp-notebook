// AI 連接器的名字表：從朋友版網頁「同一份」遊戲資料產生 ai/names.json，Worker 執行時從靜態資源讀（不打包進 Worker，
// 改版只推內容時名字表也會跟著換）。比對規則不在這裡，在 mcp-tools.js 的 buildIndex。
//   node tools/friend_cloud/build_names.mjs <網頁資料夾> <輸出 json>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import vm from "node:vm";

const [site, out] = process.argv.slice(2);
if (!site || !out) { console.error("用法：node build_names.mjs <網頁資料夾> <輸出 json>"); process.exit(2); }
const ctx = { window: {} };
for (const f of ["js/data-generated.js", "js/notes/data.js", "js/collab-data.js", "js/aliases.js"])
  vm.runInNewContext(readFileSync(join(site, f), "utf8").replace(/^\s*(const|let) /gm, "var "), ctx, { filename: f });
for (const k of ["CHAMPIONS", "ITEMS", "NOTES_DATA", "COLLAB_COMBOS_BY_VERSION", "COLLAB_INNATE", "ALIASES"])
  if (ctx[k] === undefined) { console.error(`名字表：網頁資料裡沒有 ${k}`); process.exit(1); }

const names = {
  set: ctx.NOTES_DATA.set,
  champions: ctx.CHAMPIONS.map(c => ({ id: c.id, apiName: c.apiName, name: c.name, name_en: c.name_en, cost: c.cost, traits: c.traits })),
  traits: ctx.NOTES_DATA.traits.map(t => ({ id: t.id, name: t.name, name_en: t.name_en })),
  items: ctx.ITEMS.map(i => ({ id: i.id, apiName: i.apiName, name: i.name, name_en: i.name_en, cat: i.cat })),
  aliases: ctx.ALIASES,
  collab: { innate: ctx.COLLAB_INNATE, byVersion: ctx.COLLAB_COMBOS_BY_VERSION },
};
const api = new Set(names.champions.map(c => c.apiName));
const lost = ctx.NOTES_DATA.units.filter(u => !api.has(u.id)).map(u => u.id);
if (lost.length) { console.error("名字表：英雄筆記的英雄在陣容資料裡找不到：" + lost.join("、")); process.exit(1); }
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(names));
console.log(`名字表：${names.champions.length} 英雄、${names.traits.length} 羈絆、${names.items.length} 裝備 → ${out}`);
