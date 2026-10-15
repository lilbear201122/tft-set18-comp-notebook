"use strict";
/* ---------- filtering ---------- */
function visibleCards(){
  const q=filter.q.trim().toLowerCase();
  let list=ver().cards.filter(c=>{
    if(filter.status!==null && c.status!==filter.status) return false;
    for(const t of filter.tags) if(!c.tags.includes(t)) return false;
    for(const a of filter.augs) if(!(c.augs||[]).includes(a)) return false;
    if(q && !(c.title+' '+c.body).toLowerCase().includes(q)) return false;
    return true;
  });
  list.sort((a,b)=>{
    if(filter.sort==='status' && a.status!==b.status) return a.status-b.status;
    return (b.updated||'').localeCompare(a.updated||'');
  });
  return list;
}

/* ---------- sidebar ---------- */
function chip(label,on,count,cls,onclick,color){
  const b=el('button',{class:'chip '+(cls||'')+(on?' on':''),onclick,type:'button'},label);
  if(color){ b.classList.add('dim'); b.style.setProperty('--c',color); }
  return b;
}
function dimOf(t){ return DIMS.find(d=>d.values.includes(t)); }
function paint(node,t){
  const d=dimOf(t);
  if(d){ node.classList.add('dim'); node.style.setProperty('--c',d.color); }
  return node;
}
function renderSide(){
  const cards=ver().cards;
  const sc=document.getElementById('statusChips'); sc.textContent='';
  sc.append(chip('全部',filter.status===null,cards.length,'',()=>{filter.status=null;render();}));
  STATUS.forEach((s,i)=>{
    sc.append(chip(s,filter.status===i,cards.filter(c=>c.status===i).length,'',()=>{
      filter.status=filter.status===i?null:i; render();
    }));
  });

  const count=t=>cards.filter(c=>c.tags.includes(t)).length;
  const db=document.getElementById('dimBox'); db.textContent='';
  DIMS.forEach(d=>{
    const wrap=el('div',null,el('h3',{text:d.name}));
    const cs=el('div',{class:'chips'}); wrap.append(cs);
    d.values.forEach(v=>cs.append(chip(v,filter.tags.has(v),0,'',()=>toggleTag(v),d.color)));
    if(!d.values.length) cs.append(el('span',{class:'hint',text:'（選項還沒定義）'}));
    db.append(wrap);
  });
  const ab=document.getElementById('augBox'); ab.textContent='';
  const usedAugs=[...new Set(cards.flatMap(c=>c.augs||[]))];
  if(usedAugs.length){
    ab.append(el('h3',{text:'特定海克斯'}));
    const cs=el('div',{class:'chips'}); ab.append(cs);
    usedAugs.forEach(id=>cs.append(chip(augName(id),filter.augs.has(id),
      cards.filter(c=>(c.augs||[]).includes(id)).length,'',()=>{
        if(filter.augs.has(id)) filter.augs.delete(id); else filter.augs.add(id); render(); })));
  }
  const others=new Set(COSTS);
  cards.forEach(c=>c.tags.forEach(t=>{ if(!isDimTag(t)) others.add(t); }));
  const tc=document.getElementById('tagChips'); tc.textContent='';
  [...others].forEach(t=>{
    const n=count(t);
    if(n===0 && !filter.tags.has(t)) return;
    tc.append(chip(t,filter.tags.has(t),n,'',()=>toggleTag(t)));
  });
  if(!tc.children.length) tc.append(el('span',{class:'hint',text:'還沒有標籤'}));
}
function toggleTag(t){
  if(filter.tags.has(t)) filter.tags.delete(t); else filter.tags.add(t);
  render();
}

