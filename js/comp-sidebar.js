"use strict";
/* ---------------- 左側常駐陣容欄（2026-12-23 琛：像 Notion／Google 文件／Claude 那樣，左邊常駐、可收起；設計見 CLAUDE.md「左側陣容欄」） ----------------
   三種狀態：
   - 釘住（html.side-pinned）：欄固定在左邊。版本切換器、版本改名搬進欄裡；頂部的陣容名只當標題，點一下就改名（header.js 問 sidePinned）。
   - 收起：頂部恢復原本的樣子（下拉選單照舊），左上角一顆 ☰。
   - 暫時滑出（side-peek）：收起時滑鼠移到 ☰ 或左邊緣，欄浮在內容上面，移開就縮回去，不推動版面。
   視窗窄於 1480px 時棋盤、評分、羈絆三欄加上清單排不下（實測會多出橫向捲軸），☰ 一律是浮出來。
   分類夾（version.folders／comp.folderId）跟評級無關：拖曳只搬位置，評級只用列上的小色塊顯示。
   開關、哪些夾收合記在瀏覽器（個人偏好，不進存檔；雲端版的 localStorage 是記憶體，重新整理會回到預設）。header.js 的 renderCompPicker 每次重畫時叫 renderCompSide。
   載入順序：header.js 之後、boot.js 之前。分享頁（NB_FEAT.menus 關）不啟用。 */
const SIDE_KEY='tftCompSidebar';
const sideWide=matchMedia('(min-width:1480px)');
let sidePref={pinned:true, folded:{}};
try{ Object.assign(sidePref, JSON.parse(localStorage.getItem(SIDE_KEY)||'{}')); }catch(e){}
let sideQuery='', sideLastComp=null, sidePeekT=null;
const sideRoot=document.documentElement;
const sideEl=document.getElementById('compSide'), sideList=document.getElementById('sideList'), sideOpenBtn=document.getElementById('sideOpen');
const sidePinned=()=>NB_FEAT.menus && sidePref.pinned && sideWide.matches;
function sideSavePref(){ try{ localStorage.setItem(SIDE_KEY, JSON.stringify(sidePref)); }catch(e){} }

/* ---- 分類夾 ----
   資料：version.folders＝[{id,name}]，comp.folderId＝放在哪一夾（沒有、或這個版本沒有那一夾＝未分類）；先後順序就是 version.compositions 的順序。
   版本還沒有 folders 欄位（舊存檔、匯入的版本）時照現在的評級先分好夾，不用從零開始排；只做一次，之後評級再變也不會搬。 */
const SIDE_REST='未分類';
function sideSeedFolders(ver){   // 回傳有沒有動到資料
  if(Array.isArray(ver.folders)) return false;
  ver.folders=[];
  COMP_TIERS.forEach(t=>{
    const inTier=ver.compositions.filter(c=>computeCompTier(c)===t);
    if(!inTier.length) return;
    const f={id:uid('f'), name:t+' 級'};
    ver.folders.push(f); inTier.forEach(c=>{ c.folderId=f.id; });
  });
  return true;
}
/* 開頁載完存檔時一次補齊全部版本（boot.js），夾的 id 才會存下來，收合狀態才對得到 */
function sideSeedAll(){ return NB_FEAT.menus && state.versions.map(sideSeedFolders).some(Boolean); }
function sideGroups(ver){   // [{key, name, folder?, comps}]，最後一組是未分類
  sideSeedFolders(ver);   // 開頁之後才匯入的版本
  const known=new Set(ver.folders.map(f=>f.id));
  return [...ver.folders.map(f=>({key:f.id, name:f.name, folder:f, comps:ver.compositions.filter(c=>c.folderId===f.id)})),
    {key:'rest', name:SIDE_REST, comps:ver.compositions.filter(c=>!known.has(c.folderId))}];
}
/* 把陣容放進某一夾：before＝放在哪個陣容前面，沒給就放到那夾最後 */
function sideMove(ver, c, g, before){
  if(g.folder) c.folderId=g.folder.id; else delete c.folderId;
  if(before===c) return;
  const rest=ver.compositions.filter(x=>x!==c), last=g.comps.filter(x=>x!==c).pop();
  const at=before ? rest.indexOf(before) : last ? rest.indexOf(last)+1 : rest.length;
  rest.splice(at, 0, c); ver.compositions=rest;
}

