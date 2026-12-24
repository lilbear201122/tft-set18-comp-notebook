"use strict";
/* 分享連結和版本檔案的編碼、解碼、清洗（筆記本和公開分享頁共用，不碰畫面）。
   格式：<賽季>.<格式版本>.<壓縮後的資料>。連結放在分享站網址 # 後面；整個版本存成 .tftnb 文字檔（內容同樣是這一串）。
   - 格式 1＝一個陣容（含所有組法）。召喚物是後來加的選填欄位 m，舊的解碼器只留認得的欄位，會直接丟掉，所以不用升格式。
   - 格式 2＝資料多一個 k：'var'＝一個組法（附陣容名、增幅分級當參考），'ver'＝整個版本（只走檔案，太長貼不進 Discord）。
   內容任何人都能竄改，所以解碼後一律重建物件，只留認得的英雄、裝備、增幅、召喚物和合法格子。
   部署順序：分享頁標記那版的 SHARE_FORMAT_MAX 比筆記本 HEAD 的舊，tools/release.py 就不准發布雲端版（朋友點新連結會看到「格式比較新」）。 */
const SHARE_FORMAT=1;            // 陣容連結
const SHARE_FORMAT_MAX=2;        // 這份程式解得開、也會產生的最新格式
const SHARE_DISCORD_LIMIT=2000;
const SHARE_MAX_CODE=16000;      // 連結資料最長幾字
const SHARE_MAX_JSON=64000;      // 解壓後最大位元組，防壓縮炸彈
const SHARE_FILE_MAX_CODE=400000;  // 版本檔案（只有選檔案匯入走這個上限）
const SHARE_FILE_MAX_JSON=256000;
const SHARE_MAX_COMPS=40;
const SHARE_MAX_VARIATIONS=12;
const SHARE_MAX_NAME=60;
const SHARE_MAX_NOTES=6000;
const SHARE_TIERS=new Set(['S','A','B','C','D']);
/* 存檔的每個欄位分享帶不帶（tools/test_share_fields.mjs 會拿真的存檔比對：出現沒列在這裡的欄位就失敗，
   免得新欄位沒人記得處理，像召喚物那次）。'帶'＝編碼時放進去、解碼還原；其他寫原因。 */
const SHARE_FIELDS={
  variation:{id:'重產', name:'帶', cells:'帶', bench:'帶', notes:'帶（勾附上筆記）', collab:'帶', summons:'帶', roles:'帶（主C／主T 標記，欄位 h；舊分享頁不認得會丟掉）',
             source:'不帶（TFT Academy 同步用）'},
  comp:{id:'重產', name:'帶', variations:'帶', activeVariationId:'帶（存成第幾個）', augmentTiers:'帶',
        sharedNotes:'帶（勾附上筆記）', rating:'帶（2026-11-28 使用者：評分也一起分享）', tierOverride:'帶（2026-12-03：自訂評級，欄位 o）', folderId:'不帶（左側陣容欄的分類是自己的整理方式）', source:'不帶（TFT Academy 同步用）'},
  version:{id:'重產', name:'帶', compositions:'帶', activeCompId:'不帶（匯入後選第一個）',
           rulesVersion:'不帶（規則版本號是自己資料庫的）', note:'不帶（跟規則版本號一組）', folders:'不帶（自己的分類夾；匯入的版本照評級重新分）'},
};

