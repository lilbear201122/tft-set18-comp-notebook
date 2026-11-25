"use strict";
const KEY='tft-strategy-v1';
/* 策略卡（2026-11-26 改版）：一張卡一句話，只分三個大類；跟特定海克斯有關可以掛海克斯（選填）。
   細標籤（開局、場地效果細項、前期勝負、準備狀態）使用者用起來維護太累、分太細，拿掉了；舊卡的 tags／status 欄位留著不顯示。
   卡片：{id, title(那一句話), cat: big|field|aug, augs:[海克斯 id], updated}。 */
const CATS=[
  {key:'big',name:'大方向',color:'#d8a44e'},
  {key:'field',name:'場地效果',color:'#6fb8c9'},
  {key:'aug',name:'特定海克斯',color:'#d17ee0'},
];
const catOf=c=>CATS.find(x=>x.key===c.cat)||CATS[0];

let state=load();
let editingId=null;
const filter={q:'',cat:null,augs:new Set()};

let AUGS=[];
function augById(id){ return AUGS.find(a=>a.id===id); }
function augName(id){ const a=augById(id); return a?a.name:id; }
fetch('data/augments.final.json').then(r=>r.json()).then(j=>{AUGS=j;render();}).catch(()=>{});
function uid(){return Math.random().toString(36).slice(2,9);}
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
const SEASON='Set 19';
function defaults(){
  return {versions:[{id:uid(),name:'19.1',cards:[]}],current:null};
}
function load(){
  let s=null;
  try{ s=JSON.parse(localStorage.getItem(KEY)); }catch(e){}
  if(!s||!Array.isArray(s.versions)||!s.versions.length) s=defaults();
  delete s.dims; delete s.openings;
  if(!s.versions.find(v=>v.id===s.current)) s.current=s.versions[s.versions.length-1].id;
  return s;
}
/* 資料檔：從總入口（tft-comp-db 伺服器）開的時候，內容存在 data/strategy-state.json，直接改那個檔案、
   重新整理就會載入。打不到伺服器（雙擊 file:// 開）就只用瀏覽器的 localStorage。檔案優先。 */
const STORE_URL='/api/store/strategy';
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
function storeSend(keepalive){
  if(!storeOk||storeConflict) return Promise.resolve();
  if(storeQueued) return storeQueued;
  const p=storeChain.then(()=>{ storeQueued=null; return storeSendNow(keepalive); });
  storeQueued=p; storeChain=p.catch(()=>{});
  return p;
}
async function storeSendNow(keepalive){
  if(!storeOk||storeConflict) return;
  try{
    const r=await fetch(STORE_URL,{method:'POST',keepalive:!!keepalive,body:JSON.stringify({rev:storeRev,data:state})});
    if(r.status===409){
      storeConflict=true;
      alert('策略紀錄的資料檔在別處被改過，這個分頁後來的修改沒有存進檔案。\n請重新整理頁面，會載入檔案裡的版本。');
    }else if(r.ok){ storeRev=(await r.json()).rev; }
  }catch(e){}
}
function storePush(){
  if(!storeOk||storeConflict) return;
  clearTimeout(storeTimer);
  storeTimer=setTimeout(()=>{ storeTimer=null; storeSend(false); },400);
}
addEventListener('pagehide',()=>{ if(storeTimer){ clearTimeout(storeTimer); storeTimer=null; storeSend(true); } });
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(state)); }catch(e){} storePush(); }
function ver(){ return state.versions.find(v=>v.id===state.current); }

function el(tag,props,...kids){
  const n=document.createElement(tag);
  if(props) for(const k in props){
    if(k==='class') n.className=props[k];
    else if(k.startsWith('on')) n[k]=props[k];
    else if(k==='text') n.textContent=props[k];
    else n.setAttribute(k,props[k]);
  }
  kids.flat().forEach(c=>{ if(c!=null) n.append(c); });
  return n;
}

