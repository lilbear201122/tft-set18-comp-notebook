"use strict";
/* ---------------- augment tier board (S/A/B/C/D, DataTFT-style) ---------------- */
const TIER_DEFS=[
  {key:'S', color:'var(--tier-s)'},
  {key:'A', color:'var(--tier-a)'},
  {key:'B', color:'var(--tier-b)'},
  {key:'C', color:'var(--tier-c)'},
];
/* 2026-11-29 使用者：分級只留 S A B C（騰出高度，滾到底一屏塞得下）。舊存檔、舊分享連結裡的 D 一律當 C（D 本來就是最低級，併進去意思不變） */
const AUG_TIER_ALIAS={D:'C'};
const RARITY_ORDER={silver:0, gold:1, prism:2};

function augIconEl(aug){
  if(aug.file){
    const img=document.createElement('img'); img.src=aug.file; img.alt=aug.name; img.draggable=false;
    return img;
  }
  const badge=document.createElement('div');
  badge.className='aug-icon-fallback r-'+aug.rarity;
  badge.textContent=aug.name.slice(0,2);
  return badge;
}

function renderAugmentTierBoard(){
  const comp=activeComp();
  comp.augmentTiers = comp.augmentTiers || {};
  let moved=false;
  for(const [id,t] of Object.entries(comp.augmentTiers)) if(AUG_TIER_ALIAS[t]){ comp.augmentTiers[id]=AUG_TIER_ALIAS[t]; moved=true; }
  if(moved && NB_FEAT.edit) save();
  const q=document.getElementById('augmentSearch').value.trim().toLowerCase();
  const wrap=document.getElementById('augmentTierBoard');
  wrap.innerHTML='';

  // rarityFiltered drives the tier rows (S/A/B/C/D always show everything you've assigned, search shouldn't hide them);
  // visible additionally applies the text search and only drives the unranked pool below.
  // 唯讀（分享頁）：沒有銀／金／彩切換，全部稀有度一起列；也沒有「未分級」那列（2026-11-29 使用者：照原本分享頁）
  const rarityFiltered = NB_FEAT.edit ? AUGMENTS.filter(a=>a.rarity===augmentRarityFilter) : AUGMENTS;
  const visible = rarityFiltered.filter(a=>matchesSearch(a,q));

  function makeAugEl(a){
    const el=document.createElement('div');
    el.className='tier-aug';
    const rc={silver:'var(--rarity-silver)',gold:'var(--rarity-gold)',prism:'var(--rarity-prism)'}[a.rarity] || 'var(--border)';
    const nm=document.createElement('div');
    nm.className='tier-aug-name'; nm.textContent=a.name;
    // 沒圖的（2026-11-26 起只剩 5 個）也照樣是圓圖示＋名字，排版跟其他人一致；圓裡放名字前兩個字（augIconEl）
    const icon=document.createElement('div');
    icon.className='tier-aug-icon';
    icon.style.borderColor=rc;
    icon.appendChild(augIconEl(a));
    el.appendChild(icon);
    el.title=a.name;
    el.appendChild(nm);
    el.dataset.aug=a.id;   // 滑鼠資訊卡
    if(!NB_FEAT.edit) return el;
    el.draggable=true;
    el.ondragstart=(e)=>{
      e.dataTransfer.setData('text/plain', JSON.stringify({type:'augment', id:a.id}));
      e.dataTransfer.effectAllowed='copyMove';
      setCleanDragImage(e, el);
    };
    el.oncontextmenu=(e)=>{
      e.preventDefault();
      if(comp.augmentTiers[a.id]===undefined) return;
      delete comp.augmentTiers[a.id];
      save(); renderAugmentTierBoard();
    };
    return el;
  }

  function setTier(augId, tierKey){
    if(tierKey===null) delete comp.augmentTiers[augId];
    else comp.augmentTiers[augId]=tierKey;
    save(); renderAugmentTierBoard();
  }

  const board=document.createElement('div');
  board.className='tier-board';

  TIER_DEFS.forEach(def=>{
    const row=document.createElement('div');
    row.className='tier-row';
    const label=document.createElement('div');
    label.className='tier-label'; label.style.background=def.color; label.textContent=def.key;
    row.appendChild(label);
    const chips=document.createElement('div');
    chips.className='tier-chips-row';
    const augs=rarityFiltered.filter(a=>comp.augmentTiers[a.id]===def.key);
    if(!augs.length && NB_FEAT.edit){
      const e=document.createElement('span'); e.className='tier-empty-hint'; e.textContent='（空）';
      chips.appendChild(e);
    }
    augs.forEach(a=>chips.appendChild(makeAugEl(a)));
    if(NB_FEAT.edit) wireDropTarget(chips, (data)=>{ if(data.type==='augment') setTier(data.id, def.key); });
    row.appendChild(chips);
    board.appendChild(row);
  });

  if(!NB_FEAT.edit){ wrap.appendChild(board); return; }
  const unrankedRow=document.createElement('div');
  unrankedRow.className='tier-row unranked';
  const unrankedLabel=document.createElement('div');
  unrankedLabel.className='tier-label unranked'; unrankedLabel.textContent='未分級';
  unrankedRow.appendChild(unrankedLabel);
  const unrankedChips=document.createElement('div');
  unrankedChips.className='tier-chips-row';
  const unranked=visible.filter(a=>!comp.augmentTiers[a.id])
    .sort((a,b)=>(RARITY_ORDER[a.rarity]??99)-(RARITY_ORDER[b.rarity]??99));
  if(!unranked.length){
    const e=document.createElement('span'); e.className='tier-empty-hint'; e.textContent='（空）';
    unrankedChips.appendChild(e);
  }
  unranked.forEach(a=>unrankedChips.appendChild(makeAugEl(a)));
  wireDropTarget(unrankedChips, (data)=>{ if(data.type==='augment') setTier(data.id, null); });
  unrankedRow.appendChild(unrankedChips);
  board.appendChild(unrankedRow);

  wrap.appendChild(board);
  const key=augmentRarityFilter+'|'+q;   // 換稀有度、改搜尋就回第一頁；拖走一個、重畫時留在原頁
  if(key!==augPoolKey){ augPoolKey=key; augPoolPage=0; }
  pageAugPool();
}

