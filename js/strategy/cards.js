"use strict";
/* ---------- 字卡列表：沒篩選時照大類分區，一張一張排成格子 ----------
   卡片：上面一列＝大類／（選填）標題＋滑過才出現的 編輯・複製・刪除；中間＝排好版的內容（js/strategy/format.js）；
   下面一列＝關聯海克斯＋日期。內容太長先收起來（同一列的卡一樣高），按「展開全部」才整張攤開。 */
const openCards=new Set();   // 這次瀏覽展開的卡（不存檔）
function renderCards(){
  const box=document.getElementById('cards'); box.textContent='';
  const list=visibleCards();
  if(!list.length){
    box.append(el('div',{class:'empty',text:ver().cards.length?'沒有符合篩選的卡':'還沒有卡。只記「特殊的、容易忘的」就好。'}));
    return;
  }
  // 沒篩選時照大類分三區（大方向 → 場地效果 → 特定海克斯），一眼看得到每類有什麼；有篩選就直接列
  const grouped=!filter.cat && !filter.q.trim() && !filter.augs.size;
  box.classList.toggle('grouped', grouped);
  if(grouped){
    CATS.forEach(k=>{
      const part=list.filter(c=>catOf(c).key===k.key); if(!part.length) return;
      box.append(el('h3',{class:'cat-head',style:'--c:'+k.color},k.name,el('span',{class:'n',text:' '+part.length})));
      part.forEach(c=>box.append(viewCard(c)));
    });
  } else list.forEach(c=>box.append(viewCard(c)));
  requestAnimationFrame(markOverflow);
}
/* 收起狀態下內容超出高度的卡，才顯示「展開全部」 */
function markOverflow(){
  document.querySelectorAll('#cards .card.wc').forEach(card=>{
    const body=card.querySelector('.wc-body');
    const over=card.classList.contains('open')||body.scrollHeight>body.clientHeight+2;
    card.classList.toggle('long',over);
  });
}
const shortDate=d=>d?d.slice(5).replace('-','/'):'';
function viewCard(c){
  const k=catOf(c);
  const isOpen=openCards.has(c.id);
  const act=(text,title,onclick,cls)=>el('button',{class:'btn small ghost'+(cls?' '+cls:''),type:'button',text,title,onclick});
  const dateText=c.created&&c.created!==c.updated?'建立 '+shortDate(c.created)+'・更新 '+shortDate(c.updated)
    :c.created?'建立 '+shortDate(c.created):c.updated?'更新 '+shortDate(c.updated):'';
  const augs=(c.augs||[]).filter(Boolean);
  return el('article',{class:'card wc'+(isOpen?' open':''),style:'--c:'+k.color},
    el('header',{class:'wc-head'+(c.head?'':' bare')},
      el('span',{class:'chip tag dim cat',style:'--c:'+k.color,text:k.name}),
      c.head?el('h4',{class:'wc-title',text:tidyText(c.head)}):null,
      el('span',{class:'wc-act'},
        act('編輯','編輯這張卡',()=>openEditor(c)),
        act('複製','複製內容到剪貼簿',e=>copyCard(c,e.currentTarget)),
        act('刪除','刪除（6 秒內可以復原）',()=>delCard(c),'danger'))),
    el('div',{class:'wc-body'},noteView([c.title,c.body].filter(Boolean).join('\n')||'（空白）')),
    el('button',{class:'wc-more',type:'button',text:isOpen?'收起 ▴':'展開全部 ▾',onclick:()=>{
      if(openCards.has(c.id)) openCards.delete(c.id); else openCards.add(c.id); renderCards(); }}),
    (augs.length||dateText)?el('footer',{class:'wc-foot'},
      augs.length?el('span',{class:'wc-augs'},augs.map(id=>{
        const a=augById(id);
        return el('span',{class:'chip tag augchip',title:a&&a.name_en?a.name_en:''},
          a&&a.file?el('img',{src:a.file,width:'14',height:'14',alt:''}):null,augName(id));
      })):null,
      dateText?el('span',{class:'wc-date',text:dateText}):null):null);
}
function copyCard(c,btn){
  const t=noteText(c);
  const done=()=>{ btn.textContent='已複製'; setTimeout(()=>{ btn.textContent='複製'; },1200); };
  if(navigator.clipboard&&window.isSecureContext) navigator.clipboard.writeText(t).then(done,()=>{ if(fallbackCopy(t)) done(); });
  else if(fallbackCopy(t)) done();
}
function fallbackCopy(t){
  const ta=el('textarea',{style:'position:fixed;opacity:0'}); ta.value=t; document.body.append(ta); ta.select();
  let ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
  ta.remove(); return ok;
}
/* 刪除不跳確認框（會打斷操作），改成刪了之後 6 秒內可以按「復原」 */
let toastTimer=null;
function delCard(c){
  const v=ver(); const idx=v.cards.findIndex(x=>x.id===c.id); if(idx<0) return;
  const wasSeed=c.id.startsWith('seed-');
  if(wasSeed) (state.removedSeed=state.removedSeed||[]).push(c.id);
  v.cards.splice(idx,1); save(); render();
  toast('已刪除一張卡',['復原',()=>{
    v.cards.splice(Math.min(idx,v.cards.length),0,c);
    if(wasSeed) state.removedSeed=state.removedSeed.filter(x=>x!==c.id);
    save(); render();
  }]);
}
function toast(msg,[label,fn]=[]){
  document.querySelector('.s-toast')?.remove(); clearTimeout(toastTimer);
  const t=el('div',{class:'s-toast',role:'status'},el('span',{text:msg}),
    label?el('button',{class:'btn small',type:'button',text:label,onclick:()=>{ t.remove(); fn(); }}):null);
  document.body.append(t);
  toastTimer=setTimeout(()=>t.remove(),6000);
}
