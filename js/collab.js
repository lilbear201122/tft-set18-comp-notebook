"use strict";
/* ---------------- 合作羈絆（Collab） ----------------
   每局從一份組合清單（js/collab-data.js，照規則版本號分開存）隨機選一組英雄獲得合作，索娜本身就有。
   英雄資料把 Collab 寫死在某幾隻身上是錯的，所以一律忽略，改看站位版本的 v.collab（那組英雄 id 陣列；沒有＝只算索娜）。
   「某隻英雄在某站位版本有沒有合作」全專案只問 championTraits(champ, v)。
   清單空的、或 TRAITS 沒有 Collab（新季沒有這個羈絆）時，按鈕自己藏起來。
   清單和 COLLAB_INNATE 存的是遊戲內部名稱（兩頁共用），這頁的盤面用筆記本 id，換算只在 collabIds()。
   英雄筆記頁的同一套規則在 js/notes/collab.js。 */
function collabEnabled(){
  return TRAITS.some(t=>t.name_en===COLLAB) && Object.keys(COLLAB_COMBOS_BY_VERSION||{}).length>0;
}
function versionKeyParts(k){ return String(k||'').split('.').map(n=>parseInt(n,10)||0); }
function compareVersionKeys(a,b){
  const x=versionKeyParts(a), y=versionKeyParts(b);
  for(let i=0;i<Math.max(x.length,y.length);i++){ const d=(x[i]||0)-(y[i]||0); if(d) return d; }
  return 0;
}
/* 筆記本版本 → 用哪一版的組合清單：同版號；沒有就用不超過它的最新一版；都沒有就用最新的 */
function collabListKey(rulesVersion){
  const keys=Object.keys(COLLAB_COMBOS_BY_VERSION||{}).sort(compareVersionKeys);
  if(!keys.length) return null;
  if(keys.includes(rulesVersion)) return rulesVersion;
  const older=keys.filter(k=>compareVersionKeys(k, rulesVersion)<=0);
  return older.length ? older[older.length-1] : keys[keys.length-1];
}
function collabCombos(){
  const k=collabListKey(activeVersion().rulesVersion);
  return k ? COLLAB_COMBOS_BY_VERSION[k].combos.map(collabIds) : [];
}

/* ---- 按鈕與選單 ---- */
/* 合作列（2026-11-26，取代原本標題旁的「合作」按鈕）：羈絆欄標題下面一條，列出這組合作的英雄（不含本身就有的索娜）。
   盤面上有的亮＋橘框，沒上場的變暗、點了直接放上棋盤；點其他地方打開合作選單（換組合、看筆記）。
   沒選組合時也照樣佔同樣高度（虛線框「選擇合作組合」），版面不跳；6 隻也塞得下（頭像會縮）。 */
const collabBtn=document.getElementById('collabStrip');
const collabPop=document.getElementById('collabPop');
let collabQuery='', collabOnlyBoard=true;

function sameCombo(a,b){ return a.length===b.length && a.every(id=>b.includes(id)); }
function champById(id){ return CHAMPIONS.find(c=>c.id===id); }
function boardChampIds(v){ return new Set(Object.values(v.cells||{}).map(cd=>cd.champ)); }

function renderCollabBtn(){
  if(!collabEnabled()){ collabBtn.hidden=true; collabPop.hidden=true; return; }
  collabBtn.hidden=false;
  const v=activeVariation();
  const set=Array.isArray(v.collab) && v.collab.length>0;
  collabBtn.classList.toggle('on', set);
  collabBtn.title=set ? '點這裡換合作組合、看這組的筆記；點沒上場的英雄直接放上棋盤' : '';
  collabBtn.innerHTML='';
  const icon=document.createElement('img'); icon.className='cs-icon'; icon.alt='合作'; icon.draggable=false;
  const ct=TRAITS.find(t=>t.name_en===COLLAB); icon.src=(ct&&ct.variants&&ct.variants.gold)||(ct&&ct.file)||'';
  collabBtn.appendChild(icon);
  if(!set){
    const ph=document.createElement('span'); ph.className='cs-empty'; ph.textContent='選擇合作組合';
    collabBtn.appendChild(ph); return;
  }
  const onBoard=boardChampIds(v);
  const innate=new Set(collabIds(COLLAB_INNATE||[]));
  v.collab.filter(id=>!innate.has(id)).map(champById).filter(Boolean).sort((a,b)=>a.cost-b.cost).forEach(c=>{
    const img=document.createElement('img'); img.className='cs-u'+(onBoard.has(c.id)?' on':''); img.src=c.file; img.alt=c.name; img.draggable=false;
    img.style.setProperty('--cc', COST_COLORS[c.cost]);
    if(c.apiName) img.dataset.unit=c.apiName;   // 滑鼠資訊卡
    if(!onBoard.has(c.id)) img.onclick=(e)=>{ e.stopPropagation(); closeCollabPop(); selectedItem=null; placeChampionNext(c.id); };
    collabBtn.appendChild(img);
  });
}

