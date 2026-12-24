"use strict";
/* ---------------- render: board ---------------- */
function hexPos(col,row){
  const x = col*HEX_W + (row%2===1 ? HEX_W/2 : 0);
  const y = row*(HEX_H*0.76);
  return {x,y};
}
function boardHeight(){
  return (BOARD_ROWS-1)*(HEX_H*0.76) + HEX_H + 10;
}

function renderBoard(){
  const board=document.getElementById('board');
  board.style.height=boardHeight()+'px';
  board.style.width=(BOARD_COLS*HEX_W+HEX_W/2+10)+'px';
  board.innerHTML='';
  const comp=activeComp(); const v=activeVariation(comp);

  for(let col=0; col<BOARD_COLS; col++){
    for(let row=0; row<BOARD_ROWS; row++){
      const key=col+'-'+row;
      const {x,y}=hexPos(col,row);
      const hex=document.createElement('div');
      hex.className='hex';
      hex.style.left=x+'px';
      hex.style.top=y+'px';
      const baseZ=BOARD_ROWS-row;
      hex.dataset.baseZ=baseZ;
      hex.style.zIndex=baseZ;

      const cellData = v.cells[key];
      if(cellData){
        hex.classList.add('filled'); hex.dataset.champ=cellData.champ;
        const champ=CHAMPIONS.find(c=>c.id===cellData.champ);
        hex.style.setProperty('--glow', COST_COLORS[champ?champ.cost:1]);
        hex.appendChild(renderUnitAvatar(cellData));
        if(NB_FEAT.edit){   // 唯讀（分享頁）不接拖放、點擊（js/mode.js）
        hex.draggable=true;
        hex.ondragstart=(e)=>{
          e.dataTransfer.setData('text/plain', JSON.stringify({type:'champion', id:cellData.champ, fromGroup:'cells', fromKey:key}));
          e.dataTransfer.effectAllowed='copyMove';
          setCleanDragImage(e, hex);
        };
        hex.ondragend=(e)=>{
          if(e.dataTransfer.dropEffect==='none'){ delete v.cells[key]; save(); renderAll(); }
        };
        }   // 右鍵＝標記選單（js/core-roles.js）
      } else if(typeof renderSummonInHex==='function') renderSummonInHex(hex, v, key);   // 召喚物（js/summons.js）；同格有英雄就不畫

      if(NB_FEAT.edit) hex.onclick=()=>onCellClick(v,'cells',key,cellData);
      if(NB_FEAT.edit) wireDropTarget(hex, (data)=>{
        if(data.type==='champion'){   // 英雄拖到召喚物的格子：從棋盤拖來就互換位置，從備戰席／選角器來的召喚物換到別的空格（syncSummons 補）
          const s=v.summons && v.summons[key];
          if(s){ delete v.summons[key]; if(data.fromGroup==='cells' && data.fromKey!==key) v.summons[data.fromKey]=s; }
          moveOrSwapChampion(v, data, 'cells', key);
        }
        else if(data.type==='summon') dropSummonAt(v, data, key);
        else if(data.type==='item') attachItemAt(cellData, data.id);
      });
      board.appendChild(hex);
    }
  }
  renderPopulation(v);
}

const EXTRA_POPULATION_COST={elder_dragon:2};
function championPopulationCost(champId){
  return EXTRA_POPULATION_COST[champId] || 1;
}

function renderPopulation(v){
  const total=Object.values(v.cells||{}).reduce((sum,cd)=>sum+championPopulationCost(cd.champ),0);
  document.getElementById('populationBadge').textContent=total+' 人口';
}

/* 棋盤上目前的英雄（不管站位）-> 隊伍規劃器代碼。裝備/星級不含在代碼裡，
   這是官方代碼格式本身的限制。棋盤讀取順序跟 renderBoard 一致（左欄由上到下、
   再換下一欄），純粹是為了穩定排序，不影響貼進遊戲後的結果。 */
