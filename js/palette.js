"use strict";
/* ---------------- palette: units/items ---------------- */
function renderPalette(){
  const search=document.getElementById('paletteSearch').value.trim().toLowerCase();
  const unitWrap=document.getElementById('unitPalette');
  const itemWrap=document.getElementById('itemPalette');
  unitWrap.style.display = paletteMode==='unit' ? '' : 'none';
  itemWrap.style.display = paletteMode==='item' ? '' : 'none';

  unitWrap.innerHTML='';
  const costs=[...new Set(CHAMPIONS.map(c=>c.cost))].sort((a,b)=>a-b);   // 依當季實際有的費用分組（Set 19 有 7 費）
  for(const cost of costs){
    const champs=CHAMPIONS.filter(c=>c.cost===cost && matchesSearch(c,search));
    if(!champs.length) continue;
    const group=document.createElement('div');
    group.className='cost-group';
    const label=document.createElement('div');
    label.className='glabel';
    label.style.color=COST_COLORS[cost];
    label.textContent=cost+' 費';
    group.appendChild(label);
    const sw=document.createElement('div');
    sw.className='swatches';
    champs.forEach(c=>{
      const el=document.createElement('div');
      el.className='unit-swatch';
      el.style.borderColor=COST_COLORS[cost];
      const hlTrait=championTraits(c, activeVariation()).find(t=>highlightedTraits.has(t));
      if(hlTrait){ el.classList.add('trait-lit'); el.style.setProperty('--hl-color', highlightedTraits.get(hlTrait)); }
      else if(highlightedTraits.size>0){ el.classList.add('trait-dimmed'); }
      const img=document.createElement('img'); img.src=c.file; img.alt=c.name; img.draggable=false;
      el.appendChild(img);
      if(c.apiName) el.dataset.unit=c.apiName;   // 滑鼠資訊卡（js/hovercard.js）
      el.draggable=true;
      el.ondragstart=(e)=>{ e.dataTransfer.setData('text/plain', JSON.stringify({type:'champion', id:c.id})); e.dataTransfer.effectAllowed='move'; setCleanDragImage(e, el); };
      el.onclick=()=>{
        selectedItem=null;
        placeChampionNext(c.id);
      };
      sw.appendChild(el);
    });
    group.appendChild(sw);
    unitWrap.appendChild(group);
  }

  itemWrap.innerHTML='';
  const catsSeen={};
  ITEMS.filter(i=>matchesSearch(i,search)).forEach(it=>{ (catsSeen[it.cat]=catsSeen[it.cat]||[]).push(it); });
  ITEM_CATEGORY_ORDER.filter(cat=>catsSeen[cat]).forEach(cat=>{
    const items=catsSeen[cat];
    const group=document.createElement('div');
    group.className='cost-group';
    group.style.flex=items.length+' 1 0';   // 三類並排，寬度依件數分配，換行數大致相同
    const label=document.createElement('div');
    label.className='glabel'; label.style.color='var(--cyan)';
    label.textContent=ITEM_CATEGORY_LABELS[cat]||cat;
    group.appendChild(label);
    const sw=document.createElement('div'); sw.className='swatches';
    items.forEach(it=>{
      const el=document.createElement('div');
      el.className='item-swatch'+(selectedItem===it.id?' selected':'');
      const img=document.createElement('img'); img.src=it.file; img.alt=it.name; img.draggable=false;
      el.appendChild(img);
      el.dataset.item=it.id;   // 滑鼠資訊卡（js/hovercard.js）
      el.draggable=true;
      el.ondragstart=(e)=>{ e.dataTransfer.setData('text/plain', JSON.stringify({type:'item', id:it.id})); e.dataTransfer.effectAllowed='move'; setCleanDragImage(e, el); };
      el.onclick=()=>{
        selectedItem = selectedItem===it.id ? null : it.id;
        renderAll();
      };
      sw.appendChild(el);
    });
    group.appendChild(sw);
    itemWrap.appendChild(group);
  });

  const hint=document.getElementById('selectionHint');
  if(selectedItem){
    const it=ITEMS.find(x=>x.id===selectedItem);
    hint.textContent='已選取道具：'+it.name+'（點單位附加）';
  } else {
    hint.textContent='未選取';
  }
}

/* ---------------- notes ---------------- */
function wireNotesField(target, field, areaId){   // target: 陣容（共用筆記）或目前組法（組法筆記）
  const area=document.getElementById(areaId);
  if(document.activeElement!==area) area.value=target[field]||'';
  area.oninput=()=>{
    target[field]=area.value;
    save();
  };
}
function renderNotes(){
  const comp=activeComp();
  wireNotesField(comp, 'sharedNotes', 'notesArea');          // 陣容層級，所有組法共用
  wireNotesField(activeVariation(comp), 'notes', 'notesArea2'); // 組法層級，隨組法切換
}
