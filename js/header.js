"use strict";
/* ---------------- 陣容頁頂部：版本 › 陣容 路徑（2026-11-27 使用者從三案選 A＋優化） ----------------
   起因：頂部按鈕長得都一樣、層級看不出來（清空棋盤跟匯入並排、刪除陣容一直亮紅字、「未評分」像按鈕）。
   - 路徑本身就是切換器：版本（js/versions.js 的選單）› 陣容（這裡的可搜尋選單）。版本的「＋ 新版本」在版本選單最底下；組法的 ＋ 在組法列。
   - 規則（11-27 拿掉所有 ⋯；12-03 使用者改：搜尋框被當成改名欄、雙擊不直覺、新增陣容藏在選單最底）：
     切換＝點名字開選單（陣容選單只做切換＋篩選）；新增陣容＝陣容名右邊的方形 ＋；
     改名＝名字右邊的 ✎（版本、陣容；組法是選中那格的 ✎），版本、陣容名點兩下也行（熟手捷徑，組法格不行：單擊會重畫，雙擊會跟丟）；
     刪除＝選單列上滑過出現的 ✕（組法是選中那格的 ✕）；分享、複製＝右上一顆按鈕，先選層級再選放哪。
   - 評級是陣容名左邊的小色塊（12-03 從右邊搬過來），點了讓「陣容評分」亮一下。
   - 右上只放整頁的「匯入」（選單：TFT Academy、連結或檔案）和「分享」；清空棋盤搬到棋盤上方（index.html）。
   - 舊按鈕 btnAcademy、btnImportShare 留著但藏起來，academy.js、share.js 的流程不動，匯入選單只是去按它們。 */
const compPickWrap=document.getElementById('compPickWrap');
let compQuery='';

/* 陣容選單：最上面「切換陣容　共 N 個」，篩選框（陣容名，加上盤面英雄中英文和俗稱）＋照評級分組。
   2026-12-03：新增陣容搬到頂部的 ＋；篩選框加 🔍、淡色、不自動亮框，免得被當成改名欄。 */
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
      if(ver.compositions.length>1){   // 刪除：滑過那一列才出現的 ✕（跟版本選單一樣，2026-11-27）
        const x=document.createElement('span'); x.className='ver-x'; x.textContent='✕'; x.title='刪除這個陣容';
        x.onclick=(e)=>{ e.stopPropagation(); compPickWrap.classList.remove('open'); deleteComp(c); };
        r.append(x);
      }
      r.onclick=(e)=>{ e.stopPropagation(); compPickWrap.classList.remove('open'); if(c.id===ver.activeCompId) return; ver.activeCompId=c.id; selectedItem=null; save(); renderAll(); };
      list.appendChild(r);
    });
  });
  if(!list.children.length){ const e=document.createElement('div'); e.className='empty-note'; e.textContent='沒有符合的陣容'; list.appendChild(e); }
}
function openCompMenu(){
  const menu=document.getElementById('compMenu');
  menu.replaceChildren();
  const head=document.createElement('div'); head.className='comp-menu-head';
  const ht=document.createElement('span'); ht.className='t'; ht.textContent='切換陣容';
  const hn=document.createElement('span'); hn.textContent='共 '+activeVersion().compositions.length+' 個';
  head.append(ht, hn);
  const box=document.createElement('label'); box.className='comp-filter';
  const ic=document.createElement('span'); ic.className='ic'; ic.textContent='🔍';
  const input=document.createElement('input'); input.type='search'; input.placeholder='篩選：陣容名或英雄（中英文、俗稱）'; input.value=compQuery;
  input.oninput=()=>{ compQuery=input.value; renderCompList(); };
  input.onclick=(e)=>e.stopPropagation();
  box.append(ic, input);
  box.onclick=(e)=>e.stopPropagation();
  const list=document.createElement('div'); list.id='compList'; list.className='comp-list';
  menu.append(head, box, list);
  renderCompList();
  compPickWrap.classList.add('open');
  /* 打開時捲到目前這個陣容（放在清單中間），不然選到後面的陣容每次都要自己往下找（2026-12-03 使用者） */
  const act=list.querySelector('.comp-item.active');
  if(act) list.scrollTop=act.offsetTop-list.offsetTop-(list.clientHeight-act.offsetHeight)/2;
  input.focus();
}
dblRename(document.getElementById('compPick'),
  ()=>{ if(sidePinned()){ startCompRename(); return; }   // 左側陣容欄釘住時清單就在旁邊，名字只拿來改名（js/comp-sidebar.js）
    if(compPickWrap.classList.contains('open')){ compPickWrap.classList.remove('open'); return; } closeMoreMenus(); openCompMenu(); },
  ()=>{ compPickWrap.classList.remove('open'); startCompRename(); });
