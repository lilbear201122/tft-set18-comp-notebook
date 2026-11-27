"use strict";
/* ---------------- composition / variation bar ---------------- */
/* 拖曳組法改排序：拖到另一個組法的左半邊＝放它前面，右半邊＝放它後面 */
let draggingVarId=null;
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

  /* 組法列（2026-11-27 使用者從三版選 C）：分段按鈕連成一條（像分頁標籤），每格一樣寬，選中的底下一條金線；
     一頁放幾格照寬度算（每格至少 VAR_SLOT_MIN，最多 7 格），不左右捲、不換行（換行會讓下面整塊跳位置）。
     超過一頁才出現頁點和 › 翻頁鈕；＋ 是新增。點一下切換、點兩下改名；✕ 只在選中的那格（免得按錯刪錯）。拖曳排序照舊。
     頁數只記在這個分頁（不存檔），預設是選中那個所在的頁。 */
  const row=document.getElementById('variationRow');
  row.innerHTML='';
  const per=varPerPage();
  const pages=Math.max(1, Math.ceil(comp.variations.length/per));
  const activeIdx=Math.max(0, comp.variations.findIndex(v=>v.id===comp.activeVariationId));
  if(varPageComp!==comp.id || varPage>=pages){ varPageComp=comp.id; varPage=Math.floor(activeIdx/per); }
  const seg=document.createElement('div'); seg.className='var-seg';
  const shown=comp.variations.slice(varPage*per, (varPage+1)*per);
  seg.style.width=(shown.length/per*100)+'%';   // 只畫有的格子，寬度照比例，按鈕位置不動
  seg.style.gridTemplateColumns='repeat('+shown.length+', minmax(0,1fr))';
  shown.forEach(v=>{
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
      const x=document.createElement('span'); x.className='x'; x.textContent='✕'; x.title='刪除這個組法';
      x.onclick=(e)=>{
        e.stopPropagation();
        comp.variations=comp.variations.filter(vv=>vv.id!==v.id);
        if(comp.activeVariationId===v.id) comp.activeVariationId=comp.variations[0].id;
        save(); renderAll();
      };
      chip.appendChild(x);
    }
    seg.appendChild(chip);
  });
  const slot=document.createElement('div'); slot.className='var-slot'; slot.appendChild(seg);
  row.appendChild(slot);
  const tools=document.createElement('div'); tools.className='var-tools';
  if(pages>1){
    const dots=document.createElement('span'); dots.className='var-dots';
    for(let i=0;i<pages;i++){ const d=document.createElement('b'); if(i===varPage) d.className='on'; d.onclick=()=>{ varPage=i; renderCompBar(); }; dots.appendChild(d); }
    const pg=document.createElement('button'); pg.type='button'; pg.className='icon-btn'; pg.textContent='›'; pg.title='下一頁';
    pg.onclick=()=>{ varPage=(varPage+1)%pages; renderCompBar(); };   // 最後一頁再按回第一頁
    tools.append(dots, pg);
  }
  const add=document.createElement('button'); add.type='button';
  add.className='icon-btn plus'; add.textContent='＋';
  add.title='新增組法（複製目前這個組法當起點）';
  add.onclick=()=>{
    // 複製「目前選的」組法（原本固定第一個：選第三個按新增卻拿到第一個的站位，容易搞錯）。clone.js 會連召喚物、合作一起帶。
    const base=activeVariation(comp);
    const nv=base ? cloneVariation(base) : {id:uid('v'), cells:{}, bench:{}, notes:''};
    nv.name='組法 '+(comp.variations.length+1);
    addVariationTo(comp, nv);
    comp.activeVariationId=nv.id;
    varPage=Math.floor((comp.variations.length-1)/varPerPage());   // 跳到新組法那一頁
    pendingVariationEdit=nv.id;
    save(); renderAll();
  };
  tools.append(variationCopyButton(comp), add);
  row.appendChild(tools);
}
/* 組法「複製到…」（2026-11-27，三層複製的組法那層）：目前的組法複製到這個陣容／同版本其他陣容／其他版本的陣容。
   用 clone.js 的 cloneVariation（id 重產、拿掉 source、同名加（2））；原本那份不動，畫面停在原地。 */
function variationCopyButton(comp){
  const wrap=document.createElement('div'); wrap.className='version-wrap var-copy';
  const btn=document.createElement('button'); btn.type='button'; btn.className='icon-btn'; btn.textContent='⧉';
  btn.title='把目前這個組法複製到…';
  const menu=document.createElement('div'); menu.className='version-menu';
  const copyTo=(target)=>{
    wrap.classList.remove('open');
    addVariationTo(target, cloneVariation(activeVariation(comp)));
    save(); renderAll();
  };
  btn.onclick=(e)=>{
    e.stopPropagation();
    menu.replaceChildren(copyMenuRow('這裡（複製一份）', '', ()=>copyTo(comp)));
    const cur=activeVersion();
    [cur, ...state.versions.filter(v=>v!==cur)].forEach(ver=>{
      const others=ver.compositions.filter(c=>c!==comp);
      if(!others.length) return;
      const head=document.createElement('div'); head.className='copy-menu-head'; head.textContent=ver===cur?'這個版本的其他陣容':'版本 '+versionName(ver);
      menu.appendChild(head);
      others.forEach(c=>menu.appendChild(copyMenuRow(c.name, c.variations.length+' 個組法', ()=>copyTo(c))));
    });
    document.querySelectorAll('.var-copy.open').forEach(w=>{ if(w!==wrap) w.classList.remove('open'); });
    wrap.classList.toggle('open');
  };
  wrap.append(btn, menu);
  return wrap;
}
document.addEventListener('click', (e)=>{ document.querySelectorAll('.var-copy.open').forEach(w=>{ if(!w.contains(e.target)) w.classList.remove('open'); }); });
/* 一頁放幾格：組法列可用寬度（扣掉右邊按鈕）÷ 每格最小寬度，1～7 格 */
const VAR_SLOT_MIN=130, VAR_MAX_PER_PAGE=7;
function varPerPage(){
  const line=document.querySelector('.var-line'), lab=line && line.querySelector('.field-label');
  if(!line) return VAR_MAX_PER_PAGE;
  const w=line.clientWidth-(lab?lab.offsetWidth+10:0)-110;   // 110 ≈ 頁點＋›＋＋
  return Math.max(1, Math.min(VAR_MAX_PER_PAGE, Math.floor(w/VAR_SLOT_MIN)));
}
let varResizeT=null;
addEventListener('resize', ()=>{ clearTimeout(varResizeT); varResizeT=setTimeout(()=>{ if(typeof state!=='undefined' && state) renderCompBar(); }, 120); });
