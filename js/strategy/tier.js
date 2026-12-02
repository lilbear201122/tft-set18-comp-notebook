"use strict";
/* ---------- 分級（讀筆記本的資料；拖曳換等級會寫回筆記本）---------- */
/* 評級公式和自訂評級在 js/comp-tier.js（陣容頁同一份）。分級頁可以拖曳換等級（2026-12-03 琛），改的是筆記本存檔裡的 comp.tierOverride。 */
let notebookState=null, notebookRev=null, tierLoaded=false;
/* 點陣容卡在那一列下面展開（像 TFT Academy）：組法切換、盤面＋裝備、筆記，和「到陣容頁打開」。一次只開一個。 */
let tierOpen=null;   // {comp, variation}
function tierDetail(c){
  const vars=c.variations||[];
  const v=vars.find(x=>x.id===tierOpen.variation)||vars[0]||{cells:{}};
  const cells=Object.values(v.cells||{}).filter(x=>x.champ);
  const notes=[c.sharedNotes, v.notes].map(t=>(t||'').trim()).filter(Boolean);
  const href='index.html#comp='+encodeURIComponent(c.id)+'&var='+encodeURIComponent(v.id||'');
  return el('div',{class:'tier-detail',onclick:e=>e.stopPropagation()},
    el('div',{class:'td-head'},
      el('b',{text:c.name}),
      el('div',{class:'td-vars'}, vars.map(x=>el('button',{type:'button',class:'td-var'+(x.id===v.id?' on':''),text:x.name||'組法',
        onclick:()=>{ tierOpen={comp:c.id,variation:x.id}; renderTier(); }}))),
      el('a',{class:'td-go',href,text:'到陣容頁打開 ›'})),
    el('div',{class:'td-board'}, cells.length? cells.map(x=>el('div',{class:'td-unit'},
      el('img',{src:'assets/champions/'+x.champ+'.png',alt:x.champ,title:x.champ}),
      el('div',{class:'td-items'},(x.items||[]).map(it=>el('img',{src:'assets/items/'+it+'.png',alt:it,title:it})))))
      : el('span',{class:'hint',text:'這個組法還沒擺人'})),
    notes.length? el('div',{class:'td-notes',text:notes.join('\n\n')}) : null);
}
async function loadNotebook(){
  try{ const raw=localStorage.getItem('tftCompNotebookV3'); if(raw) notebookState=JSON.parse(raw); }catch(e){}
  if(/^https?:$/.test(location.protocol)){
    try{ const r=await fetch('/api/store/notebook',{cache:'no-store'}); if(r.ok){ const j=await r.json(); notebookState=j.data; notebookRev=j.rev; } }catch(e){}
  }
  if(!notebookState){
    try{ const r=await fetch(encodeURI('backups/tft-comp-notebook-存檔.json'),{cache:'no-store'});
      if(r.ok) notebookState=await r.json(); }catch(e){}
  }
  tierLoaded=true;
}
/* 找筆記本裡某個陣容（所有版本都找，id 不會重複） */
function findNbComp(book, id){
  const lists=Array.isArray(book.versions) ? book.versions.map(v=>v.compositions||[]) : [book.compositions||[]];
  for(const l of lists){ const c=l.find(x=>x.id===id); if(c) return c; }
  return null;
}
/* 改某個陣容的評級並存回筆記本。每次都先讀最新的檔案再改（不拿手上的舊資料去蓋，免得把別處改的版本、評分蓋掉），
   409（剛好別處也在存）就重讀再改一次。沒有伺服器（雙擊開檔）時改 localStorage。 */
