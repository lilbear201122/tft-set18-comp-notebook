"use strict";
/* ---------- 分級（讀筆記本的資料，唯讀）---------- */
/* 評級公式抄自 index.html 的 COMP_RATING_DIMS / computeCompTier；那邊改了這裡要跟著改 */
const RATING_DIMS=[
  {key:'ceiling',weight:4.5,max:5,invert:false},
  {key:'floor',weight:4.5,max:5,invert:false},
  {key:'popularity',weight:0.3125,max:3,invert:true},
  {key:'economy',weight:0.375,max:3,invert:true},
  {key:'augmentDep',weight:0.3125,max:3,invert:true},
];
function compTier(comp){
  const r=comp.rating||{};
  if(RATING_DIMS.some(d=>!r[d.key])) return null;
  if(r.augmentDep==='X') return 'X';
  const tw=RATING_DIMS.reduce((a,d)=>a+d.weight,0);
  const wf=RATING_DIMS.reduce((a,d)=>{
    const fav=d.invert?(d.max+1-r[d.key]):r[d.key];
    return a+((fav-1)/(d.max-1))*d.weight;
  },0);
  const avg=1+4*(wf/tw);
  return avg>=3.75?'S':avg>=3.25?'A':avg>=2.5?'B':'C';
}
let notebookState=null, tierLoaded=false;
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
    try{ const r=await fetch('/api/store/notebook',{cache:'no-store'}); if(r.ok) notebookState=(await r.json()).data; }catch(e){}
  }
  if(!notebookState){
    try{ const r=await fetch(encodeURI('backups/tft-comp-notebook-存檔.json'),{cache:'no-store'});
      if(r.ok) notebookState=await r.json(); }catch(e){}
  }
  tierLoaded=true;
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
  info.textContent='資料來自筆記本'+(vname?'（版本：'+vname+'）':'')+'，唯讀。要改評分請到筆記本。';
  const groups={S:[],A:[],B:[],C:[],X:[],'未評分':[]};
  (comps||[]).forEach(c=>{ groups[compTier(c)||'未評分'].push(c); });
  const colors={S:'#ff7e83',A:'#ffbf7f',B:'#ffdf80',C:'#cccccc',X:'#d17ee0','未評分':'#5b6274'};
  Object.keys(groups).forEach(k=>{
    if(!groups[k].length && k==='未評分') return;
    const row=el('div',{style:'display:flex;gap:10px;border:1px solid var(--border-soft);border-radius:var(--radius);background:var(--surface);margin-bottom:8px;overflow:hidden'});
    row.append(el('div',{style:'flex:none;width:64px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:'+(k.length>1?'13':'24')+'px;color:#1c1300;background:'+colors[k],text:k}));
    const body=el('div',{style:'display:flex;flex-wrap:wrap;gap:8px;padding:8px;flex:1;min-height:56px;align-items:flex-start'});
    groups[k].forEach(c=>{
      const v=(c.variations||[]).find(v=>v.id===c.activeVariationId)||(c.variations||[])[0]||{cells:{}};
      const champs=Object.values(v.cells||{}).map(x=>x.champ).filter(Boolean);
      const open=tierOpen && tierOpen.comp===c.id;
      const box=el('div',{class:'tier-card'+(open?' open':''),title:'點一下展開',onclick:()=>{ tierOpen=open?null:{comp:c.id,variation:v.id}; renderTier(); },
        style:'background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius);padding:6px 8px;min-width:120px;cursor:pointer'},
        el('div',{style:'font-weight:700;margin-bottom:4px',text:c.name}),
        el('div',{style:'display:flex;gap:2px;flex-wrap:wrap'},
          champs.map(id=>el('img',{src:'assets/champions/'+id+'.png',width:'26',height:'26',alt:id,title:id,
            style:'border-radius:var(--r-sm);background:var(--surface)'}))));
      body.append(box);
    });
    const opened=groups[k].find(c=>tierOpen && tierOpen.comp===c.id);
    if(opened) body.append(tierDetail(opened));
    row.append(body); tbl.append(row);
  });
}
