"use strict";
/* ---------------- composition / variation bar ---------------- */
/* 拖曳組法改排序：拖到另一個組法的左半邊＝放它前面，右半邊＝放它後面 */
let draggingVarId=null;
const VAR_PER_PAGE=7;
let varPage=0, varPageComp=null, lastVarClick={id:null, t:0};
function wireVariationDrag(chip, comp, v){
  chip.draggable=true;
  chip.ondragstart=(e)=>{
    draggingVarId=v.id;
    e.dataTransfer.setData('application/x-variation', v.id);
    e.dataTransfer.effectAllowed='copyMove';
    chip.classList.add('dragging');
  };
  chip.ondragend=()=>{ draggingVarId=null; document.querySelectorAll('.var-chip').forEach(c=>c.classList.remove('dragging','drop-before','drop-after')); };
  chip.ondragover=(e)=>{
    if(!draggingVarId || draggingVarId===v.id) return;
    e.preventDefault(); e.dataTransfer.dropEffect=dragEffectFor(e);
    const r=chip.getBoundingClientRect(), before=e.clientX<r.left+r.width/2;
    chip.classList.toggle('drop-before',before); chip.classList.toggle('drop-after',!before);
  };
  chip.ondragleave=()=>chip.classList.remove('drop-before','drop-after');
  chip.ondrop=(e)=>{
    if(!draggingVarId || draggingVarId===v.id) return;
    e.preventDefault();
    const r=chip.getBoundingClientRect(), before=e.clientX<r.left+r.width/2;
    const moving=comp.variations.find(x=>x.id===draggingVarId);
    if(!moving) return;
    comp.variations=comp.variations.filter(x=>x.id!==moving.id);
    const at=comp.variations.findIndex(x=>x.id===v.id);
    comp.variations.splice(before?at:at+1,0,moving);
    draggingVarId=null;
    save(); renderAll();
  };
}
function startVariationRename(v, chip, nm){
  chip.draggable=false;   // 改名時要能用滑鼠選取文字，不能同時被當成拖曳
  const input=document.createElement('input');
  input.className='var-chip-edit';
  input.value=v.name;
  chip.replaceChild(input, nm);
  input.focus(); input.select();
  const commit=()=>{
    const val=input.value.trim();
    if(val) v.name=val;
    save(); renderAll();
  };
  input.onblur=commit;
  input.onkeydown=(ke)=>{
    if(ke.key==='Enter'){ ke.preventDefault(); commit(); }
    else if(ke.key==='Escape'){ ke.preventDefault(); renderAll(); }
  };
  input.onclick=(ce)=>ce.stopPropagation();
}
/* 分數都照字面意義打：上限/下限是分數越高越好（1-5）；經濟要求/強化裝備依賴度/熱門度是分數越高越差（越貴/越依賴/越熱門），
   範圍縮成 1-3（細分到 1-5 太難拿捏），invert:true 的維度算分時系統會自動用 (max+1-分數) 反過來算，不用使用者自己換算。
   強化裝備依賴度多一個 X 選項，直接跳過 1-3 分級，代表「要特定強化才成立、太看運氣」。 */