function shareBytesToB64(bytes){
  let bin='';
  for(let i=0;i<bytes.length;i+=8192) bin+=String.fromCharCode.apply(null, bytes.subarray(i,i+8192));
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function shareB64ToBytes(s){
  const bin=atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'='));
  return Uint8Array.from(bin, c=>c.charCodeAt(0));
}
async function shareDeflate(text){
  const stream=new Blob([new TextEncoder().encode(text)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
/* 一邊解壓一邊算大小，超過上限立刻停 */
async function shareInflate(bytes, max){
  max=max||SHARE_MAX_JSON;
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks=[]; let total=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done) break;
    total+=value.length;
    if(total>max){ await reader.cancel().catch(()=>{}); throw new Error('too large'); }
    chunks.push(value);
  }
  const all=new Uint8Array(total); let at=0;
  chunks.forEach(c=>{ all.set(c,at); at+=c.length; });
  return new TextDecoder('utf-8',{fatal:true}).decode(all);
}

function sharePackUnits(group){
  const out={};
  Object.entries(group||{}).forEach(([k,cd])=>{ if(cd&&cd.champ) out[k]=[cd.champ, ...(cd.items||[])]; });
  return out;
}
function sharePackVariation(v, withNotes){
  const o={n:v.name||'', c:sharePackUnits(v.cells), b:sharePackUnits(v.bench)};
  if(Array.isArray(v.collab)) o.l=v.collab;
  if(v.summons&&Object.keys(v.summons).length) o.m=v.summons;
  const roles=shareRoles(v.roles, v.cells);
  if(roles) o.h=roles;
  if(withNotes && v.notes) o.o=v.notes;
  return o;
}
/* 陣容 → 資料物件（格式 1 的內容，也是版本檔裡的每一個陣容）。withNotes=false 時完全不放筆記。 */
/* 評分的欄位和上限：分享頁也要用，所以放這裡（筆記本自己的完整定義在 js/comp-tier.js 的 COMP_RATING_DIMS，
   新增維度時兩邊都要加；多出來或超過上限的值解碼時會被丟掉） */
const SHARE_RATING_MAX={ceiling:5, floor:5, popularity:3, economy:3, augmentDep:3};
const SHARE_COMP_TIERS=new Set(['S','A','B','C','X']);   // 自訂評級 comp.tierOverride（欄位 o）；舊分享頁不認得會丟掉，只顯示照評分算的
function sharePackRating(rating){
  const out={};
  Object.entries(rating||{}).forEach(([k,v])=>{ if(SHARE_RATING_MAX[k] && (v===( 'X')||Number.isInteger(v))) out[k]=v; });
  return out;
}
function sharePackComp(comp, withNotes){
  const vars=comp.variations||[];
  const rating=sharePackRating(comp.rating);
  const payload={
    n:comp.name||'', a:Math.max(0, vars.findIndex(v=>v.id===comp.activeVariationId)), t:comp.augmentTiers||{},
    v:vars.map(v=>sharePackVariation(v, withNotes)),
  };
  if(Object.keys(rating).length) payload.r=rating;
  if(SHARE_COMP_TIERS.has(comp.tierOverride)) payload.o=comp.tierOverride;
  if(withNotes && comp.sharedNotes) payload.s=comp.sharedNotes;
  return payload;
}
async function sharePack(season, format, payload){
  return season+'.'+format+'.'+shareBytesToB64(await shareDeflate(JSON.stringify(payload)));
}
function shareEncode(comp, season, withNotes){ return sharePack(season, SHARE_FORMAT, sharePackComp(comp, withNotes)); }
/* 一個組法：外面包著陣容名和增幅分級，對方看得懂這是哪個陣容的組法 */
function shareEncodeVariation(comp, v, season, withNotes){
  const payload={k:'var', n:comp.name||'', a:0, t:comp.augmentTiers||{}, v:[sharePackVariation(v, withNotes)]};
  const rating=sharePackRating(comp.rating);
  if(Object.keys(rating).length) payload.r=rating;
  if(SHARE_COMP_TIERS.has(comp.tierOverride)) payload.o=comp.tierOverride;
  if(withNotes && comp.sharedNotes) payload.s=comp.sharedNotes;
  return sharePack(season, 2, payload);
}
function shareEncodeVersion(ver, name, season, withNotes){
  return sharePack(season, 2, {k:'ver', n:name||'', c:(ver.compositions||[]).map(c=>sharePackComp(c, withNotes))});
}

function shareText(value, max){
  if(typeof value!=='string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,'').slice(0,max);
}
function shareId(prefix){ return prefix+Math.random().toString(36).slice(2,9); }
function shareUnits(raw, validKey, champs, items){
  const out={};
  if(!raw||typeof raw!=='object'||Array.isArray(raw)) return out;
  Object.entries(raw).forEach(([k,u])=>{
    if(!validKey(k)||!Array.isArray(u)||!champs.has(u[0])) return;
    const kept=[];
    u.slice(1).forEach(id=>{ if(items.has(id)&&kept.length<3) kept.push(id); });   // 同樣的裝可以帶兩件（2026-11-28），這裡不要去重
    out[k]={champ:u[0], items:kept};
  });
  return out;
}
/* 召喚物：只留認得的、合法格子、那格沒有英雄的，最多 8 個 */
function shareSummons(raw, validKey, cells){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||typeof SUMMONS==='undefined') return null;
  const known=new Set(SUMMONS.map(s=>s.apiName)), out={};
  Object.entries(raw).slice(0,8).forEach(([k,id])=>{ if(validKey(k)&&!cells[k]&&known.has(id)) out[k]=id; });
  return Object.keys(out).length ? out : null;
}
/* 主C／副C／主T／副T：只留還在棋盤上的英雄，一隻只能有一個標記（打包、解碼共用；cells 解碼時已經清洗過） */
function shareRoles(raw, cells){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)) return null;
  const out={}, used=new Set(), champs=new Set(Object.values(cells||{}).map(cd=>cd.champ));
  ['mc','sc','mt','st'].forEach(k=>{ const id=raw[k]; if(typeof id==='string'&&champs.has(id)&&!used.has(id)){ out[k]=id; used.add(id); } });
  return used.size ? out : null;
}
/* 把不可信的資料重建成筆記本的陣容格式；id 全部新產生 */
function shareBuildComp(raw){
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.v)||!raw.v.length) return null;
  const champs=new Set(CHAMPIONS.map(c=>c.id)), items=new Set(ITEMS.map(i=>i.id)), augs=new Set(AUGMENTS.map(a=>a.id));
  const cellKey=k=>{ const m=/^(\d)-(\d)$/.exec(k); return !!m && +m[1]<BOARD_COLS && +m[2]<BOARD_ROWS; };
  const benchKey=k=>/^\d$/.test(k) && +k<BENCH_SIZE;
  const variations=raw.v.slice(0,SHARE_MAX_VARIATIONS).filter(v=>v&&typeof v==='object').map((v,i)=>{
    const out={id:shareId('v'), name:shareText(v.n,SHARE_MAX_NAME)||('組法 '+(i+1)),
      cells:shareUnits(v.c,cellKey,champs,items), bench:shareUnits(v.b,benchKey,champs,items), notes:shareText(v.o,SHARE_MAX_NOTES)};
    if(Array.isArray(v.l)) out.collab=[...new Set(v.l.filter(id=>champs.has(id)))].slice(0,12);
    const summons=shareSummons(v.m, cellKey, out.cells);
    if(summons) out.summons=summons;
    const roles=shareRoles(v.h, out.cells);
    if(roles) out.roles=roles;
    return out;
  });
  if(!variations.length) return null;
  const tiers={};
  if(raw.t&&typeof raw.t==='object'&&!Array.isArray(raw.t)){
    Object.entries(raw.t).forEach(([id,tier])=>{ if(augs.has(id)&&SHARE_TIERS.has(tier)) tiers[id]=tier==='D'?'C':tier; });   // 2026-11-29 起沒有 D 級，舊連結的 D 併進 C
  }
  const active=Number.isInteger(raw.a)&&variations[raw.a] ? variations[raw.a] : variations[0];
  const rating={};
  if(raw.r&&typeof raw.r==='object'&&!Array.isArray(raw.r)){
    Object.entries(raw.r).forEach(([k,v])=>{
      const max=SHARE_RATING_MAX[k];
      if(!max) return;
      if(v==='X'){ if(k==='augmentDep') rating[k]='X'; return; }
      if(Number.isInteger(v)&&v>=1&&v<=max) rating[k]=v;
    });
  }
  const comp={id:shareId('comp'), name:shareText(raw.n,SHARE_MAX_NAME)||'分享的陣容', rating, augmentTiers:tiers,
    activeVariationId:active.id, variations};
  if(SHARE_COMP_TIERS.has(raw.o)) comp.tierOverride=raw.o;
  const shared=shareText(raw.s,SHARE_MAX_NOTES);
  if(shared) comp.sharedNotes=shared;
  return comp;
}
/* 整個版本：名字＋陣容清單（每個陣容照樣重建） */
function shareBuildVersion(raw){
  if(!raw||!Array.isArray(raw.c)) return null;
  const compositions=raw.c.slice(0,SHARE_MAX_COMPS).map(shareBuildComp).filter(Boolean);
  if(!compositions.length) return null;
  return {name:shareText(raw.n,SHARE_MAX_NAME)||'匯入的版本', compositions};
}
/* 接受完整連結、只有 # 後面那段、或版本檔案的內容（opts.file＝從檔案讀的，上限放寬）。
   回傳 {kind:'comp'|'var', comp} 或 {kind:'ver', version:{name, compositions}}，
   失敗回 {error:'invalid'|'season'|'format'|'toolong', set} */
