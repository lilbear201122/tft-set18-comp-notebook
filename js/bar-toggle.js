"use strict";
/* ---------------- 頂端列收闔（使用者 2026-11-29 從三案選 A，規格見 theme/DESIGN.md） ----------------
   頂端列最右邊一顆 ⌃：收起後整排變 8px 細把手＋右邊 ⌄ 拉片，點把手展開。樣式在共用外觀（tft-theme.css）。
   三頁共用同一個記錄（localStorage 的 tft-bar-folded），換頁、重新整理都維持。
   要緊接在 </header> 後面載入（陣容頁放在 mode.js 後面），頁面畫出來之前就收好，不會先閃一下展開。
   分享頁沒有頂端分頁（NB_FEAT.nav 關），也不碰瀏覽器存放區，所以不加按鈕。 */
(()=>{
  if(typeof NB_FEAT!=='undefined' && !NB_FEAT.nav) return;
  const bar=document.querySelector('.tft-bar');
  if(!bar) return;
  const KEY='tft-bar-folded', root=document.documentElement;
  const arrow=d=>`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

  const btn=document.createElement('button');
  btn.type='button'; btn.className='bar-fold'; btn.title='收起頂端列'; btn.setAttribute('aria-label','收起頂端列');
  btn.innerHTML=arrow('M4 10l4-4 4 4');
  bar.append(btn);   // 最後一個：雲端版的免責聲明（margin-left:auto）在它左邊

  const handle=document.createElement('div');
  handle.className='tft-bar-handle'; handle.title='展開頂端列'; handle.setAttribute('role','button'); handle.setAttribute('aria-label','展開頂端列');
  handle.innerHTML=`<span class="tab">${arrow('M4 6l4 4 4-4')}</span>`;
  bar.after(handle);

  const fold=on=>{
    root.classList.toggle('bar-folded', on);
    try{ on ? localStorage.setItem(KEY,'1') : localStorage.removeItem(KEY); }catch(e){}
    dispatchEvent(new Event('resize'));   // 英雄筆記的固定列位置照頂端列高度算（notes/boot.js 的 stickOffsets）
  };
  btn.addEventListener('click', ()=>fold(true));
  handle.addEventListener('click', ()=>fold(false));
  try{ if(localStorage.getItem(KEY)==='1') root.classList.add('bar-folded'); }catch(e){}
})();