function collabRow(members, onBoard, selected, tag){
  const row=document.createElement('button');
  row.type='button';
  row.className='collab-row'+(selected?' selected':'');
  const faces=document.createElement('span'); faces.className='collab-faces';
  members.map(champById).filter(Boolean).sort((a,b)=>a.cost-b.cost).forEach(c=>{
    const img=document.createElement('img');
    img.src=c.file; img.alt=c.name; img.draggable=false;
    img.style.borderColor=COST_COLORS[c.cost];
    if(!onBoard.has(c.id)) img.className='off';
    if(c.apiName) img.dataset.unit=c.apiName;   // 滑鼠資訊卡
    faces.appendChild(img);
  });
  row.appendChild(faces);
  const n=document.createElement('span'); n.className='collab-n';
  n.textContent=tag || members.filter(id=>onBoard.has(id)).length;
  row.appendChild(n);
  return row;
}

function setCollab(members){
  const v=activeVariation();
  if(members) v.collab=members.slice(); else delete v.collab;
  save();
  closeCollabPop();
  renderCollabBtn(); renderTraits(); renderPalette();
}

function renderCollabList(){
  const v=activeVariation();
  const onBoard=boardChampIds(v);
  const list=collabPop.querySelector('.collab-list');
  list.innerHTML='';
  const q=collabQuery.trim().toLowerCase();
  const cur=Array.isArray(v.collab) ? v.collab : null;
  const combos=collabCombos();

  // 沒有「不設定」選項：再點一次已選的那組就取消
  if(cur && !combos.some(c=>sameCombo(c,cur))){
    const r=collabRow(cur, onBoard, true, '舊組合');
    r.onclick=()=>setCollab(null);
    list.appendChild(r);
  }
  const shown=combos
    .map(c=>({c, hit:c.filter(id=>onBoard.has(id)).length}))
    .filter(({c,hit})=>!collabOnlyBoard || !onBoard.size || hit>0)
    .filter(({c})=>!q || c.some(id=>{ const ch=champById(id); return ch && (ch.name.toLowerCase().includes(q) || (ch.name_en||'').toLowerCase().includes(q) || (typeof aliasHit==='function' && aliasHit(ch.apiName, q))); }))
    .sort((a,b)=>b.hit-a.hit);
  shown.forEach(({c})=>{
    const r=collabRow(c, onBoard, cur && sameCombo(c,cur));
    r.onclick=()=>setCollab(cur && sameCombo(c,cur) ? null : c);
    list.appendChild(r);
  });
  if(!shown.length){
    const e=document.createElement('div'); e.className='empty-note'; e.textContent='沒有符合的組合';
    list.appendChild(e);
  }
}

function openCollabPop(){
  collabPop.innerHTML='';
  const bar=document.createElement('div'); bar.className='collab-bar';
  const input=document.createElement('input');
  input.type='search'; input.placeholder='英雄名'; input.value=collabQuery;
  input.oninput=()=>{ collabQuery=input.value; renderCollabList(); };
  const chip=document.createElement('button');
  chip.type='button'; chip.className='chip'+(collabOnlyBoard?' on':''); chip.textContent='盤面有的';
  chip.onclick=()=>{ collabOnlyBoard=!collabOnlyBoard; chip.classList.toggle('on', collabOnlyBoard); renderCollabList(); };
  bar.append(input, chip);
  const list=document.createElement('div'); list.className='collab-list';
  const noteBox=collabNoteBox(activeVariation());
  collabPop.append(...(noteBox?[noteBox]:[]), bar, list);
  collabPop.hidden=false;
  collabBtn.setAttribute('aria-expanded','true');
  renderCollabList();
  input.focus();
}
/* 選了組合時，選單最上面放這組在英雄筆記寫的筆記（唯讀），「到英雄筆記寫」開 notes.html#combo=<key>。
   key 跟英雄筆記頁一樣：成員的遊戲內部名稱排序後用 + 串（js/notes/collab.js 的 collabKey）。 */
let collabNotesCache=null;
function collabNoteBox(v){
  if(!Array.isArray(v.collab) || !v.collab.length) return null;
  const key=v.collab.map(id=>(champById(id)||{}).apiName).filter(Boolean).sort().join('+');
  const box=document.createElement('div'); box.className='collab-note';
  const head=document.createElement('div'); head.className='collab-note-head';
  const t=document.createElement('b'); t.textContent='這組的筆記';
  const a=document.createElement('a'); a.href='notes.html#combo='+encodeURIComponent(key); a.textContent='到英雄筆記寫 ›';
  head.append(t, a);
  const body=document.createElement('div'); body.className='collab-note-body';
  box.append(head, body);
  const fill=notes=>{
    const text=((((notes||{}).collab||{})[key])||{}).text||'';
    body.textContent=text || '還沒寫';
    body.classList.toggle('empty', !text);
  };
  if(collabNotesCache) fill(collabNotesCache); else body.textContent='讀取中…';
  fetch('/api/store/unitnotes',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{ collabNotesCache=j&&j.data; fill(collabNotesCache); })
    .catch(()=>{ if(!collabNotesCache) body.textContent='讀不到英雄筆記'; });
  return box;
}
function closeCollabPop(){
  collabPop.hidden=true;
  collabBtn.setAttribute('aria-expanded','false');
}
collabBtn.onclick=(e)=>{ e.stopPropagation(); collabPop.hidden ? openCollabPop() : closeCollabPop(); };
collabBtn.onkeydown=(e)=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); collabBtn.click(); } };
document.addEventListener('click', (e)=>{ if(!collabPop.hidden && !collabPop.contains(e.target) && !collabBtn.contains(e.target)) closeCollabPop(); });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape' && !collabPop.hidden) closeCollabPop(); });