function generateTeamCode(v){
  const champIds=[];
  for(let col=0; col<BOARD_COLS; col++){
    for(let row=0; row<BOARD_ROWS; row++){
      const cd=v.cells[col+'-'+row];
      if(cd) champIds.push(cd.champ);
    }
  }
  if(champIds.length===0) return {error:'棋盤是空的，先放幾隻棋子再產生代碼。'};

  let overflow=false;
  if(champIds.length>10){ overflow=true; champIds.length=10; }

  const hexParts=champIds.map(id=>{
    const champ=CHAMPIONS.find(c=>c.id===id);
    return (champ && TEAM_CODE_HEX[champ.name_en]) || '000';
  });
  while(hexParts.length<10) hexParts.push('000');

  const code='02'+hexParts.join('')+TEAM_CODE_SET_ID;
  return {code, overflow};
}

/* 棋子沒有右上角的 ✕（2026-11-28 使用者：點不到）：拿掉棋子＝點它本身；備戰席也可以右鍵，棋盤的右鍵是標記選單（js/core-roles.js）。 */
function renderUnitAvatar(cellData){
  const champ=CHAMPIONS.find(c=>c.id===cellData.champ);
  const outer=document.createElement('div');
  outer.className='unit-slot';

  const wrap=document.createElement('div');
  wrap.className='unit-avatar';
  if(champ && champ.apiName) wrap.dataset.unit=champ.apiName;   // 滑鼠資訊卡
  if(champ){
    const img=document.createElement('img');
    img.src=champ.file; img.alt=champ.name; img.draggable=false;
    wrap.appendChild(img);
  }
  outer.appendChild(wrap);

  if(cellData.items && cellData.items.length){
    const row=document.createElement('div');
    row.className='item-row';
    cellData.items.forEach((itemId,idx)=>{
      const it=ITEMS.find(i=>i.id===itemId);
      const dot=document.createElement('div');
      dot.className='item-dot';
      if(it) dot.dataset.item=it.id;   // 滑鼠資訊卡（js/hovercard.js）
      if(it){
        const img=document.createElement('img');
        img.src=it.file; img.alt=it.name; img.draggable=false;
        dot.appendChild(img);
      }
      if(NB_FEAT.edit) dot.onclick=(e)=>{
        e.stopPropagation();
        cellData.items.splice(idx,1);
        save(); renderAll();
      };
      row.appendChild(dot);
    });
    outer.appendChild(row);
  }
  return outer;
}

function placeChampionAt(v, group, key, champId){
  v[group][key] = {champ:champId, items:[]};
  save(); renderAll();
}
function nextEmptyBoardKey(v){
  for(let row=BOARD_ROWS-1; row>=0; row--){
    for(let col=0; col<BOARD_COLS; col++){
      const key=col+'-'+row;
      if(!v.cells[key] && !(v.summons||{})[key]) return key;   // 有召喚物的格子也不算空
    }
  }
  return null;
}
function nextEmptyBenchKey(v){
  for(let i=0;i<BENCH_SIZE;i++){ if(!v.bench[i]) return i; }
  return null;
}
/* 點英雄上場：依定位（CHAMPIONS 的 role，MetaTFT 的 Magic Tank…）挑排。
   坦克／戰士 → 前排（最上排，靠敵人）往後找；其他（法師、射手、刺客、特殊）→ 最後排往前找。
   同一排從左往右填；整個棋盤滿了才放備戰席。 */
function isFrontRole(champ){ return /Tank|Fighter/.test((champ&&champ.role)||''); }
function nextEmptyBoardKeyFor(v, champ){
  if(!champ || !champ.role) return nextEmptyBoardKey(v);
  const rows=[...Array(BOARD_ROWS).keys()];          // 0 = 最上排（前排）
  if(!isFrontRole(champ)) rows.reverse();
  for(const row of rows){
    for(let col=0; col<BOARD_COLS; col++){
      const key=col+'-'+row;
      if(!v.cells[key] && !(v.summons||{})[key]) return key;
    }
  }
  return null;
}
function placeChampionNext(champId){
  const comp=activeComp(); const v=activeVariation(comp);
  const boardKey=nextEmptyBoardKeyFor(v, CHAMPIONS.find(c=>c.id===champId));
  if(boardKey){ placeChampionAt(v, 'cells', boardKey, champId); return; }
  const benchKey=nextEmptyBenchKey(v);
  if(benchKey!=null){ placeChampionAt(v, 'bench', benchKey, champId); }
}
/* 同一隻身上可以帶兩件一樣的裝（例如兩把無盡之刃），遊戲本來就允許，2026-11-28 解開。
   只有紋章和神器還是不能重複：遊戲裡同一個紋章不會疊、神器每局每件唯一。 */
