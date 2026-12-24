// 分享／匯入／複製的驗收：node tools/test_share_fields.mjs（改 js/share-codec.js、js/clone.js 後跑，全過才部署）
// 1. 欄位清單：真的存檔裡每個組法／陣容／版本欄位都要列在 SHARE_FIELDS（新欄位沒人處理就失敗）
// 2. 編了再解：陣容、組法、版本，標「帶」的欄位要原樣回來；舊連結（格式 1）照樣解得開；舊解碼器碰到召喚物欄位不出錯
// 3. 不可信資料：太長、亂改、__proto__ 都擋下或清掉
// 4. 複製：id 全換、原本那份不變、source 拿掉、召喚物／合作都在、同名加（2）（3）
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
let fails = 0;
const ok = (cond, msg) => { if (cond) return; fails++; console.log("✗ " + msg); };

function context(codecSource) {
  let n = 0;
  const ctx = vm.createContext({
    console, Blob, Response, TextEncoder, TextDecoder, CompressionStream, DecompressionStream, atob, btoa, Uint8Array,
    uid: (p) => p + "_t" + (++n),
  });
  for (const f of ["js/data-generated.js", "js/data.js"]) vm.runInContext(read(f), ctx, { filename: f });
  vm.runInContext(codecSource, ctx, { filename: "share-codec.js" });
  vm.runInContext(read("js/clone.js"), ctx, { filename: "js/clone.js" });
  return ctx;
}
const ctx = context(read("js/share-codec.js"));
const run = (code) => vm.runInContext(code, ctx);
const SEASON = 19;
const state = JSON.parse(read("data/notebook-state.json"));
const FIELDS = run("SHARE_FIELDS");

// 1. 欄位清單
const seen = { version: new Set(), comp: new Set(), variation: new Set() };
for (const ver of state.versions) {
  Object.keys(ver).forEach((k) => seen.version.add(k));
  for (const c of ver.compositions) {
    Object.keys(c).forEach((k) => seen.comp.add(k));
    for (const v of c.variations) Object.keys(v).forEach((k) => seen.variation.add(k));
  }
}
for (const [level, keys] of Object.entries(seen))
  for (const k of keys) ok(k in FIELDS[level], `存檔的${level}有欄位「${k}」，SHARE_FIELDS 沒寫分享帶不帶`);

// 2. 編了再解
const units = (g) => Object.fromEntries(Object.entries(g || {}).filter(([, cd]) => cd && cd.champ).map(([k, cd]) => [k, { champ: cd.champ, items: cd.items || [] }]));
const sameVar = (a, b) => JSON.stringify([a.name, units(a.cells), units(a.bench), a.notes || "", a.collab || null, a.summons || null, a.roles || null])
  === JSON.stringify([b.name, units(b.cells), units(b.bench), b.notes || "", b.collab || null, b.summons || null, b.roles || null]);
const allComps = state.versions.flatMap((v) => v.compositions);
// 不在場的標記分享不帶，比之前先拿掉
for (const v of allComps.flatMap((c) => c.variations)) if (v.roles) { const on = new Set(Object.values(v.cells || {}).map((x) => x.champ)); v.roles = Object.fromEntries(['mc', 'sc', 'mt', 'st'].filter((k) => on.has(v.roles[k])).map((k) => [k, v.roles[k]])); if (!Object.keys(v.roles).length) delete v.roles; }
// 存檔裡還沒標主C／主T 也要測到：第一個英雄夠多的組法補上標記（只在記憶體）
const roleVar = allComps.flatMap((c) => c.variations).find((v) => new Set(Object.values(v.cells || {}).map((x) => x.champ)).size >= 2);
if (roleVar && !roleVar.roles) { const [a, b] = new Set(Object.values(roleVar.cells).map((x) => x.champ)); roleVar.roles = { mc: a, mt: b }; }
ctx.__comps = allComps;
let compared = 0;
for (let i = 0; i < allComps.length; i++) {
  const c = allComps[i];
  const r = await run(`shareEncode(__comps[${i}], ${SEASON}, true).then(code => shareDecode('https://x/#' + code, ${SEASON}))`);
  if (r.error) { ok(false, `陣容「${c.name}」編了解不開：${r.error}`); continue; }
  ok(r.kind === "comp", `陣容「${c.name}」解回來種類不對：${r.kind}`);
  ok(r.comp.name === c.name.slice(0, 60), `陣容名不一樣：${c.name}`);
  ok(r.comp.variations.length === Math.min(c.variations.length, 12), `「${c.name}」組法數不一樣`);
  c.variations.slice(0, 12).forEach((v, j) => ok(sameVar(v, r.comp.variations[j]), `「${c.name}」的組法「${v.name}」編了再解不一樣`));
  ok((c.sharedNotes || "") === (r.comp.sharedNotes || ""), `「${c.name}」陣容筆記不一樣`);
  compared++;
}
ok(compared > 0, "存檔裡沒有陣容可以比");
// 不勾筆記就不帶
const noNotes = await run(`shareEncode(__comps[0], ${SEASON}, false).then(code => shareDecode(code, ${SEASON}))`);
ok(noNotes.comp.variations.every((v) => !v.notes) && !noNotes.comp.sharedNotes, "沒勾附上筆記卻帶了筆記");

