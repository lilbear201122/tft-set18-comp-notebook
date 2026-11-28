"use strict";
/* 筆記本裡的複製（組法、陣容、版本）：「複製到…」、匯入、新版本共用這一份，以後組法多一個欄位不用改好幾處。
   只處理自己筆記本裡的可信資料，不負責清洗：外來資料（分享連結、檔案）一定先過 share-codec.js 的 shareBuildComp。
   - 組法、陣容：整份深拷貝、id 全部重產、拿掉 source（TFT Academy 再匯入只認原本那份，複製出去的不會被蓋掉）。
   - 版本：陣容和組法 id 刻意沿用——資料庫連結（links.js 用組法 id）、跨頁網址（boot.js 的 #comp=）靠同一個 id 接到新版本。 */
function deepCopy(x){ return JSON.parse(JSON.stringify(x)); }
function cloneVariation(v){
  const c=deepCopy(v);
  c.id=uid('v'); delete c.source;
  return c;
}
function cloneComp(comp){
  const c=deepCopy(comp);
  c.id=uid('comp'); delete c.source;
  c.variations=(c.variations||[]).map(v=>{
    const old=v.id; v.id=uid('v'); delete v.source;
    if(c.activeVariationId===old) c.activeVariationId=v.id;
    return v;
  });
  return c;
}
/* 把一個組法單獨開成新陣容（「⧉ 複製 → 這個組法 → ＋ 開成新陣容」，2026-11-28 使用者）：
   陣容層的東西（評分、海克斯分級、陣容筆記）照原陣容帶過去，組法只留這一個；名字用組法名，放進去時同名加（2）。 */
function compFromVariation(comp, v){
  const c=cloneComp(Object.assign({}, comp, {variations:[v], activeVariationId:v.id}));
  c.name=v.name||comp.name;
  return c;
}
function cloneVersion(ver){
  const nv=deepCopy(ver);
  nv.id=uid('ver');
  return nv;
}
/* 同一層已經有這個名字就加（2）（3）；本來就是「X（2）」的從 X 往下數，不疊成「X（2）（2）」 */
function uniqueName(name, taken){
  const used=new Set(taken);
  if(!used.has(name)) return name;
  const base=name.replace(/（\d+）$/,'');
  for(let n=2;;n++){ const t=base+'（'+n+'）'; if(!used.has(t)) return t; }
}
/* 把一個陣容放進某個版本（複製、匯入共用）：同名改名、設成那個版本目前的陣容 */
function addCompTo(ver, comp){
  comp.name=uniqueName(comp.name, ver.compositions.map(c=>c.name));
  ver.compositions.push(comp);
  return comp;
}
/* 把一個組法放進某個陣容 */
function addVariationTo(comp, v){
  v.name=uniqueName(v.name, comp.variations.map(x=>x.name));
  comp.variations.push(v);
  return v;
}
