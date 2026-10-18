"use strict";
/* ---------------- version pill: each version holds its own full set of compositions ----------------
   筆記本版本跟資料庫規則版本一對一（version.rulesVersion，例如 "18.4"）：規則那邊新增一版，載入時這裡會自動跟著新增
   （versionsSync）；這裡按「＋ 新版本」也會同時在規則那邊新增。名稱 = 規則版本號 + 自己補的描述（version.note）。
   沒連上伺服器時不連動，版本照舊獨立運作。 */
const RULES_SET=18;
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
function cloneVersionFor(rv){
  const linked=state.versions.filter(v=>v.rulesVersion).sort((a,b)=>natCmp(a.rulesVersion,b.rulesVersion));
  const base=linked.length?linked[linked.length-1]:activeVersion();
  const nv=JSON.parse(JSON.stringify(base));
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
  // newest first: the version you're most likely working on sits on top
  [...state.versions].reverse().forEach(ver=>{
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
  mk('＋ 新版本','primary','複製最新版本的所有陣容（含組法、評分、筆記、強化分級）成為新版本，舊版本原封不動保留；連著伺服器時，規則分類也會同時新增一版', newVersion);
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
async function newVersion(){
  if(storeOk){
    if(!confirm('會同時在資料庫的規則分類新增一版（複製目前最新的規則），筆記本也新增對應的版本。確定嗎？')) return;
    try{
      const r=await fetch('/api/versions/'+RULES_SET,{method:'POST',body:JSON.stringify({})});
      if(!r.ok) throw new Error((await r.json()).error||r.status);
      const nv=cloneVersionFor((await r.json()).created);
      state.activeVersionId=nv.id; pendingVersionRename=true; save(); renderAll();
    }catch(e){ alert('規則那邊新增失敗，筆記本沒有新增：'+e.message); }
    return;
  }
  const base=activeVersion();
  // deep copy every composition (variations, ratings, notes, augment tiers) so the old version stays untouched
  const nv=JSON.parse(JSON.stringify(base));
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
