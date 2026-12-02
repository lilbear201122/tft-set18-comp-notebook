"use strict";
/* ---------------- state ---------------- */
const STORAGE_KEY='tftCompNotebookV3';

function demoState(){
  return {
    activeVersionId:'ver1',
    versions:[{
    id:'ver1', name:'初始版本',
    activeCompId:'comp1',
    compositions:[
      {
        id:'comp1', name:'我的第一個陣容',
        rating:{},
        augmentTiers: {},
        activeVariationId:'v1',
        variations:[
          {id:'v1', name:'標準站位', cells:{}, bench:{},
           notes:'在這裡寫這個組法的重點：核心羈絆、關鍵回合、優先站位…\n\n開始：到「單位」分頁把英雄拖到棋盤上，再到「海克斯強化」分頁把常拿的強化分級。'}
        ]
      }
    ]
    }]
  };
}

let state=null;
function migrateVersionFormat(state){
  // saves before the version feature stored compositions at the top level; wrap them as the first version
  if(!Array.isArray(state.versions)){
    state.versions=[{id:'ver1', name:'初始版本', activeCompId:state.activeCompId, compositions:state.compositions||[]}];
    state.activeVersionId='ver1';
    delete state.compositions; delete state.activeCompId;
  }
  // 版本名稱 = 規則版本號 + 自己補的描述（例如「18.1 TPC1」）；舊存檔從名稱拆出來
  state.versions.forEach(v=>{
    if(v.rulesVersion!==undefined) return;
    const m=/^(\d+\.\d+)(?:\s+(.*))?$/.exec(v.name||'');
    if(m){ v.rulesVersion=m[1]; v.note=m[2]||''; }
  });
  if(!state.versions.some(v=>v.id===state.activeVersionId)) state.activeVersionId=state.versions[state.versions.length-1].id;
}
function allCompositions(state){
  return (state.versions||[]).flatMap(ver=>ver.compositions||[]);
}
function migrateNotes2(state){
  // 之前的第二個筆記格（variation.notes2）併回該組法的筆記，免得資料遺失；現在左格是陣容共用筆記（comp.sharedNotes）
  allCompositions(state).forEach(comp=>{
    (comp.variations||[]).forEach(v=>{
      if(typeof v.notes2==='string' && v.notes2.trim()) v.notes=(v.notes?v.notes.replace(/\s+$/,'')+'\n\n':'')+v.notes2;
      delete v.notes2;
    });
  });
}
function migrateState(state){
  migrateVersionFormat(state);
  migrateNotes2(state);
  migrateBenchFormat(state);
  migrateRatingFormat(state);
  migrateNotesToVariation(state);
}
function migrateNotesToVariation(state){
  // notes used to hang on the composition; now each variation has its own. Copy the old text to every variation so nothing is lost.
  allCompositions(state).forEach(comp=>{
    if(typeof comp.notes!=='string') return;
    (comp.variations||[]).forEach(v=>{ if(typeof v.notes!=='string') v.notes=comp.notes; });
    delete comp.notes;
  });
}
function migrateBenchFormat(state){
  // older saves stored bench slots as a bare champion id string; normalize to {champ, items} like cells
  allCompositions(state).forEach(comp=>{
    (comp.variations||[]).forEach(v=>{
      Object.keys(v.bench||{}).forEach(key=>{
        if(typeof v.bench[key]==='string') v.bench[key]={champ:v.bench[key], items:[]};
      });
    });
  });
}
function migrateRatingFormat(state){
  // economy/augmentDep/popularity used to be 1-5; now they're 1-3 (+ an 'X' option on augmentDep)
  allCompositions(state).forEach(comp=>{
    const r=comp.rating;
    if(!r) return;
    if(typeof r.augmentDep==='number'){
      if(r.augmentDep>=5) r.augmentDep='X';
      else if(r.augmentDep>3) r.augmentDep=3;
    }
    ['economy','popularity'].forEach(k=>{
      if(typeof r[k]==='number' && r[k]>3) r[k]=3;
    });
  });
}
/* 資料檔：從總入口（tft-comp-db 伺服器）開的時候，筆記本的內容存在 data/notebook-state.json，
   直接改那個檔案、重新整理就會載入。打不到伺服器（雙擊 file:// 開、伺服器沒開）就只用瀏覽器的
   localStorage，跟以前一樣。檔案優先：有檔案就以檔案為準，沒有檔案才用目前瀏覽器裡的內容建立它。 */
