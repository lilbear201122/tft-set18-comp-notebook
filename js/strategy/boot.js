"use strict";
/* ---------- wiring ---------- */
document.getElementById('versionPill').onclick=e=>{ e.stopPropagation(); versionWrap.classList.toggle('open'); };
document.addEventListener('click',e=>{ if(!versionWrap.contains(e.target)) closeVersionMenu(); });
document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeVersionMenu(); });

document.getElementById('q').oninput=e=>{ filter.q=e.target.value; renderCards(); };
document.getElementById('sortSel').onchange=e=>{ filter.sort=e.target.value; renderCards(); };
document.getElementById('clearFilter').onclick=()=>{
  filter.q=''; filter.status=null; filter.tags.clear(); filter.augs.clear();
  document.getElementById('q').value=''; render();
};
document.getElementById('addCard').onclick=()=>{
  const c={id:uid(),title:'',body:'',tags:[...filter.tags],augs:[...filter.augs],status:0,updated:today(),carried:false};
  ver().cards.unshift(c); editingId=c.id; render();
};

document.getElementById('exportBtn').onclick=()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'});
  const a=el('a',{href:URL.createObjectURL(blob),download:'strategy-存檔.json'});
  document.body.append(a); a.click(); a.remove();
};
const importFile=document.getElementById('importFile');
document.getElementById('importBtn').onclick=()=>importFile.click();
importFile.onchange=()=>{
  const f=importFile.files[0]; if(!f) return;
  f.text().then(t=>{
    const s=JSON.parse(t);
    if(!s||!Array.isArray(s.versions)) throw new Error('格式不對');
    try{localStorage.setItem(KEY,JSON.stringify(s));}catch(e){} state=load();
    editingId=null; render();
  }).catch(()=>alert('匯入失敗：不是這個頁面匯出的存檔'));
  importFile.value='';
};

/* 種子卡片：strategy-seed.json 裡的卡片（id 以 seed- 開頭）會在載入時補進去，
   已經存在或使用者刪過的不會再補。這是讓 Claude 能直接新增卡片的管道。 */
function applySeed(seed){
  if(!seed||!Array.isArray(seed.cards)) return;
  state.removedSeed=state.removedSeed||[];
  let changed=false;
  seed.cards.forEach(sc=>{
    if(state.removedSeed.includes(sc.id)) return;
    const old=state.versions.flatMap(v=>v.cards).find(c=>c.id===sc.id);
    if(old){
      /* 種子檔改過才同步內容：比的是「這張卡上次同步到的種子日期」(seedSynced)，不是卡片自己的修改日期，
         不然使用者改過卡片之後，重新整理就會被種子檔蓋回去。狀態與你之後的修改不動。 */
      if(old.seedSynced===undefined){ old.seedSynced=sc.updated||''; changed=true; return; }
      if((sc.updated||'')>old.seedSynced){
        old.title=sc.title; old.body=sc.body;
        if(sc.tags) old.tags=sc.tags;
        if(sc.augs) old.augs=sc.augs;
        old.seedSynced=sc.updated; old.updated=sc.updated; changed=true;
      }
      return;
    }
    const v=state.versions.find(v=>v.name===sc.version||v.name.startsWith(sc.version+' '))||ver();
    const {version,...card}=sc;
    v.cards.unshift({tags:[],augs:[],status:0,carried:false,...card,seedSynced:sc.updated||''});
    changed=true;
  });
  if(changed){ save(); render(); }
}
const hadLocal=!!localStorage.getItem(KEY);   // 只有瀏覽器自己存過才拿來建立資料檔
render();
/* 分頁（策略紀錄／分級／機制）由頂端列切換，網址的 # 決定目前是哪一個 */
function tabFromHash(){ const h=location.hash.slice(1); return h==='tier'||h==='mech'?h:'strategy'; }
function syncBar(t){ document.querySelectorAll('.tft-bar nav a[data-tab]').forEach(a=>a.classList.toggle('on',a.dataset.tab===t)); }
addEventListener('hashchange',()=>{ const t=tabFromHash(); showTab(t); syncBar(t); });
{ const t=tabFromHash(); showTab(t); syncBar(t); }
storeLoad().then(st=>{
  if(st && st.data){            // 有資料檔：以檔案為準
    try{localStorage.setItem(KEY,JSON.stringify(st.data));}catch(e){}
    state=load(); editingId=null; render();
  }else if(st && st.missing && hadLocal){   // 還沒有資料檔：用目前瀏覽器裡的內容建立
    storeSend(false);
  }
}).then(loadNbBook).then(()=>{
  if(linkVersions()) save();
  editingId=null; render();
}).then(()=>fetch('strategy-seed.json',{cache:'no-store'})).then(r=>r.json()).then(applySeed).catch(()=>{});
