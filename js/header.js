"use strict";
/* ---------------- 陣容頁頂部：版本 › 陣容 路徑（2026-11-27 使用者從三案選 A＋優化） ----------------
   起因：頂部按鈕長得都一樣、層級看不出來（清空棋盤跟匯入並排、刪除陣容一直亮紅字、「未評分」像按鈕）。
   - 路徑本身就是切換器：版本（js/versions.js 的選單）› 陣容（這裡的可搜尋選單）。新增都收在各自選單最底下；組法的 ＋ 留在組法列。
   - 每層一顆 ⋯（js/more-menu.js）：改名／複製到…／分享／刪除，順序固定、刪除在最下面。
   - 評級是陣容名旁的小色塊，點了捲到右邊「陣容評分」。
   - 右上只放整頁的「匯入」（選單：TFT Academy、連結或檔案）和「分享」；清空棋盤搬到棋盤上方（index.html）。
   - 舊按鈕 btnAcademy、btnImportShare 留著但藏起來，academy.js、share.js 的流程不動，匯入選單只是去按它們。 */
const compPickWrap=document.getElementById('compPickWrap');
let compQuery='';

/* 陣容選單：搜尋（陣容名，加上盤面英雄中英文和俗稱）＋照評級分組，最底下「＋ 新增陣容」 */
function compMatches(c, q){
  if(!q) return true;
  if(c.name.toLowerCase().includes(q)) return true;
  return c.variations.some(v=>Object.values(v.cells||{}).some(cd=>{
    const ch=CHAMPIONS.find(x=>x.id===cd.champ);
    return ch && (ch.name.toLowerCase().includes(q) || (ch.name_en||'').toLowerCase().includes(q) || (typeof aliasHit==='function' && aliasHit(ch.apiName, q)));
  }));
}
function tierChip(t){
  const s=document.createElement('span'); s.className='tier-chip'+(t?' tier-'+t:' none'); s.textContent=t||'–';
  return s;
}
function renderCompList(){
  const ver=activeVersion(), list=document.getElementById('compList');
  const q=compQuery.trim().toLowerCase();
  list.replaceChildren();
  const groups={};
  ver.compositions.filter(c=>compMatches(c, q)).forEach(c=>{ const t=computeCompTier(c)||'未評分'; (groups[t]=groups[t]||[]).push(c); });
  Object.keys(groups).sort((a,b)=>(COMP_TIER_ORDER[a]??99)-(COMP_TIER_ORDER[b]??99)).forEach(t=>{
    const h=document.createElement('div'); h.className='copy-menu-head'; h.textContent=t; list.appendChild(h);
    groups[t].forEach(c=>{
      const r=document.createElement('div'); r.className='version-item comp-item'+(c.id===ver.activeCompId?' active':'');
      const nm=document.createElement('span'); nm.className='nm'; nm.textContent=c.name;
      const ct=document.createElement('span'); ct.className='count'; ct.textContent=c.variations.length+' 個組法';
      r.append(tierChip(computeCompTier(c)), nm, ct);
      r.onclick=(e)=>{ e.stopPropagation(); compPickWrap.classList.remove('open'); if(c.id===ver.activeCompId) return; ver.activeCompId=c.id; selectedItem=null; save(); renderAll(); };
      list.appendChild(r);
    });
  });
  if(!list.children.length){ const e=document.createElement('div'); e.className='empty-note'; e.textContent='沒有符合的陣容'; list.appendChild(e); }
}
function openCompMenu(){
  const menu=document.getElementById('compMenu');
  menu.replaceChildren();
  const input=document.createElement('input'); input.type='search'; input.placeholder='搜尋陣容（名字、英雄中英文）'; input.value=compQuery;
  input.oninput=()=>{ compQuery=input.value; renderCompList(); };
  input.onclick=(e)=>e.stopPropagation();
  const list=document.createElement('div'); list.id='compList'; list.className='comp-list';
  const add=document.createElement('div'); add.className='version-item add-item'; add.textContent='＋ 新增陣容';
  add.onclick=(e)=>{ e.stopPropagation(); compPickWrap.classList.remove('open'); newComp(); };
  menu.append(input, list, add);
  renderCompList();
  compPickWrap.classList.add('open');
  input.focus();
}
document.getElementById('compPick').onclick=(e)=>{
  e.stopPropagation();
  if(compPickWrap.classList.contains('open')){ compPickWrap.classList.remove('open'); return; }
  closeMoreMenus(); openCompMenu();
};
document.addEventListener('click', (e)=>{ if(!compPickWrap.contains(e.target)) compPickWrap.classList.remove('open'); });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') compPickWrap.classList.remove('open'); });