document.addEventListener('click', (e)=>{ if(!compPickWrap.contains(e.target)) compPickWrap.classList.remove('open'); });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') compPickWrap.classList.remove('open'); });
/* 名字右邊的 ✎ 和方形 ＋（2026-12-03）：唯讀模式（分享頁）由 data-feat="edit" 藏起來，這裡也不接 */
if(NB_FEAT.edit){
  document.getElementById('compEdit').onclick=(e)=>{ e.stopPropagation(); compPickWrap.classList.remove('open'); startCompRename(); };
  document.getElementById('compAdd').onclick=(e)=>{ e.stopPropagation(); compPickWrap.classList.remove('open'); newComp(); };
  document.getElementById('versionEdit').onclick=(e)=>{ e.stopPropagation(); closeVersionMenu(); startVersionRename(); };
}

/* 路徑上的陣容名和評級色塊（renderCompBar 每次重畫時叫） */
function renderCompPicker(){
  const comp=activeComp(), t=computeCompTier(comp);
  document.getElementById('compName').textContent=comp.name;
  const chip=document.getElementById('compTierBadge');
  chip.className='tier-chip'+(t?' tier-'+t:'');
  chip.textContent=t||'';
  chip.hidden=!t;   // 沒評級就不顯示（虛線框看起來像按鈕又不知所云，使用者 11-27）
  renderCompSide();   // 左側陣容欄（js/comp-sidebar.js）
}
/* 點評級色塊只讓「陣容評分」那塊亮一下邊框，不捲動（2026-11-28 使用者：捲過去會把滾動停點弄亂） */
document.getElementById('compTierBadge').onclick=()=>{
  const r=document.getElementById('compRating');
  const box=r && (r.closest('.side-panel')||r);
  if(box){ box.classList.add('flash'); setTimeout(()=>box.classList.remove('flash'), 1200); }
};

/* ---- 右上「⧉ 複製」（2026-11-27 使用者：照「分享」的模式，一顆按鈕，先選層級再選放哪；拿掉所有 ⋯） ----
   這個組法 → 每個版本底下：＋ 開成新陣容／這個陣容／其他陣容；這個陣容 → 這個版本（複製一份）／其他版本。
   三層用顏色分（2026-11-28 使用者：分層太少）：版本＝綠、陣容＝藍紫、組法＝橘（跟筆記兩格「陣容共用／這個組法」同一套色），
   選單裡的版本是一條有色底的標題列，底下的陣容往內縮、左邊一條藍紫線。
   用 clone.js 的 cloneVariation／cloneComp／compFromVariation（id 重產、拿掉 source、同名加（2））；原本那份不動，畫面停在原地（複製到同一個陣容／版本時切到新的那份）。 */
