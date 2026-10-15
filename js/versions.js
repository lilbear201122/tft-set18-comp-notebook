"use strict";
/* ---------------- version pill: each version holds its own full set of compositions ---------------- */
let pendingVersionRename=false;
const versionWrap=document.getElementById('versionWrap');
function closeVersionMenu(){ versionWrap.classList.remove('open'); }
function renderVersionBar(){
  const cur=activeVersion();
  const pill=document.getElementById('versionPill');
  pill.textContent=cur.name;
  pill.style.display='';
  const oldInput=versionWrap.querySelector('.version-name-edit');
  if(oldInput) oldInput.remove();

  const menu=document.getElementById('versionMenu');
  menu.innerHTML='';
  // newest first: the version you're most likely working on sits on top
  [...state.versions].reverse().forEach(ver=>{
    const row=document.createElement('div');
    row.className='version-item'+(ver===cur?' active':'');
    const nm=document.createElement('span'); nm.textContent=ver.name;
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
  mk('＋ 新版本','primary','複製目前這個版本的所有陣容（含組法、評分、筆記、強化分級）成為新版本，舊版本原封不動保留', newVersion);
  mk('改名','','', startVersionRename);
  if(state.versions.length>1) mk('刪除','danger ghost','刪除目前這個版本', deleteVersion);
  menu.appendChild(actions);

  if(pendingVersionRename){ pendingVersionRename=false; startVersionRename(); }
}
function startVersionRename(){
  const ver=activeVersion();
  const pill=document.getElementById('versionPill');
  const input=document.createElement('input');
  input.className='version-name-edit';
  input.value=ver.name;
  pill.style.display='none';
  versionWrap.insertBefore(input, pill);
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
function newVersion(){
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
