"use strict";
/* ---------------- palette: units/items ----------------
   單位：每個費用一個直欄（3 排高、往右長），6 欄並排放進第二排固定的 200px，不用在框裡上下捲。
   排不下（螢幕窄）才自動多一排，那時框內才會捲（fitUnitPalette）。
   搜尋比對中文名、英文名、羈絆（中英）；不符合的調暗不藏，第一個符合的框起來，Enter 放上它。
   「/」跳到搜尋框（跟英雄筆記頁一樣），Esc 清掉搜尋。 */
let paletteFirstMatch=null;
function unitMatches(c, q){
  if(!q) return true;
  const hay=[c.name, c.name_en, ...(c.traits||[]), ...(c.traits_en||[])].filter(Boolean).map(x=>x.toLowerCase());
  return hay.some(x=>x.includes(q)) || (typeof aliasHit==='function' && aliasHit(c.apiName, q));   // 俗稱（js/aliases.js）
}
// 同名不同卡（兩隻阿卡莉）在名字後面補第一個羈絆
const DUP_UNIT_NAMES=new Set(CHAMPIONS.map(c=>c.name).filter((n,i,a)=>a.indexOf(n)!==i));
function unitLabel(c){ return DUP_UNIT_NAMES.has(c.name) ? c.name+'（'+(c.traits||[])[0]+'）' : c.name; }
/* 單位、道具圖示跟著第二排的空間放大到剛好填滿（2026-11-27 使用者：底下空一塊）。
   單位：試 3～6 排、每排從大到小試大小，取寬高都放得下的最大圖示（排數多→欄數少→圖示可以更大）。
   道具：照樣從大到小試，第一個高度放得下的就用。都放不下才照原本的做法（31px、加排數，框內捲）。 */