const COMP_RATING_DIMS=[
  {key:'ceiling', label:'上限', weight:4.5, max:5, invert:false, lowHint:'普通', highHint:'版本最強'},
  {key:'floor', label:'下限', weight:4.5, max:5, invert:false, lowHint:'缺牌就崩', highHint:'缺牌也撐得住',
   /* 相對標準：跟「筆記裡收錄的其他陣容」比，不是跟理想名次比。滑過分數按鈕/標籤會顯示（完整說明見 評分標準.md） */
   levels:[
    '沒成型就是墊底（純賭）',
    '比多數陣容脆，缺關鍵牌就崩',
    '一般，缺了核心就只能吃分',
    '比多數陣容穩，有替代打法或能轉型',
    '這版最穩的一兩套，缺關鍵牌/裝備也能撐',
   ]},
  {key:'popularity', label:'熱門度', weight:0.3125, max:3, invert:true, lowHint:'冷門', highHint:'熱門常被搶'},
  {key:'economy', label:'經濟要求', weight:0.375, max:3, invert:true, lowHint:'便宜', highHint:'要三星5費/頂裝'},
  {key:'augmentDep', label:'強化裝備依賴度', weight:0.3125, max:3, invert:true, hasX:true, lowHint:'不挑', highHint:'有點挑'},
];
const COMP_TIER_ORDER={S:0, A:1, B:2, C:3, X:4};
function favorableScore(dim, raw){
  return dim.invert ? (dim.max+1-raw) : raw;
}
function computeCompTier(comp){
  const r=comp.rating||{};
  if(COMP_RATING_DIMS.some(d=>!r[d.key])) return null; // not fully rated yet
  if(r.augmentDep==='X') return 'X'; // needs a specific rare augment -- too lucky-dependent to rank normally
  const totalWeight=COMP_RATING_DIMS.reduce((s,d)=>s+d.weight,0);
  const weightedFrac=COMP_RATING_DIMS.reduce((s,d)=>{
    const fav=favorableScore(d,r[d.key]);
    const frac=(fav-1)/(d.max-1); // normalize each dimension's own scale to 0..1 before weighting
    return s+frac*d.weight;
  },0);
  const avg=1+4*(weightedFrac/totalWeight); // rescale back to a 1..5 display range, 5=most favorable
  if(avg>=3.75) return 'S';
  if(avg>=3.25) return 'A';
  if(avg>=2.5) return 'B';
  return 'C';
}
function renderCompBar(){
  const wrap=document.getElementById('compSelectWrap');
  wrap.innerHTML='<select id="compSelect"></select>';
  const select=document.getElementById('compSelect');
  const ver=activeVersion();
  const sorted=[...ver.compositions].sort((a,b)=>{
    const ta=computeCompTier(a), tb=computeCompTier(b);
    const ra=ta!=null?COMP_TIER_ORDER[ta]:99;
    const rb=tb!=null?COMP_TIER_ORDER[tb]:99;
    return ra-rb;
  });
  sorted.forEach(c=>{
    const opt=document.createElement('option');
    const t=computeCompTier(c);
    opt.value=c.id; opt.textContent=(t?'【'+t+'】':'')+c.name;
    if(c.id===ver.activeCompId) opt.selected=true;
    select.appendChild(opt);
  });
  select.onchange=(e)=>{
    ver.activeCompId=e.target.value;
    selectedItem=null;
    save(); renderAll();
  };

  const comp=activeComp();
  const tier=computeCompTier(comp);
  const badge=document.getElementById('compTierBadge');
  badge.className='comp-tier-badge'+(tier?' tier-'+tier:'');
  badge.textContent=tier||'未評分';

  /* 組法列（2026-11-27 使用者改）：一頁最多 7 個，多的用最後面的翻頁鈕換頁（不左右捲）；
     點一下切換、點兩下改名（拿掉 ✎）；✕ 只放在選中的那個。頁數只記在這個分頁（不存檔），預設是選中那個所在的頁。 */
  const row=document.getElementById('variationRow');
  row.innerHTML='';
  const pages=Math.max(1, Math.ceil(comp.variations.length/VAR_PER_PAGE));
  const activeIdx=Math.max(0, comp.variations.findIndex(v=>v.id===comp.activeVariationId));
  if(varPageComp!==comp.id || varPage>=pages){ varPageComp=comp.id; varPage=Math.floor(activeIdx/VAR_PER_PAGE); }
  comp.variations.slice(varPage*VAR_PER_PAGE, (varPage+1)*VAR_PER_PAGE).forEach(v=>{
    const chip=document.createElement('div');
    chip.className='var-chip'+(v.id===comp.activeVariationId?' active':'');
    chip.dataset.varId=v.id;
    wireVariationDrag(chip, comp, v);
    const nm=document.createElement('span'); nm.className='name'; nm.textContent=v.name;
    nm.title=v.name;
    nm.onclick=()=>{
      const now=Date.now(), dbl=lastVarClick.id===v.id && now-lastVarClick.t<400;   // 自己判斷雙擊：第一下切換會重畫，瀏覽器的 dblclick 會跟丟
      lastVarClick={id:v.id, t:now};
      if(dbl){ startVariationRename(v, chip, nm); return; }
      if(comp.activeVariationId===v.id) return;
      comp.activeVariationId=v.id; save(); renderAll();
    };
    chip.appendChild(nm);
    if(v.id===pendingVariationEdit){
      pendingVariationEdit=null;
      startVariationRename(v, chip, nm);
    }
    if(comp.variations.length>1 && v.id===comp.activeVariationId){
      const x=document.createElement('span'); x.className='x'; x.textContent='✕';
      x.onclick=(e)=>{
        e.stopPropagation();
        comp.variations=comp.variations.filter(vv=>vv.id!==v.id);
        if(comp.activeVariationId===v.id) comp.activeVariationId=comp.variations[0].id;
        save(); renderAll();
      };
      chip.appendChild(x);
    }
    row.appendChild(chip);
  });
  const add=document.createElement('div');
  add.className='var-chip add';
  add.textContent='＋ 新增組法';
  add.title='會複製第一個組法的站位當作起點，方便修改';
  add.onclick=()=>{
    const base=comp.variations[0];
    const nv={
      id:uid('v'), name:'組法 '+(comp.variations.length+1),
      cells: base ? JSON.parse(JSON.stringify(base.cells)) : {},
      bench: base ? JSON.parse(JSON.stringify(base.bench)) : {},
      notes: base ? (base.notes||'') : '',
      ...(base && base.summons ? {summons: {...base.summons}} : {}),   // 召喚物、合作組合也一起帶（2026-11-27）
      ...(base && Array.isArray(base.collab) ? {collab: base.collab.slice()} : {}),
    };
    comp.variations.push(nv);
    comp.activeVariationId=nv.id;
    varPage=Math.floor((comp.variations.length-1)/VAR_PER_PAGE);   // 跳到新組法那一頁
    pendingVariationEdit=nv.id;
    save(); renderAll();
  };
  if(pages>1){   // 翻頁鈕：下一頁，最後一頁再按回第一頁
    const pg=document.createElement('div');
    pg.className='var-chip var-page';
    pg.textContent=(varPage+1)+'/'+pages+' ›';
    pg.onclick=()=>{ varPage=(varPage+1)%pages; renderCompBar(); };
    row.appendChild(pg);
  }
  row.appendChild(add);
}
