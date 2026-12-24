"use strict";
/* ---------------- 主C／副C／主T／副T 標記，和帶去 MetaTFT Explorer 的按鈕（2026-12-25 琛；設計見 CLAUDE.md「主C／副C／主T／副T 標記」） ----------------
   存法：組法上的 v.roles={mc,sc,mt,st}，值是英雄 id，都選填。只認還在棋盤上的（rolesOf），拿掉棋子標記就不顯示，放回來就恢復。
   誰叫這裡：render.js 的 renderAll 叫 renderCoreRoles（畫標籤、更新 Explorer），comp-sidebar.js 的 sideRow 叫 coreFaces（主C、主T 頭像）。
   改資料（右鍵選單）只在 NB_FEAT.edit 時接；分享頁只看得到標籤和 Explorer。 */
const CORE_ROLES=[['mc','主C'],['sc','副C'],['mt','主T'],['st','副T']];
const CORE_BY_ID=new Map(CHAMPIONS.map(c=>[c.id, c]));
function rolesOf(v){
  const on=boardChampIds(v), out={};
  CORE_ROLES.forEach(([k])=>{ const id=(v.roles||{})[k]; if(id && on.has(id) && CORE_BY_ID.has(id)) out[k]=id; });
  return out;
}
/* 標上去；這隻已經是這個標記就取消。一隻只有一個標記：原本有別的，就跟目標那隻互換 */
function toggleRole(v, role, id){
  const r=rolesOf(v), old=CORE_ROLES.map(x=>x[0]).find(k=>r[k]===id), other=r[role];
  if(old) delete r[old];
  if(old!==role){ r[role]=id; if(old && other) r[old]=other; }
  if(Object.keys(r).length) v.roles=rolesOf({cells:v.cells, roles:r}); else delete v.roles;   // 欄位順序固定
  save(); renderAll();
}

/* ---- 右鍵選單 ---- */
const coreMenu=document.createElement('div');
coreMenu.className='core-menu'; coreMenu.hidden=true; coreMenu.setAttribute('role','menu');
document.body.append(coreMenu);
function closeCoreMenu(){ coreMenu.hidden=true; }
function openCoreMenu(v, id, x, y){
  const r=rolesOf(v);
  coreMenu.replaceChildren(...CORE_ROLES.map(([k,label])=>{
    const b=document.createElement('button'), on=r[k]===id;
    b.type='button'; b.textContent=label; b.classList.toggle('on', on);
    b.setAttribute('role','menuitemradio'); b.setAttribute('aria-checked', String(on));
    b.onclick=()=>{ closeCoreMenu(); toggleRole(v, k, id); };
    return b;
  }));
  coreMenu.hidden=false;
  const w=coreMenu.offsetWidth, h=coreMenu.offsetHeight;   // 右邊、下面放不下就往回收
  coreMenu.style.left=Math.max(8, Math.min(innerWidth-w-8, x+4))+'px';
  coreMenu.style.top=(y+4+h>innerHeight-8 ? Math.max(8, y-h-4) : y+4)+'px';
}
document.addEventListener('pointerdown', e=>{ if(!coreMenu.contains(e.target)) closeCoreMenu(); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeCoreMenu(); });
addEventListener('scroll', closeCoreMenu, {passive:true});

/* ---- 畫面 ---- */
function explorerUrl(v){
  const r=rolesOf(v), apis=CORE_ROLES.map(([k])=>r[k] && CORE_BY_ID.get(r[k]).apiName).filter(Boolean);
  return apis.length ? 'https://www.metatft.com/explorer?tab=units'+apis.map(a=>'&unit='+encodeURIComponent(a)+'-1').join('') : '';
}
function renderCoreRoles(){
  closeCoreMenu();
  const v=activeVariation(), r=rolesOf(v), url=explorerUrl(v), go=document.getElementById('btnExplorer');
  if(url){ go.href=url; go.removeAttribute('aria-disabled'); } else { go.removeAttribute('href'); go.setAttribute('aria-disabled','true'); }
  document.querySelectorAll('#board .hex[data-champ]').forEach(hex=>{
    const id=hex.dataset.champ, hit=CORE_ROLES.find(([k])=>r[k]===id);
    if(hit){ const t=document.createElement('span'); t.className='core-tag'; t.textContent=hit[1]; hex.append(t); }
    if(NB_FEAT.edit) hex.oncontextmenu=e=>{ e.preventDefault(); openCoreMenu(v, id, e.clientX, e.clientY); };
  });
}
/* 左側陣容欄一列右邊的兩個頭像：主C、主T（看這個陣容目前的組法） */
function coreFaces(comp){
  const v=comp.variations.find(x=>x.id===comp.activeVariationId)||comp.variations[0], r=v ? rolesOf(v) : {};
  const box=document.createElement('span'); box.className='side-core';
  [['mc','主C'],['mt','主T']].forEach(([k,label])=>{
    const c=r[k] && CORE_BY_ID.get(r[k]); if(!c) return;
    const i=document.createElement('img'); i.src=c.file; i.alt=label+' '+c.name; i.title=label+'：'+c.name; i.draggable=false; box.append(i);
  });
  return box.children.length ? box : '';
}
