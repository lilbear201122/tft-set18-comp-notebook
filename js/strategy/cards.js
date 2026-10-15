"use strict";
/* ---------- cards ---------- */
function allTagNames(){
  const s=new Set([...dimValues(),...COSTS]);
  ver().cards.forEach(c=>c.tags.forEach(t=>s.add(t)));
  return [...s];
}
function renderCards(){
  const box=document.getElementById('cards'); box.textContent='';
  const list=visibleCards();
  if(editingId && !list.find(c=>c.id===editingId)){
    const c=ver().cards.find(c=>c.id===editingId); if(c) list.unshift(c);
  }
  if(!list.length){
    box.append(el('div',{class:'empty',text:ver().cards.length
      ?'沒有符合篩選的策略'
      :'還沒有策略。只記「特殊的、容易忘的」就好，基礎的不用寫。'}));
    return;
  }
  list.forEach(c=>box.append(c.id===editingId?editCard(c):viewCard(c)));
}
function viewCard(c){
  const tags=el('div',{class:'meta'});
  c.tags.forEach(t=>tags.append(paint(el('span',{class:'chip tag',text:t}),t)));
  return el('article',{class:'card s'+c.status},
    el('div',{class:'head'},
      el('h2',{class:'title',text:c.title||'（沒有標題）'}),
      el('button',{class:'status',type:'button',title:'點一下切換準備狀態',text:STATUS[c.status],
        onclick:()=>{ c.status=(c.status+1)%STATUS.length; c.updated=today(); save(); render(); }})),
    c.body?el('div',{class:'body',text:c.body}):null,
    (c.augs&&c.augs.length)?el('div',{class:'meta'},c.augs.map(id=>{
      const a=augById(id);
      return el('span',{class:'chip tag',style:'display:inline-flex;gap:5px;align-items:center'},
        a?el('img',{src:a.file,width:'16',height:'16',alt:''}):null,augName(id));
    })):null,
    c.tags.length?tags:null,
    el('div',{class:'foot'},
      el('span',null,
        c.carried?el('span',{class:'carried',text:'承襲自上一版，需重新確認　'}):null,
        '最後修改 '+(c.updated||'—')),
      el('span',{class:'row'},
        el('button',{class:'btn small',type:'button',text:'編輯',onclick:()=>{editingId=c.id;render();}}),
        el('button',{class:'btn small danger',type:'button',text:'刪除',onclick:()=>delCard(c)}))));
}
function delCard(c){
  if(c.id.startsWith('seed-')){ (state.removedSeed=state.removedSeed||[]).push(c.id); }
  const v=ver(); v.cards=v.cards.filter(x=>x.id!==c.id); save(); render();
}
function editCard(c){
  const title=el('input',{type:'text',value:c.title,placeholder:'一句話結論，例如：錢開遇到 X 海克斯，先不補血'});
  const body=el('textarea',{placeholder:'為什麼、什麼時候例外（英雄寫「3費」這種費用就好，換版不用改）'});
  body.value=c.body;
  const tags=c.tags.slice();
  const tagBox=el('div',{class:'tagedit'});
  const dl=el('datalist',{id:'tagList'});
  allTagNames().forEach(t=>dl.append(el('option',{value:t})));
  const tagIn=el('input',{type:'text',list:'tagList',placeholder:'加標籤，Enter'});
  function drawTags(){
    tagBox.textContent='';
    tags.forEach(t=>tagBox.append(paint(el('button',{class:'chip tag',
      type:'button',title:'點一下移除',text:t+' ✕',
      onclick:()=>{ tags.splice(tags.indexOf(t),1); drawTags(); }}),t)));
    tagBox.append(tagIn);
  }
  tagIn.onkeydown=e=>{
    if(e.key==='Enter'){
      e.preventDefault();
      const t=tagIn.value.trim();
      if(t && !tags.includes(t)) tags.push(t);
      tagIn.value=''; drawTags(); tagIn.focus();
    }
  };
  drawTags();
  const augs=(c.augs||[]).slice();
  const augBox=el('div',{class:'tagedit'});
  const augIn=el('input',{type:'text',list:'augList',placeholder:'輸入海克斯名稱，Enter'});
  const augDl=el('datalist',{id:'augList'});
  AUGS.forEach(a=>augDl.append(el('option',{value:a.name})));
  function drawAugs(){
    augBox.textContent='';
    augs.forEach(id=>augBox.append(el('button',{class:'chip tag',type:'button',title:'點一下移除',
      text:augName(id)+' ✕',onclick:()=>{ augs.splice(augs.indexOf(id),1); drawAugs(); }})));
    augBox.append(augIn);
  }
  augIn.onkeydown=e=>{
    if(e.key!=='Enter') return;
    e.preventDefault();
    const v=augIn.value.trim().toLowerCase();
    const a=AUGS.find(x=>x.name.toLowerCase()===v||x.name_en.toLowerCase()===v);
    if(a && !augs.includes(a.id)) augs.push(a.id);
    augIn.value=a?'':augIn.value; drawAugs(); augIn.focus();
  };
  drawAugs();
  const quick=el('div',{class:'meta'},el('span',{class:'hint',text:'快速加：'}));
  [...dimValues(),...COSTS].forEach(t=>quick.append(paint(el('button',{class:'chip tag',type:'button',text:t,
    onclick:()=>{ if(!tags.includes(t)){tags.push(t);drawTags();} }}),t)));
  const finish=()=>{
    const pending=tagIn.value.trim();
    if(pending && !tags.includes(pending)) tags.push(pending);
    c.title=title.value.trim(); c.body=body.value.trim(); c.tags=tags; c.augs=augs;
    c.updated=today(); c.carried=false;
    editingId=null; save(); render();
  };
  const cancel=()=>{
    if(!c.title && !c.body && !c.tags.length && !(c.augs||[]).length){ const v=ver(); v.cards=v.cards.filter(x=>x.id!==c.id); }
    editingId=null; save(); render();
  };
  setTimeout(()=>title.focus(),0);
  return el('article',{class:'card s'+c.status},
    el('div',null,el('p',{class:'field-label',text:'結論'}),title),
    el('div',null,el('p',{class:'field-label',text:'內容'}),body),
    el('div',null,el('p',{class:'field-label',text:'標籤（維度的選項直接點下面快速加）'}),tagBox,dl),
    quick,
    el('div',null,el('p',{class:'field-label',text:'特定海克斯（有需要才填）'}),augBox,augDl),
    el('div',{class:'row'},
      el('button',{class:'btn primary',type:'button',text:'儲存',onclick:finish}),
      el('button',{class:'btn',type:'button',text:'取消',onclick:cancel})));
}