/* ---- 拖曳：陣容搬位置、分類夾排順序。放下後等 dragend 才改資料重畫（board.js afterDragEnds，LESSONS 拖曳卡住那條） ---- */
let sideDrag=null;   // {comp} 或 {folder}
const sideClearMarks=()=>sideList.querySelectorAll('.drop-before,.drop-after,.drop-in').forEach(x=>x.classList.remove('drop-before','drop-after','drop-in'));
function sideDragSource(el, what){
  el.draggable=true;
  el.ondragstart=e=>{
    sideDrag=what; e.dataTransfer.setData('application/x-side', '1'); e.dataTransfer.effectAllowed='move';
    el.classList.add('dragging');
    setTimeout(()=>{ if(sideDrag) sideEl.classList.add('dnd', what.comp?'dnd-comp':'dnd-folder'); }, 0);   // 馬上改版面會讓 Chrome 取消拖曳
  };
  el.ondragend=()=>{ sideDrag=null; el.classList.remove('dragging'); sideEl.classList.remove('dnd','dnd-comp','dnd-folder'); sideClearMarks(); sideRelease(); };
}
/* mark(e)：回傳要亮的樣式，不能放就回 null；drop(cls)：放下要做的事 */
function sideDropTarget(el, mark, drop){
  el.ondragover=e=>{
    const m=sideDrag && mark(e); if(!m) return;
    e.preventDefault(); e.dataTransfer.dropEffect='move';
    if(!el.classList.contains(m)){ sideClearMarks(); el.classList.add(m); }
  };
  el.ondrop=e=>{
    const m=sideDrag && mark(e); if(!m) return;
    e.preventDefault(); const d=sideDrag;
    afterDragEnds(()=>{ drop(m, d); save(); renderAll(); });
  };
}
const sideHalf=(e, el)=>{ const r=el.getBoundingClientRect(); return e.clientY<r.top+r.height/2 ? 'drop-before' : 'drop-after'; };
/* 插入線不靠 dragleave 清（列裡面的字和色塊之間移動也會觸發，線會閃）：滑到不能放的地方才清 */
sideEl.addEventListener('dragover', e=>{
  e.stopPropagation();   // 在欄裡拖到上下緣時，不要帶著右邊整頁捲（js/save.js）
  if(!e.defaultPrevented) sideClearMarks();
});
document.addEventListener('dragover', e=>{ if(sideDrag && !sideEl.contains(e.target)) sideClearMarks(); }, true);

function sideIcon(text, title, fn){
  const b=document.createElement('button'); b.type='button'; b.className='x'; b.textContent=text; b.title=title;
  b.onclick=e=>{ e.stopPropagation(); fn(); };
  return b;
}
function sideRow(c, ver, g){
  const r=document.createElement('div');
  r.className='side-item'+(c.id===ver.activeCompId?' active':'');
  r.title=c.name; r.tabIndex=0; r.setAttribute('role','button');
  r.append(tierChip(computeCompTier(c)));
  const nm=document.createElement('span'); nm.className='nm'; nm.textContent=c.name;
  r.append(nm, coreFaces(c));
  if(ver.compositions.length>1) r.append(sideIcon('✕', '刪除這個陣容（Ctrl+Z 復原）', ()=>deleteComp(c)));
  const go=()=>{
    if(c.id===ver.activeCompId) return;
    ver.activeCompId=c.id; selectedItem=null; save(); renderAll();
  };
  r.onclick=go;
  r.onkeydown=(e)=>{ if(e.target===r && (e.key==='Enter'||e.key===' ')){ e.preventDefault(); go(); } };
  sideDragSource(r, {comp:c});
  sideDropTarget(r, e=>sideDrag.comp && sideDrag.comp!==c ? sideHalf(e, r) : null,
    (m, d)=>{ const others=g.comps.filter(x=>x!==d.comp); sideMove(ver, d.comp, g, m==='drop-before' ? c : others[others.indexOf(c)+1]); });
  return r;
}
let sideRenaming=null;   // 正在改名的分類夾 id
function sideGroupHead(g, ver, folded){
  const h=document.createElement('div'); h.className='side-group'+(folded?' folded':''); h.tabIndex=0;
  h.setAttribute('role','button'); h.setAttribute('aria-expanded', String(!folded)); h.title=folded?'展開':'收合';
  const car=document.createElement('span'); car.className='car'; car.textContent='▾';
  h.append(car);
  if(g.folder && sideRenaming===g.folder.id){
    const f=g.folder, input=document.createElement('input'); input.className='side-rename'; input.value=f.name; input.setAttribute('aria-label','分類名稱');
    let done=false;
    const finish=keep=>{ if(done) return; done=true; sideRenaming=null; const v=input.value.trim(); if(keep && v && v!==f.name){ f.name=v; save(); } renderCompSide(); };
    input.onblur=()=>finish(true);
    input.onclick=e=>e.stopPropagation();
    input.onkeydown=e=>{ e.stopPropagation(); if(e.isComposing) return; if(e.key==='Enter') finish(true); else if(e.key==='Escape') finish(false); };
    h.append(input); h.classList.add('renaming');
    return h;
  }
  else { const s=document.createElement('span'); s.className='lbl'; s.textContent=g.name; h.append(s); }
  if(g.folder){
    h.append(sideIcon('✎', '改分類名稱', ()=>{ sideRenaming=g.folder.id; renderCompSide(); }),
      sideIcon('✕', '刪除這個分類（裡面的陣容會移到「未分類」，不會刪掉）', ()=>{
        ver.folders=ver.folders.filter(f=>f!==g.folder); g.comps.forEach(c=>delete c.folderId); save(); renderAll(); }));
    sideDragSource(h, {folder:g.folder});
  }
  const toggle=()=>{ sidePref.folded[g.key]=!sidePref.folded[g.key]; sideSavePref(); renderCompSide(); };
  h.onclick=toggle;
  h.onkeydown=e=>{ if(e.target===h && (e.key==='Enter'||e.key===' ')){ e.preventDefault(); toggle(); } };
  sideDropTarget(h, e=>{
    if(sideDrag.comp) return 'drop-in';
    return g.folder && sideDrag.folder!==g.folder ? sideHalf(e, h) : null;
  }, (m, d)=>{
    if(d.comp) return sideMove(ver, d.comp, g);
    const rest=ver.folders.filter(f=>f!==d.folder);
    rest.splice(rest.indexOf(g.folder)+(m==='drop-after'?1:0), 0, d.folder); ver.folders=rest;
  });
  return h;
}
/* 滑鼠在清單上按著時先不重畫：改名框失焦會存檔重畫，按下的那一列被換掉，那一下點擊就不見了。放開後再補畫 */
let sideHeld=false, sideStale=false;
function sideRelease(){ setTimeout(()=>{ if(sideDrag) return; sideHeld=false; if(sideStale) renderCompSide(); }, 0); }
sideList.addEventListener('pointerdown', e=>{ if(e.button===0) sideHeld=true; }, true);
for(const t of ['pointerup','pointercancel']) document.addEventListener(t, ()=>{ if(sideHeld) sideRelease(); }, true);
document.addEventListener('click', ()=>{ sideHeld=false; }, true);   // 點擊已經送到了，按鈕自己的重畫可以馬上做（改名框才能立刻打字）