// 組法
const withSummons = allComps.findIndex((c) => c.variations.some((v) => v.summons && Object.keys(v.summons).length));
const ci = withSummons >= 0 ? withSummons : 0;
const vi = Math.max(0, allComps[ci].variations.findIndex((v) => v.summons));
const rv = await run(`shareEncodeVariation(__comps[${ci}], __comps[${ci}].variations[${vi}], ${SEASON}, true).then(code => shareDecode(code, ${SEASON}))`);
ok(rv.kind === "var" && rv.comp.variations.length === 1 && sameVar(allComps[ci].variations[vi], rv.comp.variations[0]), "組法連結編了再解不一樣");
ok(rv.comp.name === allComps[ci].name, "組法連結沒帶陣容名");
if (withSummons < 0) console.log("（存檔裡沒有召喚物，召喚物來回沒測到真的資料）");

// 版本：檔案可以，貼文字超過連結上限要說太長
ctx.__ver = state.versions.reduce((a, b) => (b.compositions.length > a.compositions.length ? b : a));
const verCode = await run(`shareEncodeVersion(__ver, 'V', ${SEASON}, true)`);
const rver = await run(`shareDecode(${JSON.stringify(verCode)}, ${SEASON}, {file:true})`);
ok(rver.kind === "ver" && rver.version.compositions.length === Math.min(ctx.__ver.compositions.length, 40), "版本檔編了再解陣容數不一樣");
if (verCode.length > 16000) {
  const r = await run(`shareDecode(${JSON.stringify(verCode)}, ${SEASON})`);
  ok(r.error === "toolong", "版本貼成文字超過上限沒說太長");
}

// 舊連結（格式 1）、舊解碼器
const oldCodec = execFileSync("git", ["show", "6955807:js/share-codec.js"], { cwd: ROOT, encoding: "utf8" });
const old = context(oldCodec);
old.__comps = allComps;
const oldLink = await vm.runInContext(`shareEncode(__comps[0], ${SEASON}, true)`, old);
const r1 = await run(`shareDecode(${JSON.stringify(oldLink)}, ${SEASON})`);
ok(r1.kind === "comp" && r1.comp.variations.length > 0, "舊的陣容連結解不開");
const newLink = await run(`shareEncode(__comps[${ci}], ${SEASON}, true)`);
const r2 = await vm.runInContext(`shareDecode(${JSON.stringify(newLink)}, ${SEASON})`, old);
ok(r2.comp && !r2.error, "舊的分享頁解不開新的陣容連結（帶召喚物的）");
const r3 = await vm.runInContext(`shareDecode(${JSON.stringify(verCode)}, ${SEASON})`, old);
ok(r3.error, "舊的分享頁碰到新格式應該報錯");

