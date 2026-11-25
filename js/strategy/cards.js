"use strict";
/* ---------- 字卡：上面一列快速新增（選大類、打一句話、Enter），下面一張一張；點「編輯」原地改 ---------- */
function catPicker(cur, onpick){
  const box=el('div',{class:'catpick'});
  CATS.forEach(k=>box.append(el('button',{type:'button',class:'chip dim'+(k.key===cur?' on':''),style:'--c:'+k.color,text:k.name,
    onclick:()=>{ onpick(k.key); box.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',CATS[i].key===k.key)); }})));
  return box;
}
/* 海克斯關聯（選填）：打中文或英文名，Enter 加上 */
function augEditor(augs){
  const box=el('div',{class:'tagedit'});
  const input=el('input',{type:'text',list:'augList',placeholder:'關聯海克斯（選填，中英文都可以，Enter）'});
  function draw(){
    box.textContent='';
    augs.forEach(id=>box.append(el('button',{class:'chip tag',type:'button',title:'點一下移除',
      text:augName(id)+' ✕',onclick:()=>{ augs.splice(augs.indexOf(id),1); draw(); }})));
    box.append(input);
  }
  input.onkeydown=e=>{
    if(e.key!=='Enter') return;
    e.preventDefault(); e.stopPropagation();
    const v=input.value.trim().toLowerCase(); if(!v) return;
    const a=AUGS.find(x=>x.name.toLowerCase()===v||(x.name_en||'').toLowerCase()===v)
      ||AUGS.find(x=>x.name.toLowerCase().includes(v)||(x.name_en||'').toLowerCase().includes(v));
    if(a && !augs.includes(a.id)) augs.push(a.id);
    if(a) input.value='';
    draw(); input.focus();
  };
  draw();
  return box;
}
function augDatalist(){
  if(document.getElementById('augList')) return;
  const dl=el('datalist',{id:'augList'});
  AUGS.forEach(a=>{ dl.append(el('option',{value:a.name})); if(a.name_en) dl.append(el('option',{value:a.name_en})); });
  document.body.append(dl);
}
let quickCat='big';
function renderQuickAdd(){
  const box=document.getElementById('quickAdd'); box.textContent='';
  augDatalist();
  if(filter.cat) quickCat=filter.cat;
  const augs=[];
  const input=el('input',{type:'text',class:'qa-text',placeholder:'一句話記下來，Enter 新增（例：錢開先存到 50 再升人口）'});
  const augBox=augEditor(augs);
  const add=()=>{
    const t=input.value.trim(); if(!t) return;
    ver().cards.unshift({id:uid(),title:t,cat:quickCat,augs:augs.slice(),updated:today()});
    save(); render(); setTimeout(()=>document.querySelector('.qa-text')?.focus(),0);
  };
  input.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); add(); } };
  box.append(catPicker(quickCat,k=>{ quickCat=k; }), input, el('button',{class:'btn primary',type:'button',text:'新增',onclick:add}), augBox);
}
function renderCards(){
  const box=document.getElementById('cards'); box.textContent='';
  const list=visibleCards();
  if(!list.length){
    box.append(el('div',{class:'empty',text:ver().cards.length?'沒有符合篩選的卡':'還沒有卡。只記「特殊的、容易忘的」就好。'}));
    return;
  }
  const card=c=>c.id===editingId?editCard(c):viewCard(c);
  // 沒篩選時照大類分三區（大方向 → 場地效果 → 特定海克斯），一眼看得到每類有什麼；有篩選就直接列
  const grouped=!filter.cat && !filter.q.trim() && !filter.augs.size;
  box.classList.toggle('grouped', grouped);
  if(grouped){
    CATS.forEach(k=>{
      const part=list.filter(c=>catOf(c).key===k.key); if(!part.length) return;
      box.append(el('h3',{class:'cat-head',style:'--c:'+k.color},k.name,el('span',{class:'n',text:' '+part.length})));
      part.forEach(c=>box.append(card(c)));
    });
  } else list.forEach(c=>box.append(card(c)));
}
function viewCard(c){
  const k=catOf(c);
  return el('article',{class:'card wc',style:'--c:'+k.color},
    el('span',{class:'chip tag dim cat',style:'--c:'+k.color,text:k.name}),
    el('div',{class:'wc-main'},
      el('div',{class:'title',text:c.title||'（空白）'}),
      c.body?el('div',{class:'body',text:c.body}):null,
      (c.augs&&c.augs.length)?el('div',{class:'meta'},c.augs.map(id=>{
        const a=augById(id);
        return el('span',{class:'chip tag',style:'display:inline-flex;gap:5px;align-items:center'},
          a&&a.file?el('img',{src:a.file,width:'16',height:'16',alt:''}):null,augName(id));
      })):null),
    el('span',{class:'row wc-act'},
      el('button',{class:'btn small',type:'button',text:'編輯',onclick:()=>{editingId=c.id;render();}}),
      el('button',{class:'btn small danger',type:'button',text:'刪除',onclick:()=>delCard(c)})));
}
function delCard(c){
  if(c.id.startsWith('seed-')){ (state.removedSeed=state.removedSeed||[]).push(c.id); }
  const v=ver(); v.cards=v.cards.filter(x=>x.id!==c.id); save(); render();
}
function editCard(c){
  let cat=catOf(c).key;
  const augs=(c.augs||[]).slice();
  const title=el('input',{type:'text',value:c.title||'',class:'qa-text'});
  const finish=()=>{ c.title=title.value.trim(); c.cat=cat; c.augs=augs; c.updated=today(); editingId=null;
    if(!c.title){ const v=ver(); v.cards=v.cards.filter(x=>x.id!==c.id); } save(); render(); };
  title.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); finish(); } if(e.key==='Escape'){ editingId=null; render(); } };
  setTimeout(()=>title.focus(),0);
  return el('article',{class:'card wc editing'},
    el('div',{class:'wc-main'},
      catPicker(cat,k=>{ cat=k; }), title,
      c.body?el('div',{class:'body hint',text:'舊內容（之後不再顯示編輯）：'+c.body}):null,
      augEditor(augs),
      el('div',{class:'row'},
        el('button',{class:'btn primary',type:'button',text:'儲存',onclick:finish}),
        el('button',{class:'btn',type:'button',text:'取消',onclick:()=>{editingId=null;render();}}))));
}
