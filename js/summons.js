"use strict";
/* ---------------- 羈絆給的召喚物：樂器、煉獄偶像（2026-11-27） ----------------
   海灘流行樂 3 人給 1 個樂器、5 人給 2 個（6 種任選）；搖滾樂 3 人以上給 1 隻煉獄偶像。幾人給幾個在 SUMMONS 的 grants（遊戲資料 summons.json）。
   存法：組法上的 v.summons = {"<格子 key>": "<apiName>"}，不放進 v.cells——cells 每格都被當英雄（羈絆、人口、隊伍代碼、分享、AI 連接器），
   分開放那些地方都不用改，隊伍代碼自然不含。召喚物不算人口、不算羈絆。
   一格只能有英雄或召喚物：英雄放上召喚物的格子，召喚物退回待放區；畫棋盤時也再擋一次（AI 連接器會整盤換 cells、不管 summons）。
   待放區（備戰席下面）：羈絆到門檻自己出現；拖上棋盤或點一下放到空格。放滿了其他變暗。
   羈絆掉回門檻以下時，已放的位置照留、畫成半透明（這時不算），不自動刪。
   載入順序：board.js 之後（用到 BOARD_COLS、wireDropTarget、traitCounts）。 */
const SUMMON_BY_API=Object.fromEntries((typeof SUMMONS==='undefined'?[]:SUMMONS).map(s=>[s.apiName, s]));

/* 每個給召喚物的羈絆一組：可放幾個、成員、盤面上放了哪些 */
function summonGroups(v){
  const counts=traitCounts(v), placed=Object.entries(v.summons||{}).filter(([k,api])=>SUMMON_BY_API[api] && !(v.cells||{})[k]);
  const groups={};
  (typeof SUMMONS==='undefined'?[]:SUMMONS).forEach(s=>{
    const g=groups[s.trait] || (groups[s.trait]={trait:s.trait, members:[], allowed:0, placed:[]});
    g.members.push(s);
    g.allowed=Math.max(0, ...s.grants.filter(x=>(counts[s.trait]||0)>=x.min).map(x=>x.count));
  });
  Object.values(groups).forEach(g=>{ g.placed=placed.filter(([k,api])=>SUMMON_BY_API[api].trait===g.trait).map(([k,api])=>({key:k, api})); });
  return Object.values(groups);
}
/* 盤面上哪些召喚物「這時不算」（超過可放數量）：照格子順序，前面的先算 */
function inactiveSummonKeys(v){
  const out=new Set();
  summonGroups(v).forEach(g=>g.placed.slice(g.allowed).forEach(p=>out.add(p.key)));
  return out;
}
function boardKeyFree(v, key){ return !v.cells[key] && !(v.summons||{})[key]; }

function summonAvatar(s){
  const wrap=document.createElement('div');
  wrap.className='unit-avatar summon-avatar';
  wrap.title=s.name;
  if(s.file){ const img=document.createElement('img'); img.src=s.file; img.alt=s.name; img.draggable=false; wrap.appendChild(img); }
  else wrap.textContent=s.name.slice(0,2);
  return wrap;
}

/* board.js 畫格子時呼叫：這格有召喚物（而且沒有英雄）就畫上去 */
function renderSummonInHex(hex, v, key, inactive){
  const api=(v.summons||{})[key], s=SUMMON_BY_API[api];
  if(!s) return;
  hex.classList.add('filled','summon');
  if(inactive.has(key)) hex.classList.add('inactive');
  hex.appendChild(summonAvatar(s));
  const drop=()=>{ delete v.summons[key]; save(); renderAll(); };
  const rx=document.createElement('div'); rx.className='remove-x'; rx.textContent='✕';
  rx.onclick=(e)=>{ e.stopPropagation(); drop(); };
  hex.appendChild(rx);
  hex.draggable=true;
  hex.ondragstart=(e)=>{
    e.dataTransfer.setData('text/plain', JSON.stringify({type:'summon', id:api, fromKey:key}));
    e.dataTransfer.effectAllowed='copyMove';
    setCleanDragImage(e, hex);
  };
  hex.ondragend=(e)=>{ if(e.dataTransfer.dropEffect==='none') drop(); };
  hex.oncontextmenu=(e)=>{ e.preventDefault(); drop(); };
}

/* 召喚物放到某格：格子有英雄就不放；有別的召喚物就交換（從待放區拖來的則把它擠回待放區） */
function dropSummonAt(v, data, key){
  if(!SUMMON_BY_API[data.id] || v.cells[key] || data.fromKey===key) return;
  v.summons=v.summons||{};
  const there=v.summons[key];
  if(data.fromKey!=null){ delete v.summons[data.fromKey]; if(there) v.summons[data.fromKey]=there; }
  else if(!canAddSummon(v, data.id, there)) return;
  v.summons[key]=data.id;
  save(); renderAll();
}
/* 從待放區新放一個：那個羈絆的名額還有剩（擠掉同羈絆的那個不算多放）、同一種不重複 */
function canAddSummon(v, api, replacing){
  const s=SUMMON_BY_API[api], g=summonGroups(v).find(x=>x.trait===s.trait);
  if(!g || g.placed.some(p=>p.api===api && p.api!==replacing)) return false;
  const freed=replacing && SUMMON_BY_API[replacing] && SUMMON_BY_API[replacing].trait===s.trait ? 1 : 0;
  return g.placed.length-freed < g.allowed;
}
function placeSummonNext(api){
  const v=activeVariation();
  if(!canAddSummon(v, api)) return;
  for(let row=BOARD_ROWS-1; row>=0; row--) for(let col=0; col<BOARD_COLS; col++){
    const key=col+'-'+row;
    if(boardKeyFree(v, key)){ v.summons=v.summons||{}; v.summons[key]=api; save(); renderAll(); return; }
  }
}

/* 待放區：羈絆到門檻（或盤面上已經放了）才出現 */
function renderSummonTray(){
  const tray=document.getElementById('summonTray'); if(!tray) return;
  const v=activeVariation();
  const groups=summonGroups(v).filter(g=>g.allowed>0 || g.placed.length);
  tray.innerHTML=''; tray.hidden=!groups.length;
  groups.forEach(g=>{
    const box=document.createElement('div'); box.className='summon-group';
    const onBoard=new Set(g.placed.map(p=>p.api)), full=g.placed.length>=g.allowed;
    g.members.forEach(s=>{
      const el=summonAvatar(s); el.classList.add('summon-pick');
      if(onBoard.has(s.apiName)) el.classList.add('placed');
      else if(full) el.classList.add('full');
      else {
        el.draggable=true;
        el.ondragstart=(e)=>{ e.dataTransfer.setData('text/plain', JSON.stringify({type:'summon', id:s.apiName})); e.dataTransfer.effectAllowed='copyMove'; setCleanDragImage(e, el); };
        el.onclick=()=>placeSummonNext(s.apiName);
      }
      box.appendChild(el);
    });
    if(g.members.length>1){ const n=document.createElement('span'); n.className='summon-n'; n.textContent=g.placed.length+'/'+g.allowed; box.appendChild(n); }
    tray.appendChild(box);
  });
}
/* 從棋盤拖回待放區＝拿掉 */
(function(){
  const tray=document.getElementById('summonTray'); if(!tray) return;
  wireDropTarget(tray, (data)=>{
    if(data.type!=='summon' || data.fromKey==null) return;
    const v=activeVariation(); delete (v.summons||{})[data.fromKey]; save(); renderAll();
  });
})();