function renderCompSide(){
  if(!state || !NB_FEAT.menus) return;
  if(sideHeld){ sideStale=true; return; }
  if(sideRenaming && document.activeElement?.classList.contains('side-rename')) return;   // 夾名打到一半（例如視窗大小改變）不要打斷，改完會自己重畫
  sideStale=false;
  const ver=activeVersion(), q=sideQuery.trim().toLowerCase(), keep=sideList.scrollTop;
  document.getElementById('sideVerName').textContent=versionName(ver);
  const out=[]; let hit=false;
  sideGroups(ver).forEach(g=>{
    const shown=g.comps.filter(c=>compMatches(c, q));
    if(q && !shown.length) return;
    const folded=!q && !!sidePref.folded[g.key];   // 篩選時一律展開，不然找到了卻看不到
    const box=document.createElement('div'); box.className='side-sec';
    if(!g.comps.length && !g.folder) box.classList.add('only-dnd');   // 空的未分類平常不佔位置，拖曳時才出現
    box.append(sideGroupHead(g, ver, folded));
    // 收合的那組裡如果有目前這個陣容，那一列還是留著，才知道自己在哪
    shown.filter(c=>!folded || c.id===ver.activeCompId).forEach(c=>{ box.append(sideRow(c, ver, g)); hit=true; });
    out.push(box);
  });
  if(q && !hit){ const e=document.createElement('div'); e.className='side-empty'; e.textContent='沒有符合的陣容'; out.push(e); }
  sideList.replaceChildren(...out);
  if(sideRenaming){ const i=sideList.querySelector('.side-rename'); if(i){ i.focus(); i.select(); } }
  sideList.scrollTop=keep;   // 切換後清單停在原地，可以連續往下點
  if(sideLastComp!==ver.activeCompId){ sideLastComp=ver.activeCompId; const a=sideList.querySelector('.active'); if(a) a.scrollIntoView({block:'nearest'}); }
}
function sideClearFilter(){ document.getElementById('sideFilter').value=sideQuery=''; }
document.getElementById('sideNewFolder').onclick=()=>{
  sideClearFilter();   // 篩選中新的空夾不會顯示
  const ver=activeVersion(); sideSeedFolders(ver);
  const f={id:uid('f'), name:uniqueName('新分類', ver.folders.map(x=>x.name))};
  ver.folders.push(f); sideRenaming=f.id; save(); renderCompSide();
  const inp=sideList.querySelector('.side-rename'); if(inp) inp.scrollIntoView({block:'nearest'});
};