const ITEM_NO_DUPLICATE=['emblem','artifact'];
function attachItemAt(existing, itemId){
  if(!existing) return;
  existing.items = existing.items||[];
  if(existing.items.length>=3) return;
  const it=ITEMS.find(i=>i.id===itemId);
  if(it && ITEM_NO_DUPLICATE.includes(it.cat) && existing.items.includes(itemId)) return;
  existing.items.push(itemId);
  save(); renderAll();
}

function onCellClick(v, group, key, existing){
  if(selectedItem){
    attachItemAt(existing, selectedItem);
    return;
  }
  if(existing){
    delete v[group][key];
    save(); renderAll();
  }
}

function readDragPayload(e){
  try{ return JSON.parse(e.dataTransfer.getData('text/plain')||'{}'); }
  catch(err){ return {}; }
}
function setCleanDragImage(e, container){
  const img = container.querySelector('img');
  if(img){
    e.dataTransfer.setDragImage(img, img.offsetWidth/2, img.offsetHeight/2);
  }
}
/* 拖放效果：來源一律允許 copyMove，放下時照 Ctrl 有沒有按著回 copy／move。
   原本只允許 move：Windows 上 Ctrl 被按著（或卡鍵）時系統把拖曳當成「複製」，跟 move 對不上 → 整個放不下、只看到游標旁一個小方框。
   保險用（11-26 朋友回報拖不動，最後是瀏覽器卡住、重開就好，見 LESSONS）。程式不分複製或移動，放下後一律照「移動」處理。 */
function dragEffectFor(e){ return (e.ctrlKey || e.metaKey) ? 'copy' : 'move'; }
function wireDropTarget(el, onDrop){
  const restoreZ=()=>{ el.style.zIndex = el.dataset.baseZ || ''; };
  el.ondragover=(e)=>{ e.preventDefault(); e.dataTransfer.dropEffect=dragEffectFor(e); el.classList.add('drag-over'); el.style.zIndex=50; };
  el.ondragleave=()=>{ el.classList.remove('drag-over'); restoreZ(); };
  el.ondrop=(e)=>{
    e.preventDefault();
    el.classList.remove('drag-over');
    restoreZ();
    const data=readDragPayload(e);
    afterDragEnds(()=>onDrop(data));
  };
}
/* 放下後等拖曳整個結束才改資料、重畫（2026-11-28，棋子又間歇拖不動）。
   原本在 drop 當下就 renderAll，被拖的那格（備戰席、棋盤格）還在拖曳中就被整個換掉，
   Chrome 收不到它的 dragend，拖曳狀態沒收乾淨，之後偶爾整頁都拖不起來，要重開瀏覽器才好（最可能的原因，還沒親眼重現卡住，見 LESSONS 11-26 那條）。
   備戰席最常中：從備戰席拖上棋盤，來源那格每次都會被重畫掉。
   做法：頁面內開始的拖曳，放下的動作排到 dragend 之後才做；dragend 沒來的話 1 秒後照做，不會吃掉動作。
   從頁面外拖進來的東西（沒有 dragstart）照舊立刻處理。 */
let dndActive=false, dndQueued=null, dndTimer=null;
function flushDrop(){
  dndActive=false; clearTimeout(dndTimer);
  const fn=dndQueued; dndQueued=null;
  if(fn) fn();
}
function afterDragEnds(fn){
  if(!dndActive){ fn(); return; }
  dndQueued=fn;
  clearTimeout(dndTimer); dndTimer=setTimeout(flushDrop, 1000);
}
document.addEventListener('dragstart', ()=>{ dndActive=true; dndQueued=null; }, true);
document.addEventListener('dragend', flushDrop, true);
function clearDragSource(v, data, destGroup, destKey){
  if(!data.fromGroup) return;
  if(data.fromGroup===destGroup && data.fromKey===destKey) return;
  if(data.fromGroup==='bench') delete v.bench[data.fromKey];
  else delete v.cells[data.fromKey];
}

/* Dropping a champion onto an occupied cell/bench slot swaps the two (when dragged
   from elsewhere on the board/bench); dropping a fresh palette pick still replaces,
   since there's no prior spot to swap back into. */