let copyLevel='var';
function renderCopyMenu(){
  const menu=document.getElementById('copyMenu'), comp=activeComp(), cur=activeVersion();
  const seg=document.createElement('div'); seg.className='copy-levels';
  [['var','這個組法'],['comp','這個陣容']].forEach(([k,t])=>{
    const b=document.createElement('button'); b.type='button'; b.className='btn small lv-'+k+(copyLevel===k?' on':''); b.textContent=t;
    b.onclick=(e)=>{ e.stopPropagation(); copyLevel=k; renderCopyMenu(); };
    seg.append(b);
  });
  const rows=[seg];
  const done=()=>{ document.getElementById('copyWrap').classList.remove('open'); };
  const el=(cls, text)=>{ const x=document.createElement('span'); x.className=cls; x.textContent=text; return x; };
  /* 標題：「<色塊 組法> 婕莉 複製到」 */
  const title=(lv, word, name)=>{ const h=document.createElement('div'); h.className='copy-menu-title'; h.append(el('lv-tag lv-'+lv, word), el('copy-src', name), el('copy-to', '複製到')); return h; };
  /* 版本標題列（只是分段，不能點） */
  const verHead=(ver)=>{ const h=document.createElement('div'); h.className='copy-ver-head'; h.append(el('lv-tag lv-ver','版本'), el('copy-ver-name', versionName(ver))); if(ver===cur) h.append(el('copy-here','目前')); return h; };
  const ordered=[cur, ...state.versions.filter(x=>x!==cur)];
  if(copyLevel==='var'){
    const v=activeVariation(comp);
    rows.push(title('var','組法', v.name));
    const to=(c)=>()=>{ done(); const nv=addVariationTo(c, cloneVariation(v)); if(c===comp) comp.activeVariationId=nv.id; save(); renderAll(); };
    const asNew=(ver)=>()=>{
      done();
      const nc=addCompTo(ver, compFromVariation(comp, v));
      if(ver===cur){ ver.activeCompId=nc.id; save(); renderAll(); startCompRename(); }   // 開在目前版本就切過去、直接改名
      else { save(); renderAll(); }
    };
    ordered.forEach(ver=>{
      rows.push(verHead(ver));
      const r=copyMenuRow('＋ 開成新陣容', '只放這個組法', asNew(ver)); r.classList.add('copy-row','lv-comp','copy-new'); rows.push(r);
      const comps=ver===cur ? [comp, ...ver.compositions.filter(c=>c!==comp)] : ver.compositions;
      comps.forEach(c=>{
        const r=copyMenuRow(c===comp ? c.name+'（這個陣容）' : c.name, c.variations.length+' 個組法', to(c));
        r.classList.add('copy-row','lv-comp'); if(c===comp) r.classList.add('is-here');
        rows.push(r);
      });
    });
  }else{
    rows.push(title('comp','陣容', comp.name));
    ordered.forEach(ver=>{
      const r=copyMenuRow(ver===cur ? versionName(ver)+'（這個版本）' : versionName(ver), ver.compositions.length+' 個陣容', ()=>{ done(); copyCompTo(ver); });
      r.classList.add('copy-row','lv-ver'); if(ver===cur) r.classList.add('is-here');
      rows.push(r);
    });
  }
  menu.replaceChildren(...rows);
}
document.getElementById('btnCopy').onclick=(e)=>{
  e.stopPropagation();
  const wrap=document.getElementById('copyWrap');
  if(!wrap.classList.contains('open')){ copyLevel='var'; renderCopyMenu(); }
  wrap.classList.toggle('open');
};
document.addEventListener('click', (e)=>{ const w=document.getElementById('copyWrap'); if(!w.contains(e.target)) w.classList.remove('open'); });

/* 點兩下改名（版本、陣容；組法格 12-03 起只用 ✎）：第一下照常開選單，400ms 內第二下就關選單改名。自己判斷，因為第一下會重畫 */
function dblRename(el, onSingle, onDouble){
  let last=0;
  el.onclick=(e)=>{
    e.stopPropagation();
    const now=Date.now();
    if(now-last<400){ last=0; onDouble(); return; }
    last=now; onSingle();
  };
}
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
    if(!document.getElementById('btnImportShare').hidden || typeof window.openShare==='function') items.push(item('貼上連結或選擇檔案', 'btnImportShare'));
    menu.replaceChildren(...items);
    wrap.classList.toggle('open');
  };
  document.addEventListener('click', (e)=>{ if(!wrap.contains(e.target)) wrap.classList.remove('open'); });
})();
dblRename(document.getElementById('versionPill'), ()=>versionWrap.classList.toggle('open'), ()=>{ closeVersionMenu(); startVersionRename(); });
