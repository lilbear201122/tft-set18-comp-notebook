"use strict";
/* ---------- 篩選與側欄：大類、用到的海克斯、搜尋（中英文：卡片的一句話＋掛的海克斯中英文名） ---------- */
function visibleCards(){
  const q=filter.q.trim().toLowerCase();
  const list=ver().cards.filter(c=>{
    if(filter.cat && catOf(c).key!==filter.cat) return false;
    for(const a of filter.augs) if(!(c.augs||[]).includes(a)) return false;
    if(q){
      const hay=[c.head, c.title, c.body, ...(c.augs||[]).flatMap(id=>{ const a=augById(id); return a?[a.name,a.name_en]:[id]; })]
        .filter(Boolean).join(' ').toLowerCase();
      if(!hay.includes(q)) return false;
    }
    return true;
  });
  list.sort((a,b)=>(b.updated||'').localeCompare(a.updated||''));
  return list;
}
/* 數字是 0 的分類（還沒有卡）淡化、不能點，免得被當成可以點進去看的內容；正在篩選中的那顆除外 */
function chip(label,on,count,cls,onclick,color){
  const zero=count===0&&!on;
  const b=el('button',{class:'chip '+(cls||'')+(on?' on':'')+(zero?' zero':''),onclick,type:'button'},label,count!=null?el('span',{class:'n',text:' '+count}):null);
  if(zero){ b.disabled=true; b.title='這一類還沒有卡'; }
  if(color){ b.classList.add('dim'); b.style.setProperty('--c',color); }
  return b;
}
function renderSide(){
  const cards=ver().cards;
  const cc=document.getElementById('catChips'); cc.textContent='';
  cc.append(chip('全部',filter.cat===null,cards.length,'',()=>{filter.cat=null;render();}));
  CATS.forEach(k=>cc.append(chip(k.name,filter.cat===k.key,cards.filter(c=>catOf(c).key===k.key).length,'',
    ()=>{ filter.cat=filter.cat===k.key?null:k.key; render(); },k.color)));
  const ab=document.getElementById('augBox'); ab.textContent='';
  const used=[...new Set(cards.flatMap(c=>c.augs||[]))];
  if(used.length){
    ab.append(el('h3',{text:'掛了海克斯的卡'}));
    const cs=el('div',{class:'chips'}); ab.append(cs);
    used.forEach(id=>cs.append(chip(augName(id),filter.augs.has(id),cards.filter(c=>(c.augs||[]).includes(id)).length,'',()=>{
      if(filter.augs.has(id)) filter.augs.delete(id); else filter.augs.add(id); render(); })));
  }
}