function fitUnitPalette(){
  const wrap=document.getElementById('unitPalette'), box=wrap.parentElement;
  if(!wrap.offsetParent || !box.clientWidth) return;   // 選擇器沒顯示（資訊模式／道具），切換時再算
  const key=box.clientWidth+'x'+box.clientHeight+':'+wrap.querySelectorAll('.unit-swatch').length;
  if(wrap.dataset.fit===key) return;   // 空間和頭像數都沒變就不重算（renderAll 很常被叫）
  wrap.dataset.fit=key;
  let best=null;
  for(let r=3; r<=6; r++){
    wrap.style.setProperty('--rows', r);
    for(let sw=60; sw>=31; sw--){
      wrap.style.setProperty('--sw', sw+'px');
      if(box.scrollWidth<=box.clientWidth && box.scrollHeight<=box.clientHeight){ if(!best||sw>best.sw) best={r,sw}; break; }
    }
  }
  if(best){ wrap.style.setProperty('--rows', best.r); wrap.style.setProperty('--sw', best.sw+'px'); return; }
  wrap.style.setProperty('--sw', '31px'); wrap.style.setProperty('--rows', 3);
  for(let r=4; r<=8 && box.scrollWidth>box.clientWidth; r++) wrap.style.setProperty('--rows', r);
}
function fitItemPalette(){
  const wrap=document.getElementById('itemPalette'), box=wrap.parentElement;
  if(!wrap.offsetParent || !box.clientWidth) return;
  const key=box.clientWidth+'x'+box.clientHeight+':'+wrap.querySelectorAll('.item-swatch').length;
  if(wrap.dataset.fit===key) return;
  wrap.dataset.fit=key;
  for(let sw=64; sw>=28; sw--){
    wrap.style.setProperty('--isw', sw+'px');
    if(box.scrollHeight<=box.clientHeight) return;
  }
}
addEventListener('resize', ()=>{ fitUnitPalette(); fitItemPalette(); });
document.addEventListener('keydown', e=>{
  const t=e.target, typing=t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.isContentEditable);
  const box=document.getElementById('paletteSearch');
  if(e.key==='/' && !typing && document.querySelector('.main-grid.mode-palette')){ e.preventDefault(); box.focus(); box.select(); return; }
  if(t!==box) return;
  if(e.key==='Enter' && paletteMode==='unit' && paletteFirstMatch){ e.preventDefault(); selectedItem=null; placeChampionNext(paletteFirstMatch.id); box.select(); }
  else if(e.key==='Escape' && box.value){ box.value=''; renderPalette(); }
});
function renderPalette(){
  const search=document.getElementById('paletteSearch').value.trim().toLowerCase();
  const unitWrap=document.getElementById('unitPalette');
  const itemWrap=document.getElementById('itemPalette');
  unitWrap.style.display = paletteMode==='unit' ? '' : 'none';
  itemWrap.style.display = paletteMode!=='unit' ? '' : 'none';   // 一般裝備、其他共用同一塊，只差列哪幾類

  unitWrap.innerHTML='';
  const costs=[...new Set(CHAMPIONS.map(c=>c.cost))].sort((a,b)=>a-b);   // 依當季實際有的費用分組（Set 19 有 7 費）
  paletteFirstMatch=null;
  for(const cost of costs){
    const champs=CHAMPIONS.filter(c=>c.cost===cost);   // 搜尋不藏人，只把不符合的調暗，位置不會跳
    const group=document.createElement('div');
    group.className='cost-group';
    group.style.setProperty('--cc', COST_COLORS[cost]);
    const label=document.createElement('div');
    label.className='glabel';
    label.style.color=COST_COLORS[cost];
    label.textContent=cost+' 費';
    group.appendChild(label);
    const sw=document.createElement('div');
    sw.className='swatches';
    champs.forEach(c=>{
      const el=document.createElement('div');
      el.className='unit-swatch';
      el.style.borderColor=COST_COLORS[cost];
      const hlTrait=championTraits(c, activeVariation()).find(t=>highlightedTraits.has(t));
      if(hlTrait){ el.classList.add('trait-lit'); el.style.setProperty('--hl-color', highlightedTraits.get(hlTrait)); }
      else if(highlightedTraits.size>0){ el.classList.add('trait-dimmed'); }
      if(search){
        if(!unitMatches(c,search)) el.classList.add('search-dimmed');
        else if(!paletteFirstMatch){ paletteFirstMatch=c; el.classList.add('search-first'); }
      }
      const img=document.createElement('img'); img.src=c.file; img.alt=unitLabel(c); img.draggable=false;
      el.appendChild(img);
      if(c.apiName) el.dataset.unit=c.apiName;   // 滑鼠資訊卡（js/hovercard.js）
      el.draggable=true;
      el.ondragstart=(e)=>{ e.dataTransfer.setData('text/plain', JSON.stringify({type:'champion', id:c.id})); e.dataTransfer.effectAllowed='copyMove'; setCleanDragImage(e, el); };
      el.onclick=()=>{
        selectedItem=null;
        placeChampionNext(c.id);
      };
      sw.appendChild(el);
    });
    group.appendChild(sw);
    unitWrap.appendChild(group);
  }

  fitUnitPalette();

  itemWrap.innerHTML='';
  const catsSeen={};
  ITEMS.filter(i=>matchesSearch(i,search)).forEach(it=>{ (catsSeen[it.cat]=catsSeen[it.cat]||[]).push(it); });
  // 分頁（2026-11-27 使用者：道具太小，拆成「一般裝備」「其他」兩頁，各自放大）
  const pageCats = paletteMode==='item' ? ['completed'] : ITEM_CATEGORY_ORDER.filter(c=>c!=='completed');
  ITEM_CATEGORY_ORDER.filter(cat=>catsSeen[cat] && pageCats.includes(cat)).forEach(cat=>{
    const items=cat==='completed' ? [...catsSeen[cat]].sort((x,y)=>itemRoleRank(x)-itemRoleRank(y)) : catsSeen[cat];   // 一般裝備：坦→AD→AP（js/data.js）
    const group=document.createElement('div');
    group.className='cost-group';
    group.style.flex=items.length+' 1 0';   // 三類並排，寬度依件數分配，換行數大致相同
    const label=document.createElement('div');
    label.className='glabel'; label.style.color='var(--cyan)';
    label.textContent=ITEM_CATEGORY_LABELS[cat]||cat;
    group.appendChild(label);
    const sw=document.createElement('div'); sw.className='swatches';
    items.forEach(it=>{
      const el=document.createElement('div');
      el.className='item-swatch'+(selectedItem===it.id?' selected':'');
      const img=document.createElement('img'); img.src=it.file; img.alt=it.name; img.draggable=false;
      el.appendChild(img);
      el.dataset.item=it.id;   // 滑鼠資訊卡（js/hovercard.js）
      el.draggable=true;
      el.ondragstart=(e)=>{ e.dataTransfer.setData('text/plain', JSON.stringify({type:'item', id:it.id})); e.dataTransfer.effectAllowed='copyMove'; setCleanDragImage(e, el); };
      sw.appendChild(el);   // 道具只用拖的（2026-11-27 使用者拿掉「點道具再點單位」和「未選取」提示）
    });
    group.appendChild(sw);
    itemWrap.appendChild(group);
  });
  fitItemPalette();
}

/* ---------------- notes ---------------- */
function wireNotesField(target, field, areaId){   // target: 陣容（共用筆記）或目前組法（組法筆記）
  const area=document.getElementById(areaId);
  if(document.activeElement!==area) area.value=target[field]||'';
  if(!NB_FEAT.edit){ area.readOnly=true; area.placeholder=''; area.oninput=null; return; }   // 唯讀（分享頁）
  area.oninput=()=>{
    target[field]=area.value;
    save();
  };
}
function renderNotes(){
  const comp=activeComp();
  wireNotesField(comp, 'sharedNotes', 'notesArea');          // 陣容層級，所有組法共用
  wireNotesField(activeVariation(comp), 'notes', 'notesArea2'); // 組法層級，隨組法切換
}
