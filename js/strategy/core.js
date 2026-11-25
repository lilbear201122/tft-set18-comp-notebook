"use strict";
const KEY='tft-strategy-v1';
const STATUS=['記下了','複習過','實戰用過'];
const COSTS=['1費','2費','3費','4費','5費'];

let state=load();
let editingId=null;
const filter={q:'',status:null,tags:new Set(),augs:new Set(),sort:'status'};
function isDimTag(t){ return DIMS.some(d=>d.values.includes(t)); }
function dimValues(){ return DIMS.flatMap(d=>d.values); }

let AUGS=[];
function augById(id){ return AUGS.find(a=>a.id===id); }
function augName(id){ const a=augById(id); return a?a.name:id; }
fetch('data/augments.final.json').then(r=>r.json()).then(j=>{AUGS=j;render();}).catch(()=>{});
function uid(){return Math.random().toString(36).slice(2,9);}
function today(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
/* 維度跟選項以賽季為單位，直接改這裡（跟 Claude 口頭說就會幫你改），頁面上不提供編輯。
   卡片上另外手打的標籤會落在「其他標籤」。 */
const SEASON='Set 19';
const DIMS=[
  /* 開局＝stage 1 野怪掉的晶球，換算成「金幣當量＋組件數」（圖：littlebuddybot.com 的
     loot-distribution-system 與 loot-orb-contents，18.3）。
     換算：灰球 2g、藍球 6g（英雄照費用算錢，複製器 3g）；組件球不算錢，另外數顆數。
       一般開 70%：3組件＋6g（3灰 或 1藍）
       錢開   21%：2組件＋12g（8%+8%）、3組件＋12g（2%）、1組件＋18g（2%）、3組件＋10g（1%）
       多裝開  9%：4～5組件＋6g（5組件 3%+3%、4組件 3%）
     鍛造器／鐵砧這類少見內容（各 1～3%）沒算進金額。名稱是照你的叫法推的，不對再改 */
  {name:'開局',color:'#d8a44e',values:['一般開','錢開','多裝開']},
  /* 開局事件（encounter，圖：littlebuddybot.com/tft-encounter-odds，18.4）。繁中是暫譯，非官方名稱 */
  {name:'場地效果',color:'#6fb8c9',values:[
    '黃金盛宴','組件鐵砧','完成裝備鐵砧','嚎哭深淵','最終決戰','升級開局','2費開局',
    '3費開局','升級折扣','偵查隊','金幣訂閱','黃金序曲','黃金尾聲','棱彩序曲',
    '棱彩終曲','無場地效果','重骰訂閱','裝備鍛造','紋章合奏','棱彩派對']},
  {name:'前期勝負',color:'#8fd17a',values:['連勝','連敗','一般局']},
  /* 三個海克斯回合 × 三種大方向 */
  {name:'海克斯（大方向）',color:'#d17ee0',values:[
    '2-1 經濟','2-1 裝備','2-1 戰力','3-2 經濟','3-2 裝備','3-2 戰力','4-2 經濟','4-2 裝備','4-2 戰力']},
];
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

