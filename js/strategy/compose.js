"use strict";
/* ---------- 寫卡片的表單：新增（頁面上方）和編輯（對話框）共用同一個 ----------
   一個框裡選大類、（選填）標題、內容、（選填）關聯海克斯，按一次「新增／儲存」全部送出。
   內容 Enter 送出、Shift+Enter 換行（多步驟的筆記可以一步一行）；關聯海克斯框裡還沒按 Enter 的字，送出時也會一起配對。 */
function catPicker(cur, onpick){
  const box=el('div',{class:'catpick',role:'radiogroup','aria-label':'分類'});
  CATS.forEach(k=>box.append(el('button',{type:'button',class:'chip dim'+(k.key===cur?' on':''),style:'--c:'+k.color,text:k.name,
    onclick:()=>{ onpick(k.key); box.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('on',CATS[i].key===k.key)); }})));
  return box;
}
function findAug(text){
  const v=String(text||'').trim().toLowerCase(); if(!v) return null;
  return AUGS.find(x=>x.name.toLowerCase()===v||(x.name_en||'').toLowerCase()===v)
    ||AUGS.find(x=>x.name.toLowerCase().includes(v)||(x.name_en||'').toLowerCase().includes(v))||null;
}
/* 海克斯關聯（選填）：打中文或英文名，Enter 加上；box.commitPending() 把框裡剩下的字也配對進去 */
function augEditor(augs){
  const box=el('div',{class:'tagedit'});
  const input=el('input',{type:'text',list:'augList',placeholder:'關聯海克斯（選填，中英文都可以）'});
  function draw(){
    box.textContent='';
    augs.forEach(id=>{ const a=augById(id);
      box.append(el('button',{class:'chip tag augchip',type:'button',title:'點一下移除',onclick:()=>{ augs.splice(augs.indexOf(id),1); draw(); }},
        a&&a.file?el('img',{src:a.file,width:'14',height:'14',alt:''}):null,augName(id)+' ✕'));
    });
    box.append(input);
  }
  function commit(){
    const a=findAug(input.value);
    if(a && !augs.includes(a.id)) augs.push(a.id);
    if(a) input.value='';
    return !!a;
  }
  input.onkeydown=e=>{
    if(e.key!=='Enter') return;
    e.preventDefault(); e.stopPropagation();
    commit(); draw(); input.focus();
  };
  box.commitPending=()=>{ if(input.value.trim()){ commit(); draw(); } };
  draw();
  return box;
}
function augDatalist(){
  if(document.getElementById('augList')||!AUGS.length) return;
  const dl=el('datalist',{id:'augList'});
  AUGS.forEach(a=>{ dl.append(el('option',{value:a.name})); if(a.name_en) dl.append(el('option',{value:a.name_en})); });
  document.body.append(dl);
}
/* 文字框跟著內容長高（最多約 12 行，再多就捲動） */
function autoGrow(t){ t.style.height='auto'; t.style.height=Math.min(t.scrollHeight+2,300)+'px'; }
/* 表單本體。init：{cat, head, text, augs}；onsubmit(值) 回傳 true 代表收下 */
function composer(init, {submitText, onsubmit, oncancel, autofocus}){
  let cat=init.cat||'big';
  const augs=(init.augs||[]).slice();
  const head=el('input',{type:'text',class:'cmp-head',placeholder:'標題（選填）',value:init.head||''});
  const text=el('textarea',{class:'cmp-text',rows:'1',placeholder:'一句話記下來（例：錢先存到 50 再升人口）。多步驟可以換行，一步一行'});
  text.value=init.text||'';
  const augBox=augEditor(augs);
  const msg=el('span',{class:'cmp-msg hint'},'Enter 送出・Shift+Enter 換行');
  const submit=()=>{
    augBox.commitPending();
    const v={cat, head:head.value.trim(), text:text.value.replace(/\s+$/,'').replace(/^\s*\n/,''), augs:augs.slice()};
    if(!v.text.trim()){ text.focus(); msg.textContent='內容還沒寫'; msg.classList.add('warn'); return; }
    onsubmit(v);
  };
  text.oninput=()=>{ autoGrow(text); msg.classList.remove('warn'); msg.textContent='Enter 送出・Shift+Enter 換行'; };
  const keys=e=>{
    if(e.key==='Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); submit(); }
    if(e.key==='Escape' && oncancel){ e.preventDefault(); oncancel(); }
  };
  text.onkeydown=keys; head.onkeydown=keys;
  const box=el('div',{class:'composer'},
    el('div',{class:'cmp-row'},catPicker(cat,k=>{ cat=k; }),head),
    text,
    el('div',{class:'cmp-row cmp-foot'},augBox,
      el('span',{class:'cmp-btns'},msg,
        oncancel?el('button',{class:'btn',type:'button',text:'取消',onclick:oncancel}):null,
        el('button',{class:'btn primary',type:'button',text:submitText,onclick:submit}))));
  setTimeout(()=>{ autoGrow(text); if(autofocus){ text.focus(); text.setSelectionRange(text.value.length,text.value.length); } },0);
  return box;
}
let quickCat='big';
function renderQuickAdd(){
  const box=document.getElementById('quickAdd');
  augDatalist();
  if(filter.cat) quickCat=filter.cat;
  // 正在打字時別重畫（重畫會把打到一半的字清掉）
  if(box.contains(document.activeElement) && box.firstChild) return;
  box.textContent='';
  box.append(composer({cat:quickCat},{submitText:'新增',onsubmit:v=>{
    const d=today();
    ver().cards.unshift({id:uid(),head:v.head||undefined,title:v.text,cat:v.cat,augs:v.augs,created:d,updated:d});
    quickCat=v.cat;
    save(); box.textContent=''; render();
    setTimeout(()=>box.querySelector('.cmp-text')?.focus(),0);
  }}));
}
/* 編輯：開對話框，用同一個表單 */
function openEditor(c){
  const dlg=el('dialog',{class:'sdlg','aria-label':'編輯卡片'});
  const close=()=>{ dlg.close(); dlg.remove(); };
  const text=[c.title,c.body].filter(Boolean).join('\n');
  /* 舊卡常是一長段：按一下把它整理成「一段一行、箭頭序列各一行」再存（使用者自己按才改，不自動動存檔的原文） */
  const tidyBtn=el('button',{class:'btn small',type:'button',text:'整理成一步一行',title:'照卡片上顯示的樣子換行、補空白',onclick:()=>{
    const t=dlg.querySelector('.cmp-text'); t.value=noteText({title:t.value}); autoGrow(t); t.focus(); }});
  dlg.append(el('h2',{class:'sdlg-title',text:'編輯卡片'}),
    el('div',{class:'sdlg-tools'},tidyBtn,el('span',{class:'hint',text:'把一長段拆成一段一行；不喜歡就按取消'})),
    composer({cat:catOf(c).key,head:c.head,text,augs:c.augs},{submitText:'儲存',autofocus:true,oncancel:close,onsubmit:v=>{
      c.head=v.head||undefined; c.title=v.text; delete c.body; c.cat=v.cat; c.augs=v.augs; c.updated=today();
      save(); close(); render();
    }}));
  dlg.addEventListener('cancel',e=>{ e.preventDefault(); close(); });
  dlg.addEventListener('mousedown',e=>{ if(e.target===dlg) close(); });   // 點對話框外面＝取消
  document.body.append(dlg); dlg.showModal();
}