const STORE_URL='/api/store/notebook';
let storeRev=null, storeOk=false, storeTimer=null, storeConflict=false;
async function storeLoad(){
  if(!/^https?:$/.test(location.protocol)) return null;
  try{
    const r=await fetch(STORE_URL,{cache:'no-store'});
    if(r.status===404){ storeOk=true; return {missing:true}; }
    if(!r.ok) return null;
    const j=await r.json();
    storeOk=true; storeRev=j.rev;
    return {data:j.data};
  }catch(e){ return null; }
}
/* 排隊：上一次還沒存完就不送下一次（雲端版較慢，重疊時第二次會帶舊版本號、被當成別處改過而 409）。排著的那次送的是輪到它時最新的內容和版本號。 */
let storeChain=Promise.resolve(), storeQueued=null;
function storeSend(keepalive){   // 回傳這次有沒有真的存進去
  if(!storeOk||storeConflict) return Promise.resolve(false);
  if(storeQueued) return storeQueued;
  const p=storeChain.then(()=>{ storeQueued=null; return storeSendNow(keepalive); });
  storeQueued=p; storeChain=p.catch(()=>{});
  return p;
}
async function storeSendNow(keepalive){
  if(!storeOk||storeConflict) return false;
  try{
    const r=await fetch(STORE_URL,{method:'POST',keepalive:!!keepalive,body:JSON.stringify({rev:storeRev,data:state})});
    if(r.status===409){
      storeConflict=true;
      alert('筆記本的資料檔在別處被改過，這個分頁後來的修改沒有存進檔案。\n請重新整理頁面，會載入檔案裡的版本。');
    }else if(r.ok){ storeRev=(await r.json()).rev; return true; }
  }catch(e){}
  return false;
}
function storePush(){
  if(!storeOk||storeConflict) return;
  clearTimeout(storeTimer);
  storeTimer=setTimeout(()=>{ storeTimer=null; storeSend(false); },400);
}
/* 切回這個分頁時，檔案在別處被改過（例如在分級頁拖曳換評級）、這邊又沒有還沒存的修改，就重新整理，
   不然這邊下次存檔會帶舊版本號撞 409、整個分頁存不進去（2026-12-03）。 */
document.addEventListener('visibilitychange', async ()=>{
  if(document.visibilityState!=='visible' || !storeOk || storeConflict || storeRev===null || storeTimer || storeQueued) return;
  try{
    const r=await fetch(STORE_URL,{cache:'no-store'}); if(!r.ok) return;
    const j=await r.json();
    if(j.rev!==storeRev && !storeTimer && !storeQueued) location.reload();
  }catch(e){}
});
/* 關掉分頁時還沒送出的修改，立刻送出去 */
addEventListener('pagehide',()=>{ if(storeTimer){ clearTimeout(storeTimer); storeTimer=null; storeSend(true); } });
async function load(){
  let fromLocal=false;
  try{
    const raw=localStorage.getItem(STORAGE_KEY);
    if(raw){ state=JSON.parse(raw); fromLocal=true; }
  }catch(e){}
  const st=await storeLoad();
  if(st && st.data) state=st.data;
  if(!state){
    try{
      const res=await fetch(encodeURI('backups/tft-comp-notebook-存檔.json'), {cache:'no-store'});
      if(res.ok) state=await res.json();
    }catch(e){}
  }
  if(!state) state=demoState();
  // 檔案還不存在：用瀏覽器裡自己存的內容建立它（不拿舊存檔或示範資料去建，免得蓋掉真正的資料）
  const seedStore=!!(st && st.missing && fromLocal);
  /* 網址帶 ?restore=<backups 裡的檔名> 時，用那份存檔取代目前內容（會先問一次）。
     用在搬資料：換了網址（file:// ↔ http://）之後，瀏覽器的儲存空間是空的。 */
  let restored=false;
  try{
    const want=new URLSearchParams(location.search).get('restore');
    if(want && /^[\w.\-]+\.json$/.test(want)){
      const res=await fetch('backups/'+encodeURIComponent(want), {cache:'no-store'});
      if(res.ok){
        const incoming=await res.json();
        if(confirm('要用「'+want+'」取代目前筆記本裡的內容嗎？（目前的內容會被蓋掉）')){
          state=incoming; restored=true;
        }
      }
      history.replaceState(null,'',location.pathname);
    }
  }catch(e){}
  migrateState(state);
  if(restored) save();
  else if(seedStore) storeSend(false);
}
function save(){
  if(!NB_FEAT.edit) return;   // 唯讀（分享頁）不存（js/mode.js；undo.js 外層也擋）
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
  storePush();
}
function activeVersion(){
  return state.versions.find(v=>v.id===state.activeVersionId) || state.versions[state.versions.length-1];
}
function activeComp(){
  const ver=activeVersion();
  return ver.compositions.find(c=>c.id===ver.activeCompId) || ver.compositions[0];
}
function activeVariation(comp){
  comp = comp||activeComp();
  return comp.variations.find(v=>v.id===comp.activeVariationId) || comp.variations[0];
}
function uid(prefix){ return prefix+Math.random().toString(36).slice(2,9); }

/* ---------------- selection (transient) ---------------- */
let selectedItem=null;
let paletteMode='unit';
let currentTab='augments';
let augmentRarityFilter='silver';
let pendingVariationEdit=null;
let highlightedTraits=new Map(); // trait name_en -> highlight color
const TRAIT_HIGHLIGHT_PALETTE=['#6fb8c9','#e07fe0','#f0c04d','#7ee0a0','#e88a6f','#8f9bff','#e0d97f','#7ecfe0'];