function moveOrSwapChampion(v, data, destGroup, destKey){
  if(data.fromGroup===destGroup && data.fromKey===destKey) return;

  const sourceCell = data.fromGroup ? v[data.fromGroup][data.fromKey] : null;
  const carriedItems = (sourceCell && sourceCell.items) || [];
  const destOccupant = v[destGroup][destKey];

  if(destOccupant && data.fromGroup){
    // both sides occupied -- swap, carrying each side's items along with it
    v[data.fromGroup][data.fromKey]=destOccupant;
  } else if(data.fromGroup){
    clearDragSource(v, data, destGroup, destKey);
  }
  v[destGroup][destKey]={champ:data.id, items:carriedItems};
  save(); renderAll();
}

function renderBench(){
  const bench=document.getElementById('bench');
  bench.innerHTML='';
  const comp=activeComp(); const v=activeVariation(comp);
  v.bench = v.bench || {};
  for(let i=0;i<BENCH_SIZE;i++){
    const key=String(i);
    const slot=document.createElement('div');
    slot.className='bench-slot';
    const cellData = v.bench[key];
    if(cellData){
      slot.classList.add('filled');
      slot.appendChild(renderUnitAvatar(cellData));
      if(NB_FEAT.edit){
      slot.draggable=true;
      slot.ondragstart=(e)=>{
        e.dataTransfer.setData('text/plain', JSON.stringify({type:'champion', id:cellData.champ, fromGroup:'bench', fromKey:key}));
        e.dataTransfer.effectAllowed='copyMove';
        setCleanDragImage(e, slot);
      };
      slot.ondragend=(e)=>{
        if(e.dataTransfer.dropEffect==='none'){ delete v.bench[key]; save(); renderAll(); }
      };
      slot.oncontextmenu=(e)=>{ e.preventDefault(); delete v.bench[key]; save(); renderAll(); };
      }
    }
    if(NB_FEAT.edit) slot.onclick=()=>onCellClick(v,'bench',key,cellData);
    if(NB_FEAT.edit) wireDropTarget(slot, (data)=>{
      if(data.type==='champion') moveOrSwapChampion(v, data, 'bench', key);
      else if(data.type==='item') attachItemAt(cellData, data.id);
    });
    bench.appendChild(slot);
  }
}

