"use strict";
/* ---------------- version pill: each version holds its own full set of compositions ----------------
   筆記本版本跟資料庫規則版本一對一（version.rulesVersion，例如 "18.4"）：規則那邊新增一版，載入時這裡會自動跟著新增
   （versionsSync）；這裡按「＋ 新版本」也會同時在規則那邊新增。名稱 = 規則版本號 + 自己補的描述（version.note）。
   沒連上伺服器時不連動，版本照舊獨立運作。 */
const RULES_SET=19;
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
function versionName(ver){ return ver.rulesVersion ? (ver.rulesVersion+(ver.note?' '+ver.note:'')) : ver.name; }
/* 空白陣容／空白版本（新增陣容、新版本選「空白」共用）：版本裡至少要有一個陣容，畫面才有東西可選 */
function blankComposition(n){
  const v={id:uid('v'), name:'標準站位', cells:{}, bench:{}, notes:''};
  return {id:uid('comp'), name:'新陣容 '+n, rating:{}, augmentTiers:{}, activeVariationId:v.id, variations:[v]};
}
function emptyVersion(nv){
  const c=blankComposition(1);
  nv.compositions=[c]; nv.activeCompId=c.id;
  return nv;
}
function cloneVersionFor(rv, blank){
  const linked=state.versions.filter(v=>v.rulesVersion).sort((a,b)=>natCmp(a.rulesVersion,b.rulesVersion));
  const base=blank?activeVersion():(linked.length?linked[linked.length-1]:activeVersion());
  const nv=JSON.parse(JSON.stringify(base));
  if(blank) emptyVersion(nv);
  nv.id=uid('ver'); nv.rulesVersion=rv; nv.note=''; nv.name=rv;
  state.versions.push(nv);
  state.versions.sort((a,b)=>(a.rulesVersion&&b.rulesVersion)?natCmp(a.rulesVersion,b.rulesVersion):0);
  return nv;
}
async function versionsSync(){
  if(!storeOk) return;
  try{
    const r=await fetch('/api/versions/'+RULES_SET,{cache:'no-store'});
    if(!r.ok) return;
    const have=new Set(state.versions.map(v=>v.rulesVersion));
    // 只補比現有最舊的版本新的（更舊的版本以前沒記過，不憑空複製新版本的內容過去）
    const linked=state.versions.map(v=>v.rulesVersion).filter(Boolean).sort(natCmp);
    const oldest=linked[0];
    const missing=(await r.json()).versions.filter(v=>!have.has(v)&&(!oldest||natCmp(v,oldest)>0)).sort(natCmp);
    if(!missing.length) return;
    missing.forEach(cloneVersionFor);
    save();
  }catch(e){}
}
let pendingVersionRename=false;
const versionWrap=document.getElementById('versionWrap');
function closeVersionMenu(){ versionWrap.classList.remove('open'); }
function renderVersionBar(){
  const cur=activeVersion();
  const pill=document.getElementById('versionPill');
  pill.textContent=versionName(cur);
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
  actions.appendChild(pick);
  mk(cur.rulesVersion?'補描述':'改名','','', startVersionRename);
  if(state.versions.length>1 && !cur.rulesVersion) mk('刪除','danger ghost','刪除目前這個版本', deleteVersion);
  menu.appendChild(actions);

  if(pendingVersionRename){ pendingVersionRename=false; startVersionRename(); }
}
function startVersionRename(){
  const ver=activeVersion();
  const pill=document.getElementById('versionPill');
  const input=document.createElement('input');
  input.className='version-name-edit';
  input.value=ver.rulesVersion?(ver.note||''):ver.name;
  if(ver.rulesVersion) input.placeholder='補充描述，例如 TPC 1';
  pill.style.display='none';
  versionWrap.insertBefore(input, pill);
  input.focus(); input.select();
  let done=false;
  const commit=()=>{
    if(done) return; done=true;
    const val=input.value.trim();
    if(ver.rulesVersion){ ver.note=val; ver.name=versionName(ver); }
    else if(val) ver.name=val;
    save(); renderAll();
  };
  input.onblur=commit;
  input.onkeydown=(ke)=>{
    if(ke.key==='Enter'){ ke.preventDefault(); commit(); }
    else if(ke.key==='Escape'){ ke.preventDefault(); done=true; renderAll(); }
  };
}
async function newVersion(blank){
  if(storeOk){
    if(!confirm('會同時在資料庫的規則分類新增一版（複製目前最新的規則），筆記本也新增對應的版本。確定嗎？')) return;
    try{
      const r=await fetch('/api/versions/'+RULES_SET,{method:'POST',body:JSON.stringify({})});
      if(!r.ok) throw new Error((await r.json()).error||r.status);
      const nv=cloneVersionFor((await r.json()).created, blank);
      state.activeVersionId=nv.id; pendingVersionRename=true; save(); renderAll();
    }catch(e){ alert('規則那邊新增失敗，筆記本沒有新增：'+e.message); }
    return;
  }
  const base=activeVersion();
  // deep copy every composition (variations, ratings, notes, augment tiers) so the old version stays untouched
  const nv=JSON.parse(JSON.stringify(base));
  if(blank) emptyVersion(nv);
  nv.id=uid('ver');
  nv.name='版本 '+(state.versions.length+1);
  state.versions.push(nv);
  state.activeVersionId=nv.id;
  pendingVersionRename=true;
  save(); renderAll();
}
function deleteVersion(){
  if(state.versions.length<=1) return;
  const ver=activeVersion();
  if(!confirm('確定要刪除版本「'+ver.name+'」以及裡面全部 '+ver.compositions.length+' 個陣容嗎？')) return;
  state.versions=state.versions.filter(v=>v!==ver);
  state.activeVersionId=state.versions[state.versions.length-1].id;
  selectedItem=null;
  save(); renderAll();
}
document.getElementById('versionPill').onclick=(e)=>{ e.stopPropagation(); versionWrap.classList.toggle('open'); };
document.addEventListener('click', (e)=>{ if(!versionWrap.contains(e.target)) closeVersionMenu(); });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') closeVersionMenu(); });

