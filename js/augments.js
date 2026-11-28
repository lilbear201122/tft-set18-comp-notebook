"use strict";
/* ---------------- augment tier board (S/A/B/C/D, DataTFT-style) ---------------- */
const TIER_DEFS=[
  {key:'S', color:'var(--tier-s)'},
  {key:'A', color:'var(--tier-a)'},
  {key:'B', color:'var(--tier-b)'},
  {key:'C', color:'var(--tier-c)'},
  {key:'D', color:'var(--tier-d)'},
];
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
}