// 3. 不可信資料
const evil = await run(`sharePack(${SEASON}, 2, {k:'var', n:'<img src=x>', v:[{n:'a', c:{'0-0':['${allComps[0].variations[0].cells ? Object.values(allComps[0].variations[0].cells)[0]?.champ : ""}'], '9-9':['x'], '__proto__':['x']}, m:{'0-0':'TFT19_Bongos', '1-0':'TFT19_Bongos', '2-0':'evil', '__proto__':'TFT19_Bongos'}}]}).then(c => shareDecode(c, ${SEASON}))`);
ok(evil.kind === "var", "亂改的組法連結應該還是解得開（只清掉壞的部分）");
if (evil.comp) {
  const v = evil.comp.variations[0];
  ok(!("9-9" in v.cells) && !Object.prototype.hasOwnProperty.call(v.cells, "__proto__"), "不合法的格子沒被清掉");
  ok(v.summons && v.summons["1-0"] === "TFT19_Bongos" && !("2-0" in v.summons) && !v.summons["0-0"] === !!v.cells["0-0"], "召喚物沒照規則清洗（認得的、合法格子、那格沒英雄）");
}
const badRoles = await run(`shareRoles({mc:'${roleVar?.roles.mc}', sc:'${roleVar?.roles.mc}', mt:'<img>', st:['x'], __proto__:{a:1}, zz:'x'}, {a:{champ:'${roleVar?.roles.mc}'}})`);
ok(JSON.stringify(badRoles) === JSON.stringify({ mc: roleVar.roles.mc }), "標記沒清乾淨（重複的、不認得的、多的欄位）");
for (const bad of ["19.3.abc", "19.2.!!!", "18.1.abc", "", "19.2." + "A".repeat(20000)]) {
  const r = await run(`shareDecode(${JSON.stringify(bad)}, ${SEASON})`);
  ok(r.error, `壞資料「${bad.slice(0, 12)}…」沒有擋下`);
}

// 4. 複製
const src = allComps[ci];
ctx.__src = src;
const before = JSON.stringify(src);
const cc = run("cloneComp(__src)");
ok(JSON.stringify(src) === before, "複製陣容改到了原本那份");
ok(cc.id !== src.id && cc.variations.every((v, j) => v.id !== src.variations[j].id), "複製陣容後 id 沒全換");
ok(cc.variations.some((v) => v.id === cc.activeVariationId), "複製陣容後目前組法指不到");
ok(!("source" in cc) && cc.variations.every((v) => !("source" in v)), "複製陣容沒拿掉 source");
ok(cc.variations.every((v, j) => sameVar(v, src.variations[j])), "複製陣容後組法內容不一樣（召喚物、合作也要在）");
const cv = run("cloneVariation(__src.variations[0])");
ok(cv.id !== src.variations[0].id && sameVar(cv, src.variations[0]), "複製組法不對");
const lastVi = src.variations.length - 1;
const nc = run(`compFromVariation(__src, __src.variations[${lastVi}])`);
ok(JSON.stringify(src) === before, "組法開成新陣容改到了原本那份");
ok(nc.id !== src.id && nc.variations.length === 1 && nc.variations[0].id !== src.variations[lastVi].id && nc.activeVariationId === nc.variations[0].id, "組法開成新陣容：應該只有一個組法、id 全換、目前組法指得到");
ok(sameVar(nc.variations[0], src.variations[lastVi]) && nc.name === (src.variations[lastVi].name || src.name) && !("source" in nc), "組法開成新陣容：內容、名字或 source 不對");
ok(JSON.stringify(nc.augmentTiers || {}) === JSON.stringify(src.augmentTiers || {}), "組法開成新陣容：陣容層的海克斯分級沒帶過去");
ctx.__ver2 = state.versions[0];
const cver = run("cloneVersion(__ver2)");
ok(cver.id !== state.versions[0].id && cver.compositions[0].id === state.versions[0].compositions[0].id, "複製版本應該只換版本 id（陣容、組法 id 沿用給資料庫連結）");
ok(run("uniqueName('A', ['B'])") === "A", "沒撞名卻改名");
ok(run("uniqueName('A', ['A'])") === "A（2）", "撞名沒加（2）");
ok(run("uniqueName('A（2）', ['A','A（2）'])") === "A（3）", "「A（2）」再複製應該是「A（3）」");

console.log(fails ? `\n${fails} 項沒過` : `全部通過（比了 ${compared} 個陣容）`);
process.exit(fails ? 1 : 0);