/* 版本切換器是同一個元件，釘住時搬進欄裡、收起時搬回頂部，不另外做一份 */
function sideApply(){
  const pinned=sidePinned();
  sideRoot.classList.toggle('side-pinned', pinned);
  if(pinned) sidePeek(false);
  const home=pinned ? document.getElementById('sideVer') : document.querySelector('.crumbs');
  const pen=document.getElementById('versionEdit');
  if(versionWrap.parentNode!==home){ closeVersionMenu(); home.append(versionWrap, pen); }
  document.getElementById('compPick').title=pinned ? '點一下改名' : '點一下切換陣容，點兩下改名';
  dispatchEvent(new Event('resize'));   // 組法列、第二排、選角器照新的寬度重排
}
function sideSetPinned(on){ sidePref.pinned=on; sideSavePref(); compPickWrap.classList.remove('open'); sideApply(); }
function sidePeek(on){
  clearTimeout(sidePeekT);
  sideRoot.classList.toggle('side-peek', on && !sidePinned());
}
document.getElementById('sideClose').onclick=()=>{ sidePeek(false); sideSetPinned(false); };
document.getElementById('sidePin').onclick=()=>sideSetPinned(true);
/* 滑鼠移到 ☰ 就會自動滑出，所以滑鼠點下去一律是打開；觸控和鍵盤才是開關 */
sideOpenBtn.onclick=e=>{ if(sideWide.matches) sideSetPinned(true); else sidePeek(e.pointerType==='mouse' || !sideRoot.classList.contains('side-peek')); };
/* 觸控沒有「移過去」，只認滑鼠，免得點一下同時觸發滑出和釘住 */
for(const el of [sideOpenBtn, document.getElementById('sideEdge')])
  el.addEventListener('pointerenter', e=>{ if(e.pointerType==='mouse'){ clearTimeout(sidePeekT); sidePeekT=setTimeout(()=>sidePeek(true), 120); } });
for(const el of [sideOpenBtn, document.getElementById('sideEdge'), sideEl])
  el.addEventListener('pointerleave', e=>{
    if(e.pointerType!=='mouse') return;
    clearTimeout(sidePeekT);
    sidePeekT=setTimeout(()=>{ if(!sideEl.matches(':hover') && !sideOpenBtn.matches(':hover')) sidePeek(false); }, 220);
  });
document.addEventListener('pointerdown', e=>{ if(!sideEl.contains(e.target) && !sideOpenBtn.contains(e.target)) sidePeek(false); });
sideWide.addEventListener('change', ()=>{ if(NB_FEAT.menus) sideApply(); });

const sideInput=document.getElementById('sideFilter');
sideInput.oninput=()=>{ sideQuery=sideInput.value; renderCompSide(); };
sideInput.onkeydown=e=>{ if(e.key==='Escape' && sideInput.value){ e.stopPropagation(); sideInput.value=sideQuery=''; renderCompSide(); } };
document.getElementById('sideAdd').onclick=()=>{   // 新陣容放在目前這個陣容的同一夾
  sidePeek(false); sideClearFilter();
  const f=activeComp().folderId; newComp();
  if(f){ activeComp().folderId=f; save(); renderCompSide(); }
};

/* Ctrl+\ 收起／展開（跟 Notion 同一個鍵）。認 e.code，注音輸入法下 e.key 會變 */
document.addEventListener('keydown', e=>{
  if(!NB_FEAT.menus || e.code!=='Backslash' || !(e.ctrlKey||e.metaKey) || e.altKey || e.shiftKey || e.repeat || e.isComposing) return;
  if(document.querySelector('.modal-backdrop.open')) return;
  e.preventDefault();
  if(sideWide.matches) sideSetPinned(!sidePref.pinned); else sidePeek(!sideRoot.classList.contains('side-peek'));
});
/* 滑鼠在欄上滾輪只捲清單，不帶著整頁跳段（js/section-scroll.js 掛在 window，這裡先攔下） */
sideEl.addEventListener('wheel', e=>{
  e.stopPropagation();
  const l=sideList, room=e.deltaY>0 ? l.scrollHeight-l.clientHeight-l.scrollTop : l.scrollTop;
  if(!l.contains(e.target) || room<=1) e.preventDefault();
}, {passive:false});
if(NB_FEAT.menus){ sideRoot.classList.add('has-side'); sideApply(); }
