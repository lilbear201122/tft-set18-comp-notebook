"use strict";
/* ---------------- 羈絆給的召喚物：樂器、煉獄偶像（2026-11-27） ----------------
   海灘流行樂 3 人給 1 個樂器、5 人給 2 個（6 種任選）；搖滾樂 3 人以上給 1 隻煉獄偶像。幾人給幾個在 SUMMONS 的 grants（遊戲資料 summons.json）。
   存法：組法上的 v.summons = {"<格子 key>": "<apiName>"}，不放進 v.cells——cells 每格都被當英雄（羈絆、人口、隊伍代碼、分享、AI 連接器），
   分開放那些地方都不用改，隊伍代碼自然不含。召喚物不算人口、不算羈絆。
   跟遊戲一樣自己彈上棋盤（2026-11-27 使用者改，原本有待放區）：每次重畫前 syncSummons 對數量——少了就放到空格（最後排往前找），多了就收掉後放的。
   樂器沒差別（遊戲裡隨機給），照 SUMMONS 順序拿還沒放的。只能在棋盤上拖來拖去換位置，不能拿掉、不能放備戰席（遊戲裡也不行）。
   一格只能有英雄或召喚物：英雄和召喚物在棋盤上互拖就互換位置（2026-11-27 使用者回報原本換不了）；從備戰席／選角器放英雄上去，召喚物換到別的空格；畫棋盤時也再擋一次（AI 連接器會整盤換 cells、不管 summons）。
   載入順序：board.js 之後（用到 nextEmptyBoardKey、setCleanDragImage、traitCounts）。 */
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
/* 對數量：少了自己放上去、多了收掉後放的。有改就回傳 true（呼叫的地方存檔） */
function syncSummons(v){
  let changed=false;
  v.summons=v.summons||{};
  for(const [k,api] of Object.entries(v.summons)){
    if(!SUMMON_BY_API[api] || v.cells[k]){ delete v.summons[k]; changed=true; }   // 不認得的、被英雄佔走的格子：先拿掉，下面再補
  }
  summonGroups(v).forEach(g=>{
    g.placed.slice(g.allowed).forEach(p=>{ delete v.summons[p.key]; changed=true; });
    const have=new Set(g.placed.slice(0, g.allowed).map(p=>p.api));
    for(let n=Math.min(g.placed.length, g.allowed); n<g.allowed; n++){
      const s=g.members.find(m=>!have.has(m.apiName)), key=nextEmptyBoardKey(v);
      if(!s || !key) break;
      v.summons[key]=s.apiName; have.add(s.apiName); changed=true;
    }
  });
  if(!Object.keys(v.summons).length){ delete v.summons; }
  return changed;
}

function summonAvatar(s){
  const wrap=document.createElement('div');
  wrap.className='unit-avatar summon-avatar';
  wrap.title=s.name;
  if(s.file){ const img=document.createElement('img'); img.src=s.file; img.alt=s.name; img.draggable=false; wrap.appendChild(img); }
  else wrap.textContent=s.name.slice(0,2);
  return wrap;
}

/* board.js 畫格子時呼叫：這格有召喚物（而且沒有英雄）就畫上去；只能拖到別格 */
function renderSummonInHex(hex, v, key){
  const api=(v.summons||{})[key], s=SUMMON_BY_API[api];
  if(!s) return;
  hex.classList.add('filled','summon');
  hex.appendChild(summonAvatar(s));
  hex.draggable=true;
  hex.ondragstart=(e)=>{
    e.dataTransfer.setData('text/plain', JSON.stringify({type:'summon', id:api, fromKey:key}));
    e.dataTransfer.effectAllowed='copyMove';
    setCleanDragImage(e, hex);
  };
}

/* 召喚物拖到某格：空格就移過去；另一個召喚物或英雄就互換位置（英雄連裝備一起搬） */
function dropSummonAt(v, data, key){
  if(!SUMMON_BY_API[data.id] || data.fromKey==null || data.fromKey===key || !v.summons) return;
  const there=v.summons[key], champ=v.cells[key];
  delete v.summons[data.fromKey];
  if(champ){ v.cells[data.fromKey]=champ; delete v.cells[key]; }
  else if(there) v.summons[data.fromKey]=there;
  v.summons[key]=data.id;
  save(); renderAll();
}