/* 路徑上的陣容名和評級色塊（renderCompBar 每次重畫時叫） */
function renderCompPicker(){
  const comp=activeComp(), t=computeCompTier(comp);
  document.getElementById('compName').textContent=comp.name;
  const chip=document.getElementById('compTierBadge');
  chip.className='tier-chip'+(t?' tier-'+t:' none');
  chip.textContent=t||'–';
}
document.getElementById('compTierBadge').onclick=()=>{
  const r=document.getElementById('compRating');
  const box=r && (r.closest('.side-panel')||r);
  if(box){ box.scrollIntoView({behavior:'smooth', block:'center'}); box.classList.add('flash'); setTimeout(()=>box.classList.remove('flash'), 1200); }
};

/* ---- 三層的 ⋯ ---- */
const canShare=()=>typeof window.openShare==='function';
function versionMore(){
  const cur=activeVersion();
  return [
    {label:cur.rulesVersion?'✎ 補描述':'✎ 改名', fn:startVersionRename},
    {label:'⧉ 複製成新版本', fn:()=>newVersion(false)},
    {label:'↑ 匯出成檔案', fn:()=>openShare('ver'), hidden:!canShare()},
    {label:'🗑 刪除版本', fn:deleteVersion, danger:true, hidden:state.versions.length<=1 || !!cur.rulesVersion},
  ];
}
function compMore(){
  const cur=activeVersion();
  return [
    {label:'✎ 改名', fn:startCompRename},
    {label:'⧉ 複製到…', sub:()=>[
      {label:'這裡（複製一份）', fn:()=>copyCompTo(cur)},
      ...state.versions.filter(v=>v!==cur).map(v=>({label:versionName(v), count:v.compositions.length+' 個陣容', fn:()=>copyCompTo(v)})),
    ]},
    {label:'↑ 分享連結', fn:()=>openShare('comp'), hidden:!canShare()},
    {label:'🗑 刪除陣容', fn:deleteComp, danger:true, hidden:cur.compositions.length<=1},
  ];
}
document.getElementById('verMoreSlot').replaceWith(Object.assign(moreMenu('這個版本：改名、複製、匯出、刪除', versionMore), {id:'verMore'}));
document.getElementById('compMoreSlot').replaceWith(Object.assign(moreMenu('這個陣容：改名、複製到、分享、刪除', compMore), {id:'compMore'}));

/* ---- 匯入選單：TFT Academy、連結或檔案（去按原本藏起來的按鈕） ---- */
(function(){
  const wrap=document.getElementById('importWrap'), menu=document.getElementById('importMenu');
  const item=(label, id)=>{
    const r=document.createElement('div'); r.className='version-item'; r.textContent=label;
    r.onclick=(e)=>{ e.stopPropagation(); wrap.classList.remove('open'); document.getElementById(id).click(); };
    return r;
  };
  document.getElementById('btnImportMenu').onclick=(e)=>{
    e.stopPropagation();
    const items=[item('從 TFT Academy 匯入陣容', 'btnAcademy')];
    if(!document.getElementById('btnImportShare').hidden || canShare()) items.push(item('貼上連結或選擇檔案', 'btnImportShare'));
    menu.replaceChildren(...items);
    wrap.classList.toggle('open');
  };
  document.addEventListener('click', (e)=>{ if(!wrap.contains(e.target)) wrap.classList.remove('open'); });
})();
