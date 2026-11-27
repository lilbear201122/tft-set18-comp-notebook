"use strict";
/* ---------------- 「⋯」選單（版本、陣容、組法三層共用，2026-11-27） ----------------
   三層長一樣：改名／複製到…／分享／刪除，順序固定，刪除永遠在最下面、紅字、跟其他隔開。
   用法：moreMenu(標題, () => 選項陣列) 回傳一個 .version-wrap（按鈕＋選單），放到畫面上就好。
   選項：{label, fn} 一般；{label, fn, danger:true} 刪除類；{label, sub:() => 子選項} 點了把選單換成子選項（例如「複製到…」的目標清單）；
         子選項：{label, count, fn} 或 {head:'小標'}。hidden:true 的選項不畫（例如沒有分享站時的「分享」）。
   選單樣式沿用版本選單的 .version-menu。一次只開一個（開新的會關掉別的）。 */
function moreMenu(title, build){
  const wrap=document.createElement('div'); wrap.className='version-wrap more-wrap';
  const btn=document.createElement('button'); btn.type='button'; btn.className='more-btn'; btn.textContent='⋯'; btn.title=title;
  const menu=document.createElement('div'); menu.className='version-menu more-menu';
  const row=(it)=>{
    if(it.head){ const h=document.createElement('div'); h.className='copy-menu-head'; h.textContent=it.head; return h; }
    const r=document.createElement('div'); r.className='version-item'+(it.danger?' danger':'');
    const nm=document.createElement('span'); nm.textContent=it.label; r.append(nm);
    if(it.count){ const c=document.createElement('span'); c.className='count'; c.textContent=it.count; r.append(c); }
    r.onclick=(e)=>{
      e.stopPropagation();
      if(it.sub){ menu.replaceChildren(...it.sub().filter(x=>!x.hidden).map(row)); return; }
      closeMoreMenus(); it.fn();
    };
    return r;
  };
  btn.onclick=(e)=>{
    e.stopPropagation();
    const open=!wrap.classList.contains('open');
    closeMoreMenus();
    if(!open) return;
    const items=build().filter(x=>!x.hidden);
    const out=[];
    items.forEach(it=>{
      if(it.danger){ const hr=document.createElement('div'); hr.className='more-sep'; out.push(hr); }
      out.push(row(it));
    });
    menu.replaceChildren(...out);
    wrap.classList.add('open');
  };
  wrap.append(btn, menu);
  return wrap;
}
function closeMoreMenus(){ document.querySelectorAll('.more-wrap.open').forEach(w=>w.classList.remove('open')); }
document.addEventListener('click', (e)=>{ document.querySelectorAll('.more-wrap.open').forEach(w=>{ if(!w.contains(e.target)) w.classList.remove('open'); }); });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') closeMoreMenus(); });