/* ---------------- 陣容「複製到…」另一個版本（2026-11-27） ----------------
   起因：朋友用 TFT Academy 匯入後，陣容在「TFT Academy」版本，想放進自己的版本整理。
   整份深拷貝（組法、站位、裝備、合作、召喚物、評分、增幅分級、筆記），id 全部重新產生；原本那份不動。
   拿掉 comp.source：Academy 再匯入只更新 Academy 版本裡那份，複製出去的是自己的，不會被蓋掉。 */
const copyCompWrap=document.getElementById('copyCompWrap');
function copyCompTo(ver){
  const c=JSON.parse(JSON.stringify(activeComp()));
  c.id=uid('comp'); delete c.source;
  c.variations.forEach(v=>{ const old=v.id; v.id=uid('v'); if(c.activeVariationId===old) c.activeVariationId=v.id; });
  ver.compositions.push(c);
  save(); renderAll();
  const b=document.getElementById('btnCopyComp');
  b.textContent='已複製到 '+versionName(ver); setTimeout(()=>{ b.textContent='複製到…'; }, 1500);
}
document.getElementById('btnCopyComp').onclick=(e)=>{
  e.stopPropagation();
  const menu=document.getElementById('copyCompMenu'), cur=activeVersion();
  menu.innerHTML='';
  const others=state.versions.filter(v=>v!==cur);
  if(!others.length){ const d=document.createElement('div'); d.className='version-item'; d.textContent='沒有其他版本'; menu.appendChild(d); }
  others.forEach(ver=>{
    const row=document.createElement('div'); row.className='version-item';
    const nm=document.createElement('span'); nm.textContent=versionName(ver);
    const ct=document.createElement('span'); ct.className='count'; ct.textContent=ver.compositions.length+' 個陣容';
    row.append(nm, ct);
    row.onclick=(ev)=>{ ev.stopPropagation(); copyCompWrap.classList.remove('open'); copyCompTo(ver); };
    menu.appendChild(row);
  });
  copyCompWrap.classList.toggle('open');
};
document.addEventListener('click', (e)=>{ if(!copyCompWrap.contains(e.target)) copyCompWrap.classList.remove('open'); });
