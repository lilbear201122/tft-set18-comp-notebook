"use strict";
/* ---------------- 版本（一本筆記）：名字自由填（2026-11-27 使用者改） ----------------
   原本筆記本版本跟資料庫規則版本一對一（version.rulesVersion）：資料庫多一版就自動多一本、名字就是版本號，「＋ 新版本」也會順便在資料庫新增規則。
   使用者 11-27：別幫大家預設遊戲版本號，想怎麼取名就怎麼取（社群互相拿別人的筆記本時，同一個改版會有好幾本）；跟資料庫的連結之後再處理。
   現在：不自動新增、「＋ 新版本」不碰資料庫、名字整個可以改。舊版本身上的 rulesVersion 留著不顯示（合作組合清單和資料庫 links.py 還在用），
   新版本存 rulesVersion:null（null 不是 undefined：state.js 的舊存檔轉換只處理 undefined，才不會把「19.3 xx」這種名字又拆成版本號）。 */
const natKey=v=>(v||'').split(/(\d+)/).map(x=>/^\d+$/.test(x)?+x:x);
function natCmp(a,b){
  const x=natKey(a), y=natKey(b);
  for(let i=0;i<Math.max(x.length,y.length);i++){
    if(x[i]===y[i]) continue;
    if(x[i]===undefined) return -1; if(y[i]===undefined) return 1;
    return x[i]<y[i]?-1:1;
  }
  return 0;
}
function versionName(ver){ return ver.name || ((ver.rulesVersion||'')+(ver.note?' '+ver.note:'')) || '未命名'; }
/* 空白陣容／空白版本（新增陣容、新版本選「空白」共用）：版本裡至少要有一個陣容，畫面才有東西可選 */
function blankComposition(n){
  const v={id:uid('v'), name:'標準站位', cells:{}, bench:{}, notes:''};
  return {id:uid('comp'), name:'新陣容 '+n, rating:{}, augmentTiers:{}, activeVariationId:v.id, variations:[v]};
}
function emptyVersion(nv){
  const c=blankComposition(1);
  nv.compositions=[c]; nv.activeCompId=c.id; nv.folders=[];
  return nv;
}
async function versionsSync(){}   // 不再跟資料庫規則版本自動同步（2026-11-27），boot.js 還會叫它，留空
let pendingVersionRename=false;
const versionWrap=document.getElementById('versionWrap');
function closeVersionMenu(){ versionWrap.classList.remove('open'); }
function renderVersionBar(){
  const cur=activeVersion();
  const pill=document.getElementById('versionPill');
  pill.textContent=versionName(cur)+' ▾';
  pill.style.display='';
  const oldInput=versionWrap.querySelector('.version-name-edit');
  if(oldInput) oldInput.remove();

  const menu=document.getElementById('versionMenu');
  menu.innerHTML='';
  // oldest first, newest at the bottom
  state.versions.forEach(ver=>{
    const row=document.createElement('div');
    row.className='version-item'+(ver===cur?' active':'');
    const nm=document.createElement('span'); nm.textContent=versionName(ver);
    const ct=document.createElement('span'); ct.className='count'; ct.textContent=ver.compositions.length+' 個陣容';
    row.append(nm, ct);
    if(state.versions.length>1){   // 刪除：滑過那一列才出現的 ✕（版本沒有 ⋯，2026-11-27）
      const x=document.createElement('span'); x.className='ver-x'; x.textContent='✕'; x.title='刪除這個版本';
      x.onclick=(e)=>{ e.stopPropagation(); closeVersionMenu(); deleteVersion(ver); };
      row.append(x);
    }
    if(NB_FEAT.edit) wireVersionDrag(row, ver);
    row.onclick=()=>{
      closeVersionMenu();
      if(ver===cur) return;
      state.activeVersionId=ver.id;
      selectedItem=null;
      save(); renderAll();
    };
    menu.appendChild(row);
  });
  const actions=document.createElement('div'); actions.className='version-actions';
  const mk=(label, cls, title, fn)=>{
    const b=document.createElement('button'); b.type='button'; b.className='btn small '+cls;
    b.textContent=label; if(title) b.title=title;
    b.onclick=(e)=>{ e.stopPropagation(); closeVersionMenu(); fn(); };
    actions.appendChild(b);
  };
  // ＋ 新版本 → 這一排換成「複製目前版本／空白版本」兩個選項（2026-11-27 使用者要求，原本一律複製）
  const pick=document.createElement('button'); pick.type='button'; pick.className='btn small primary'; pick.textContent='＋ 新版本';
  pick.onclick=(e)=>{
    e.stopPropagation(); actions.innerHTML='';
    mk('複製目前版本','primary','複製目前版本的所有陣容（含組法、評分、筆記、強化分級），舊版本原封不動保留', ()=>newVersion(false));
    mk('空白版本','','從一個空的陣容開始', ()=>newVersion(true));
  };
  actions.appendChild(pick);   // 改名、刪除在路徑旁的 ⋯（js/header.js）
  menu.appendChild(actions);

  if(pendingVersionRename){ pendingVersionRename=false; startVersionRename(); }
}
/* 拖曳版本改排序（2026-12-16 使用者：想排自己的版本號）：拖到另一列的上半＝放它前面，下半＝放它後面。
   順序就是 state.versions 陣列的順序，存檔照常存；策略紀錄的版本選單本來就照筆記本的順序列，不用另外改。
   跟組法排序（js/comps.js wireVariationDrag）同一套；放下後等 dragend 才改資料、重畫（afterDragEnds，見 LESSONS 拖曳卡住那條）。 */