let tierSaving=false;
async function saveCompTier(compId, t){
  const apply=book=>{ const c=book && findNbComp(book, compId); return c ? setCompTier(c, t) : false; };
  if(notebookRev!==null){
    tierSaving=true;
    try{
      for(let i=0;i<3;i++){
        const g=await fetch('/api/store/notebook',{cache:'no-store'}); if(!g.ok) break;
        const j=await g.json();
        if(!apply(j.data)){ notebookState=j.data; notebookRev=j.rev; break; }
        const r=await fetch('/api/store/notebook',{method:'POST',body:JSON.stringify({rev:j.rev,data:j.data})});
        if(r.ok){ notebookState=j.data; notebookRev=(await r.json()).rev; break; }
        if(r.status!==409){ alert('評級沒存進筆記本（'+r.status+'）。'); break; }
      }
    }catch(e){ alert('評級沒存進筆記本：連不到伺服器。'); }
    tierSaving=false;
  }else{
    apply(notebookState);
    try{ localStorage.setItem('tftCompNotebookV3', JSON.stringify(notebookState)); }catch(e){}
  }
  renderTier();
}
/* 拖曳：放下時只記目標，等 dragend（被拖的卡片拖完）才改資料、重畫；在 drop 裡直接重畫被拖的來源會讓 Chrome 卡在拖曳狀態（LESSONS） */
let tierDrag=null;   // {compId, from, to}
const TIER_KEYS=['S','A','B','C','X','未評分'];
function tierRowAccepts(k, comp){
  if(k==='未評分') return !suggestedCompTier(comp);   // 未評分只能當「回到建議」用，建議有等級的不能拖進來
  return true;
}
function renderTier(){
  const info=document.getElementById('tierInfo'), tbl=document.getElementById('tierTable');
  tbl.textContent='';
  if(!tierLoaded){ info.textContent='讀取中…'; return; }
  if(!notebookState){ info.textContent='讀不到筆記本的資料（要先在筆記本存過，或透過網址開啟）。'; return; }
  let comps=notebookState.compositions;
  let vname='';
  if(Array.isArray(notebookState.versions)){
    const v=notebookState.versions.find(v=>v.id===notebookState.activeVersionId)
      ||notebookState.versions[notebookState.versions.length-1];
    comps=v.compositions; vname=v.name;
  }
  info.textContent='資料來自筆記本'+(vname?'（版本：'+vname+'）':'')+'。拖曳陣容可以換等級；拖回建議那一級或按 ↺ 就照評分算。';
  const groups={S:[],A:[],B:[],C:[],X:[],'未評分':[]};
  (comps||[]).forEach(c=>{ groups[computeCompTier(c)||'未評分'].push(c); });
  const colors={S:'#ff7e83',A:'#ffbf7f',B:'#ffdf80',C:'#cccccc',X:'#d17ee0','未評分':'#5b6274'};
  Object.keys(groups).forEach(k=>{
    if(!groups[k].length && k==='未評分' && !(tierDrag && tierDrag.unrated)) return;
    const row=el('div',{class:'tier-row-c',style:'display:flex;gap:10px;border:1px solid var(--border-soft);border-radius:var(--radius);background:var(--surface);margin-bottom:8px;overflow:hidden'});
    row.ondragover=e=>{
      if(!tierDrag) return;
      const c=findNbComp(notebookState, tierDrag.compId);
      if(!c || !tierRowAccepts(k, c)) return;
      e.preventDefault(); e.dataTransfer.dropEffect='move'; row.classList.add('drag-over');
    };
    row.ondragleave=e=>{ if(!row.contains(e.relatedTarget)) row.classList.remove('drag-over'); };
    row.ondrop=e=>{ if(!tierDrag) return; e.preventDefault(); row.classList.remove('drag-over'); tierDrag.to=k; };
    row.append(el('div',{style:'flex:none;width:64px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:'+(k.length>1?'13':'24')+'px;color:#1c1300;background:'+colors[k],text:k}));
    const body=el('div',{style:'display:flex;flex-wrap:wrap;gap:8px;padding:8px;flex:1;min-height:56px;align-items:flex-start'});
    groups[k].forEach(c=>{
      const v=(c.variations||[]).find(v=>v.id===c.activeVariationId)||(c.variations||[])[0]||{cells:{}};
      const champs=Object.values(v.cells||{}).map(x=>x.champ).filter(Boolean);
      const open=tierOpen && tierOpen.comp===c.id;
      const sug=suggestedCompTier(c), diff=compTierDiffers(c);
      const box=el('div',{class:'tier-card'+(open?' open':''),title:'點一下展開；拖到別的等級可以換評級',onclick:()=>{ tierOpen=open?null:{comp:c.id,variation:v.id}; renderTier(); },
        style:'position:relative;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius);padding:6px 8px;min-width:120px;cursor:pointer'},
        el('div',{style:'font-weight:700;margin-bottom:4px;display:flex;align-items:center;gap:6px'},
          el('span',{text:c.name}),
          diff ? el('span',{class:'tier-sug',title:'照評分算是 '+sug},'建議',el('i',{text:sug})) : null),
        diff ? el('button',{type:'button',class:'tier-back',title:'回到建議 '+sug,text:'↺',
          onclick:e=>{ e.stopPropagation(); saveCompTier(c.id, null); }}) : null,
        el('div',{style:'display:flex;gap:2px;flex-wrap:wrap'},
          champs.map(id=>el('img',{src:'assets/champions/'+id+'.png',width:'26',height:'26',alt:id,title:id,draggable:'false',
            style:'border-radius:var(--r-sm);background:var(--surface)'}))));
      box.draggable=true;
      box.ondragstart=e=>{
        tierDrag={compId:c.id, from:k, to:null, unrated:!sug};
        e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed='move';
        box.classList.add('dragging');
        if(!sug && !groups['未評分'].length) setTimeout(renderTierRowsOnly, 0);   // 建議是未評分的才多出「未評分」列給它拖回去
      };
      box.ondragend=()=>{
        const d=tierDrag; tierDrag=null; box.classList.remove('dragging');
        document.querySelectorAll('.tier-row-c.drag-over').forEach(r=>r.classList.remove('drag-over'));
        if(d && d.to && d.to!==d.from) saveCompTier(d.compId, d.to==='未評分' ? null : d.to);
        else if(d && d.unrated) renderTier();
      };
      body.append(box);
    });
    const opened=groups[k].find(c=>tierOpen && tierOpen.comp===c.id);
    if(opened) body.append(tierDetail(opened));
    row.append(body); tbl.append(row);
  });
}

/* 拖曳開始後補出「未評分」列：只加那一列，不重畫被拖的卡片（重畫會讓瀏覽器卡在拖曳狀態） */
function renderTierRowsOnly(){
  if(!tierDrag || document.querySelector('.tier-row-c[data-k="未評分"]')) return;
  const tbl=document.getElementById('tierTable');
  const row=el('div',{class:'tier-row-c','data-k':'未評分',style:'display:flex;gap:10px;border:1px dashed var(--border);border-radius:var(--radius);background:var(--surface);margin-bottom:8px;overflow:hidden'},
    el('div',{style:'flex:none;width:64px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;color:#1c1300;background:#5b6274',text:'未評分'}),
    el('div',{class:'hint',style:'padding:18px 8px',text:'拖到這裡＝回到照評分算（還沒評完）'}));
  row.ondragover=e=>{ if(!tierDrag) return; e.preventDefault(); e.dataTransfer.dropEffect='move'; row.classList.add('drag-over'); };
  row.ondragleave=e=>{ if(!row.contains(e.relatedTarget)) row.classList.remove('drag-over'); };
  row.ondrop=e=>{ if(!tierDrag) return; e.preventDefault(); row.classList.remove('drag-over'); tierDrag.to='未評分'; };
  tbl.append(row);
}