async function shareDecode(input, season, opts){
  const file=!!(opts&&opts.file);
  const text=String(input||'').trim();
  const code=text.slice(text.lastIndexOf('#')+1);
  const m=/^(\d{1,3})\.(\d{1,3})\.([A-Za-z0-9_-]+)$/.exec(code);
  if(!m) return {error:'invalid'};
  if(code.length>(file?SHARE_FILE_MAX_CODE:SHARE_MAX_CODE)) return {error:file?'invalid':'toolong'};
  if(m[1]!==String(season)) return {error:'season', set:m[1]};
  const format=+m[2];
  if(format<1) return {error:'invalid'};
  if(format>SHARE_FORMAT_MAX) return {error:'format'};
  try{
    const raw=JSON.parse(await shareInflate(shareB64ToBytes(m[3]), file?SHARE_FILE_MAX_JSON:SHARE_MAX_JSON));
    if(!raw||typeof raw!=='object') return {error:'invalid'};
    const kind=format===1 ? 'comp' : raw.k;
    if(kind==='ver'){ const version=shareBuildVersion(raw); return version ? {kind, version} : {error:'invalid'}; }
    if(kind!=='comp' && kind!=='var') return {error:'invalid'};
    const comp=shareBuildComp(raw);
    if(!comp) return {error:'invalid'};
    if(kind==='var'){ comp.variations=comp.variations.slice(0,1); comp.activeVariationId=comp.variations[0].id; }
    return {kind, comp};
  }catch(e){ return {error:'invalid'}; }
}
function shareErrorText(result){
  if(result.error==='season') return '這是 Set '+result.set+' 的資料，已過季。';
  if(result.error==='format') return '這個連結的格式比較新，請重新整理頁面後再試。';
  if(result.error==='toolong') return '太長了：整個版本請用「選檔案」匯入。';
  return '這不是有效的分享連結或檔案。';
}
