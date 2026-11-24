"use strict";
/* 陣容分享連結的編碼、解碼、清洗（筆記本和公開分享頁共用，不碰畫面）。
   連結格式：<分享站>#<賽季>.<格式版本>.<壓縮後的資料>
   連結內容任何人都能竄改，所以解碼後一律重建物件，只留認得的英雄、裝備、增幅和合法格子。 */
const SHARE_FORMAT=1;
const SHARE_DISCORD_LIMIT=2000;
const SHARE_MAX_CODE=16000;      // 連結資料最長幾字
const SHARE_MAX_JSON=64000;      // 解壓後最大位元組，防壓縮炸彈
const SHARE_MAX_VARIATIONS=12;
const SHARE_MAX_NAME=60;
const SHARE_MAX_NOTES=6000;
const SHARE_TIERS=new Set(['S','A','B','C','D']);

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
async function shareInflate(bytes){
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const chunks=[]; let total=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done) break;
    total+=value.length;
    if(total>SHARE_MAX_JSON){ await reader.cancel().catch(()=>{}); throw new Error('too large'); }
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
/* 陣容 → 連結的資料段。withNotes=false 時完全不放筆記。 */
async function shareEncode(comp, season, withNotes){
  const vars=comp.variations||[];
  const payload={
    n:comp.name||'', a:Math.max(0, vars.findIndex(v=>v.id===comp.activeVariationId)), t:comp.augmentTiers||{},
    v:vars.map(v=>{
      const o={n:v.name||'', c:sharePackUnits(v.cells), b:sharePackUnits(v.bench)};
      if(Array.isArray(v.collab)) o.l=v.collab;
      if(withNotes && v.notes) o.o=v.notes;
      return o;
    }),
  };
  if(withNotes && comp.sharedNotes) payload.s=comp.sharedNotes;
  return season+'.'+SHARE_FORMAT+'.'+shareBytesToB64(await shareDeflate(JSON.stringify(payload)));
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
    u.slice(1).forEach(id=>{ if(items.has(id)&&!kept.includes(id)&&kept.length<3) kept.push(id); });
    out[k]={champ:u[0], items:kept};
  });
  return out;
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
    return out;
  });
  if(!variations.length) return null;
  const tiers={};
  if(raw.t&&typeof raw.t==='object'&&!Array.isArray(raw.t)){
    Object.entries(raw.t).forEach(([id,tier])=>{ if(augs.has(id)&&SHARE_TIERS.has(tier)) tiers[id]=tier; });
  }
  const active=Number.isInteger(raw.a)&&variations[raw.a] ? variations[raw.a] : variations[0];
  const comp={id:shareId('comp'), name:shareText(raw.n,SHARE_MAX_NAME)||'分享的陣容', rating:{}, augmentTiers:tiers,
    activeVariationId:active.id, variations};
  const shared=shareText(raw.s,SHARE_MAX_NOTES);
  if(shared) comp.sharedNotes=shared;
  return comp;
}
/* 接受完整連結或只有 # 後面那段。回傳 {comp} 或 {error:'invalid'|'season'|'format', set} */
async function shareDecode(input, season){
  const text=String(input||'').trim();
  const code=text.slice(text.lastIndexOf('#')+1);
  const m=/^(\d{1,3})\.(\d{1,3})\.([A-Za-z0-9_-]+)$/.exec(code);
  if(!m||code.length>SHARE_MAX_CODE) return {error:'invalid'};
  if(m[1]!==String(season)) return {error:'season', set:m[1]};
  if(+m[2]!==SHARE_FORMAT) return {error:'format'};
  try{
    const comp=shareBuildComp(JSON.parse(await shareInflate(shareB64ToBytes(m[3]))));
    return comp ? {comp} : {error:'invalid'};
  }catch(e){ return {error:'invalid'}; }
}
function shareErrorText(result){
  if(result.error==='season') return '這是 Set '+result.set+' 的陣容，已過季。';
  if(result.error==='format') return '這個連結的格式比較新，請重新整理頁面後再試。';
  return '這不是有效的分享連結。';
}