/* ---- 未分級池翻頁（2026-11-29 使用者：金色太多，一頁最多 5 排） ----
   一排放幾個看實際排版（量第一排有幾個同高度的），所以視窗寬窄都是剛好 5 排；翻頁鈕浮在池子右下角，跟羈絆欄「2+」同一套樣式。 */
const AUG_POOL_ROWS=5;
let augPoolPage=0, augPoolKey='', augItemH=0;   // augItemH：一個海克斯的高度（量到就記住，搜尋沒結果時拿來撐池子）
function pageAugPool(){
  const row=document.querySelector('#augmentTierBoard .tier-row.unranked');
  if(!row) return;
  row.querySelector('.aug-pager')?.remove(); row.classList.remove('paged');
  const chips=row.querySelector('.tier-chips-row');
  chips.style.minHeight='';
  const items=[...row.querySelectorAll('.tier-aug')];
  items.forEach(el=>{ el.hidden=false; });
  // 池子永遠撐到 5 排高（加翻頁鈕的位置）：從池子拖一個上去少一排時，上面 S～C 四列的高度才不會跟著變（它們平分剩下的空間）
  // 搜尋沒結果（池子是空的）也要撐：2026-11-30 用注音打字時，打到一半的「ㄐㄧ」對不到任何海克斯，
  // 池子縮成一排、S～C 四列一起變高，下一個字對到了又縮回去，每打一鍵整塊上下跳（使用者：畫面狂動）。
  // 所以一個海克斯的高度量到就記住；一開始就空（全分級完）時，放一個看不見的假海克斯量。
  const gap=parseFloat(getComputedStyle(chips).rowGap)||8, pad=parseFloat(getComputedStyle(chips).paddingTop)||8;
  if(items.length) augItemH=items[0].offsetHeight;
  else if(!augItemH){
    const probe=document.createElement('div'); probe.className='tier-aug'; probe.style.visibility='hidden';
    probe.innerHTML='<div class="tier-aug-icon"><div class="aug-icon-fallback">字</div></div><div class="tier-aug-name">字</div>';
    chips.appendChild(probe); augItemH=probe.offsetHeight; probe.remove();
  }
  chips.style.boxSizing='border-box';
  chips.style.minHeight=(pad+AUG_POOL_ROWS*(augItemH+gap)-gap+30)+'px';
  if(!items.length) return;
  const top0=items[0].offsetTop, per=items.findIndex(el=>el.offsetTop!==top0);
  if(per<=0) return;                       // 一排就放得下（或還沒排版，量不到）
  const size=per*AUG_POOL_ROWS, pages=Math.ceil(items.length/size);
  if(pages<=1) return;
  augPoolPage=Math.max(0, Math.min(augPoolPage, pages-1));
  row.classList.add('paged');
  items.forEach((el,i)=>{ el.hidden=Math.floor(i/size)!==augPoolPage; });
  const pager=document.createElement('div');
  pager.className='aug-pager';
  const btn=(text, title, to)=>{
    const b=document.createElement('button');
    b.type='button'; b.className='trait-pager-btn'; b.textContent=text; b.title=title;
    b.disabled=to<0 || to>=pages;
    b.onclick=()=>{ augPoolPage=to; pageAugPool(); };
    return b;
  };
  const label=document.createElement('span');
  label.className='aug-pager-num'; label.textContent=(augPoolPage+1)+' / '+pages;
  pager.append(btn('‹','上一頁',augPoolPage-1), label, btn('›','下一頁',augPoolPage+1));
  row.appendChild(pager);
}
addEventListener('resize', pageAugPool);   // 視窗變寬變窄，一排放的個數會變