/* ---------------- traits ---------------- */
/* 跟遊戲一樣一頁最多顯示 9 個羈絆，多的用箭頭翻頁 */
const TRAITS_PER_PAGE=9;
let traitPage=0, traitPageOwner=null, traitListH=0;
function renderTraitPager(total, pages){
  const pager=document.getElementById('traitPager');
  pager.innerHTML='';
  pager.style.display='';
  pager.style.visibility=pages>1?'':'hidden';   // 沒用到也留位置，羈絆滿了才不會突然撐高
  if(pages<=1){ const ph=document.createElement('button'); ph.type='button'; ph.className='trait-pager-btn'; ph.tabIndex=-1; ph.textContent='2+'; pager.append(ph); return; }   // 隱形的佔位鈕，高度跟真的一樣
  // 跟遊戲一樣：清單底下一顆「2+」按鈕，點一下看下一頁；最後一頁點了回第一頁
  const last=traitPage>=pages-1;
  const b=document.createElement('button'); b.type='button'; b.className='trait-pager-btn';
  b.textContent=last?'1':(traitPage+2)+'+';
  b.title=last?'回第一頁':'看下一頁（第 '+(traitPage+2)+' 頁）';
  b.onclick=()=>{ traitPage=last?0:traitPage+1; renderTraits(); };
  pager.append(b);
}
function renderTraits(){
  const comp=activeComp(); const v=activeVariation(comp);
  const counts=traitCounts(v);
  // 篩選中的羈絆在棋盤上已經沒有角色了（例如把那隻拿掉）→ 自動取消篩選，免得忘記關
  // （呼叫的地方之後都會 renderPalette，選角器會跟著更新）
  for(const t of [...highlightedTraits.keys()]) if(!counts[t]) highlightedTraits.delete(t);
  const list=document.getElementById('traitsList');
  const entries=Object.keys(counts)
    .map(nameEn=>({trait:TRAITS.find(t=>t.name_en===nameEn), count:counts[nameEn]}))
    .filter(e=>e.trait);
  if(!entries.length){
    list.innerHTML='<div class="empty-note">棋盤上還沒有單位</div>';
    renderTraitPager(0,1);
    list.style.minHeight='';
    return;
  }
  entries.forEach(e=>{ e.current=traitCurrentTier(e.trait, e.count); });
  entries.sort((a,b)=>{
    const aActive=a.current?1:0, bActive=b.current?1:0;
    if(aActive!==bActive) return bActive-aActive;
    if(aActive){
      const aIdx=a.trait.tiers.indexOf(a.current), bIdx=b.trait.tiers.indexOf(b.current);
      if(aIdx!==bIdx) return bIdx-aIdx;
    }
    return b.count-a.count;
  });

  const pages=Math.ceil(entries.length/TRAITS_PER_PAGE);
  if(traitPageOwner!==v.id){ traitPageOwner=v.id; traitPage=0; }   // 換組法回到第一頁
  traitPage=Math.min(traitPage,pages-1);
  renderTraitPager(entries.length,pages);
  list.innerHTML='';
  entries.slice(traitPage*TRAITS_PER_PAGE,(traitPage+1)*TRAITS_PER_PAGE).forEach(({trait,count,current})=>{
    const row=document.createElement('div');
    const hlColor=highlightedTraits.get(trait.name_en);
    row.className='trait-row'+(current?'':' inactive')+(hlColor?' highlighted':'');
    if(hlColor) row.style.setProperty('--hl-color', hlColor);
    row.dataset.traitName=trait.name_en;   // 滑鼠資訊卡
    if(NB_FEAT.palette) row.onclick=()=>{   // 一次只篩一個羈絆（篩選只在選角器有用，沒有選角器就不接）：點別的就換過去，點同一個就取消
      const was=highlightedTraits.has(trait.name_en);
      highlightedTraits.clear();
      if(!was) highlightedTraits.set(trait.name_en, TRAIT_HIGHLIGHT_PALETTE[0]);
      if(!was){   // 篩選只在選角器看得到：跳到「單位／道具」的單位（2026-11-27 使用者要求；切回資訊會清掉篩選，見 row2.js）
        setRow2('palette');
        if(paletteMode!=='unit') setPaletteMode('unit');
      }
      renderTraits(); renderPalette();
    };

    const countBadge=document.createElement('div');
    countBadge.className='trait-count-badge'+(current?' tier-'+current.color:'');
    countBadge.textContent=count;
    row.appendChild(countBadge);

    const icon=document.createElement('img');
    icon.className='trait-icon';
    icon.src=(trait.variants && trait.variants[current?current.color:'gray']) || trait.file;
    icon.alt=trait.name;
    row.appendChild(icon);

    const info=document.createElement('div');
    info.className='trait-info';
    const nm=document.createElement('div');
    nm.className='trait-name'; nm.textContent=trait.name;
    info.appendChild(nm);

    if(trait.tiers && trait.tiers.length>1){
      const seq=document.createElement('div');
      seq.className='trait-thresholds';
      trait.tiers.forEach((t,i)=>{
        if(i>0){ const sep=document.createElement('span'); sep.className='sep'; sep.textContent='›'; seq.appendChild(sep); }
        const isCurrent=current && t.min===current.min;
        const s=document.createElement('span');
        s.className='thr'+(isCurrent?' done tier-'+t.color:'');
        s.textContent=t.min;
        seq.appendChild(s);
      });
      info.appendChild(seq);
    } else {
      const seq=document.createElement('div');
      seq.className='trait-thresholds';
      seq.textContent=count+' / '+(trait.tiers[0]?trait.tiers[0].min:1);
      info.appendChild(seq);
    }

    row.appendChild(info);
    list.appendChild(row);
  });
  // 翻頁時維持第一頁的高度（只有這時固定）；羈絆數多寡照內容跑，不多留空白。
  // 「2+」翻頁鈕一律存在（沒用到時看不見，renderTraitPager），所以羈絆剛好滿到要翻頁時也不會突然把整排撐高（2026-11-27）。
  if(pages>1){ if(traitPage===0) traitListH=list.offsetHeight; list.style.minHeight=traitListH+'px'; } else list.style.minHeight='';
}