let draggingVerId=null;
function wireVersionDrag(row, ver){
  row.draggable=true;
  const clear=()=>versionWrap.querySelectorAll('.version-item').forEach(r=>r.classList.remove('dragging','drop-before','drop-after'));
  const isBefore=(e)=>{ const r=row.getBoundingClientRect(); return e.clientY<r.top+r.height/2; };
  row.ondragstart=(e)=>{
    e.stopPropagation();
    draggingVerId=ver.id;
    e.dataTransfer.setData('application/x-version', ver.id);
    e.dataTransfer.effectAllowed='move';
    row.classList.add('dragging');
  };
  row.ondragend=()=>{ draggingVerId=null; clear(); };
  row.ondragover=(e)=>{
    if(!draggingVerId || draggingVerId===ver.id) return;
    e.preventDefault(); e.dataTransfer.dropEffect='move';
    const b=isBefore(e);
    row.classList.toggle('drop-before',b); row.classList.toggle('drop-after',!b);
  };
  row.ondragleave=()=>row.classList.remove('drop-before','drop-after');
  row.ondrop=(e)=>{
    if(!draggingVerId || draggingVerId===ver.id) return;
    e.preventDefault(); e.stopPropagation();
    const b=isBefore(e), movingId=draggingVerId;
    draggingVerId=null;
    afterDragEnds(()=>{
      const moving=state.versions.find(x=>x.id===movingId);
      if(!moving) return;
      state.versions=state.versions.filter(x=>x!==moving);
      const at=state.versions.indexOf(ver);
      state.versions.splice(b?at:at+1, 0, moving);
      save(); renderAll();   // 選單維持開著（versionWrap 的 open 沒拿掉），可以連續排
    });
  };
}
function startVersionRename(){
  const ver=activeVersion();
  const pill=document.getElementById('versionPill');
  const input=document.createElement('input');
  input.className='version-name-edit crumb-edit ver';
  input.value=versionName(ver);
  pill.style.display='none';
  versionWrap.insertBefore(input, pill);
  makeInlineEdit(input);
  input.focus(); input.select();
  let done=false;
  const commit=()=>{
    if(done) return; done=true;
    const val=input.value.trim();
    if(val) ver.name=val;
    save(); renderAll();
  };
  input.onblur=commit;
  input.onkeydown=(ke)=>{
    if(ke.key==='Enter'){ ke.preventDefault(); commit(); }
    else if(ke.key==='Escape'){ ke.preventDefault(); done=true; renderAll(); }
  };
}
async function newVersion(blank){
  const nv=cloneVersion(activeVersion());   // js/clone.js：整份深拷貝，舊版本原封不動
  if(blank) emptyVersion(nv);
  nv.rulesVersion=null; delete nv.note;
  nv.name=uniqueName('新版本', state.versions.map(versionName));
  state.versions.push(nv);
  state.activeVersionId=nv.id;
  pendingVersionRename=true;
  save(); renderAll();
}
function deleteVersion(ver){
  if(state.versions.length<=1) return;
  ver=ver||activeVersion();
  if(!confirm('確定要刪除版本「'+versionName(ver)+'」以及裡面全部 '+ver.compositions.length+' 個陣容嗎？')) return;
  const wasActive=ver===activeVersion();
  state.versions=state.versions.filter(v=>v!==ver);
  if(wasActive) state.activeVersionId=state.versions[state.versions.length-1].id;
  selectedItem=null;
  save(); renderAll();
}
// 版本標籤的點一下／點兩下在 js/header.js（dblRename 在那邊定義，這個檔比它早載入）
document.addEventListener('click', (e)=>{ if(!versionWrap.contains(e.target)) closeVersionMenu(); });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') closeVersionMenu(); });

/* ---------------- 陣容「複製到…」（2026-11-27） ----------------
   起因：朋友用 TFT Academy 匯入後，陣容在「TFT Academy」版本，想放進自己的版本整理。
   選單第一行「這裡（複製一份）」＝同一個版本再複製一份（三層的「複製到…」都這樣排）。入口是路徑旁陣容的 ⋯（js/header.js）。
   複製用 clone.js 的 cloneComp：整份深拷貝、id 全部重產、拿掉 comp.source（Academy 再匯入不會蓋到複製出去的那份）；同名加（2）。 */
function copyCompTo(ver){
  const c=addCompTo(ver, cloneComp(activeComp()));
  if(ver===activeVersion()) ver.activeCompId=c.id;
  save(); renderAll();
}
/* 「複製到…」選單的一行（組法的複製選單也用） */
function copyMenuRow(label, count, onPick){
  const row=document.createElement('div'); row.className='version-item';
  const nm=document.createElement('span'); nm.textContent=label;
  row.append(nm);
  if(count){ const ct=document.createElement('span'); ct.className='count'; ct.textContent=count; row.append(ct); }
  row.onclick=(ev)=>{ ev.stopPropagation(); onPick(); };
  return row;
}
