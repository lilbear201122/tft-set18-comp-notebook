"use strict";
/* ---------- version bar ---------- */
/* ---------- 版本：跟筆記本共用 ----------
   版本清單、名字、目前選哪一個都以筆記本為準；在這裡切換，筆記本也會跟著切。
   版本的新增、改名、刪除在筆記本做。 */
let nbBook=null, nbRev=null;   // 筆記本的資料（只用版本清單和目前選的版本）
async function loadNbBook(){
  nbBook=null; nbRev=null;
  if(/^https?:$/.test(location.protocol)){
    try{ const r=await fetch('/api/store/notebook',{cache:'no-store'}); if(r.ok){ const j=await r.json(); nbBook=j.data; nbRev=j.rev; } }catch(e){}
  }
  if(!nbBook){ try{ const raw=localStorage.getItem('tftCompNotebookV3'); if(raw) nbBook=JSON.parse(raw); }catch(e){} }
  return nbBook;
}
function nbVersions(){ return nbBook && Array.isArray(nbBook.versions) && nbBook.versions.length ? nbBook.versions : null; }
/* 讓策略紀錄的版本跟筆記本一一對上。回傳有沒有改動 */
function linkVersions(){
  const nv=nbVersions(); if(!nv) return false;   // 讀不到筆記本：維持原樣
  let changed=false;
  // 舊資料：策略紀錄自己的版本（id 不同）用名字對到筆記本的版本，改成同一個 id
  state.versions.forEach(sv=>{
    if(nv.some(n=>n.id===sv.id)) return;
    const hit=nv.find(n=>!state.versions.some(x=>x.id===n.id) && (n.name===sv.name || n.name.startsWith(sv.name+' ')));
    if(hit){ if(state.current===sv.id) state.current=hit.id; sv.id=hit.id; changed=true; }
  });
  let prev=null;
  nv.forEach(n=>{
    let sv=state.versions.find(v=>v.id===n.id);
    if(!sv){   // 筆記本多了新版本：複製上一版的卡片（狀態歸零、標承襲）
      const cards=prev?prev.cards.map(c=>({...c,id:uid(),tags:c.tags.slice(),augs:(c.augs||[]).slice(),status:0,carried:true})):[];
      sv={id:n.id,name:n.name,cards}; state.versions.push(sv); changed=true;
    }
    if(sv.name!==n.name){ sv.name=n.name; changed=true; }
    prev=sv;
  });
  const want=nbBook.activeVersionId;
  if(want && state.current!==want && state.versions.some(v=>v.id===want)){ state.current=want; changed=true; }
  if(!state.versions.find(v=>v.id===state.current)){ state.current=state.versions[state.versions.length-1].id; changed=true; }
  return changed;
}
async function switchVersion(id){
  state.current=id; editingId=null; filter.tags.clear(); filter.augs.clear(); save(); render();
  if(!nbBook) return;
  nbBook.activeVersionId=id;
  try{ localStorage.setItem('tftCompNotebookV3',JSON.stringify(nbBook)); }catch(e){}
  if(nbRev===null) return;
  // 筆記本的資料檔：只改「目前選哪個版本」。檔案在別處被改過（409）就重新讀一次再改，不蓋掉別的內容
  try{
    for(let i=0;i<2;i++){
      const r=await fetch('/api/store/notebook',{method:'POST',body:JSON.stringify({rev:nbRev,data:nbBook})});
      if(r.ok){ nbRev=(await r.json()).rev; return; }
      if(r.status!==409) return;
      const g=await fetch('/api/store/notebook',{cache:'no-store'}); if(!g.ok) return;
      const j=await g.json(); nbBook=j.data; nbRev=j.rev; nbBook.activeVersionId=id;
    }
  }catch(e){}
}
const versionWrap=document.getElementById('versionWrap');
function closeVersionMenu(){ versionWrap.classList.remove('open'); }
function renderVer(){
  const cur=ver();
  const pill=document.getElementById('versionPill');
  pill.textContent=cur.name; pill.style.display='';
  const menu=document.getElementById('versionMenu'); menu.textContent='';
  const nv=nbVersions();
  // 清單順序跟筆記本一樣，新的在上面；讀不到筆記本時退回只列自己的版本
  const list=(nv?nv.map(n=>state.versions.find(v=>v.id===n.id)).filter(Boolean):state.versions).slice().reverse();
  list.forEach(v=>{
    const row=el('div',{class:'version-item'+(v===cur?' active':'')},
      el('span',{text:v.name}), el('span',{class:'count',text:v.cards.length+' 張卡'}));
    row.onclick=()=>{ closeVersionMenu(); if(v!==cur) switchVersion(v.id); };
    menu.append(row);
  });
  menu.append(el('div',{class:'version-actions'},
    el('span',{class:'hint',text:'版本在筆記本新增、改名、刪除；這裡切換，筆記本也會跟著切。'})));
}

