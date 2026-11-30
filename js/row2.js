"use strict";
/* ---------------- 第二排切換：筆記（戰績／筆記／連結；2026-11-29 前叫「資訊」）⇄ 單位／道具選擇 ----------------
   切換鈕壓在第二排左上角；選擇器放在第二排，離棋盤近，不用捲到最底下。 */
const ROW2_KEY='tftNotebookRow2';
function setRow2(mode){
  if(mode!=='palette' && highlightedTraits.size){   // 筆記頁看不到選角器，羈絆篩選開著沒用：清掉（2026-11-27 使用者要求）
    highlightedTraits.clear(); renderTraits(); renderPalette();
  }
  const grid=document.querySelector('.main-grid');
  grid.classList.toggle('mode-palette', mode==='palette');
  fitUnitPalette(); fitItemPalette();   // 選擇器剛顯示出來才量得到寬度
  document.querySelectorAll('#row2Toggle button').forEach(b=>b.classList.toggle('on', b.dataset.mode===mode));
  try{ localStorage.setItem(ROW2_KEY, mode); }catch(e){}
}
function setPaletteMode(mode){
  paletteMode=mode;
  document.querySelectorAll('#paletteModeToggle button').forEach(b=>b.classList.toggle('active', b.dataset.pal===mode));
  document.getElementById('paletteSearch').placeholder = mode==='unit' ? '搜尋英雄或羈絆…' : '搜尋裝備…';
  renderPalette();
}
document.querySelectorAll('#row2Toggle button').forEach(b=>{ b.onclick=()=>setRow2(b.dataset.mode); });
document.querySelectorAll('#paletteModeToggle button').forEach(b=>{ b.onclick=()=>setPaletteMode(b.dataset.pal); });
try{ if(NB_FEAT.palette && localStorage.getItem(ROW2_KEY)==='palette') setRow2('palette'); }catch(e){}
/* 快捷鍵 Alt+`（` 是數字 1 左邊那顆）：筆記 ⇄ 英雄／裝備來回切換。
   演變：1／2 → 單按 `（2026-11-29）→ Alt+`（2026-11-30 使用者要求：打標點會用到 `，單按會被吃掉）。
   打字中也照樣切（使用者說輸入到一半也會想跳）；要 Alt 才觸發，所以輸入框打得出 `。
   認實體鍵位 e.code，注音輸入法開著時 e.key 會變成別的字，用 key 會失靈。
   不用 Tab：Tab 是網頁移動焦點的鍵，搶走它鍵盤就跳不到下一個欄位。
   同時按著 Ctrl／Meta／Shift、有彈出視窗時不觸發。切走後原本的輸入框被藏起來就放掉焦點，不然繼續打字會打進看不到的框。 */
document.addEventListener('keydown', e=>{
  if(!NB_FEAT.palette) return;   // 沒有選擇器（分享頁）
  if(e.code!=='Backquote' && e.key!=='`') return;
  if(!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat || e.isComposing) return;
  if(document.querySelector('.modal-backdrop.open')) return;
  e.preventDefault();
  setRow2(document.querySelector('.main-grid').classList.contains('mode-palette') ? 'info' : 'palette');
  const a=document.activeElement;
  if(a && a!==document.body && !a.offsetParent) a.blur();
});

/* 第二排高度跟著螢幕剩下的空間走（2026-11-27：固定 270 在矮一點的螢幕會被切掉一截）：
   滾到第二段（陣容名稱貼著畫面上緣）時，陣容名稱到第二排底部剛好在畫面裡；最少 200、最多 360。 */
/* 上排高度＝棋盤那塊的自然高度：羈絆欄、評分欄再高也只是自己捲，不會把整排（和下面的第二排）撐高 */
function fitRow1(){
  const grid=document.querySelector('.main-grid'), board=document.querySelector('.board-panel');
  if(!grid||!board||innerWidth<=900){ if(grid) grid.style.removeProperty('--row1-h'); return; }
  grid.style.setProperty('--row1-h','auto');
  board.style.alignSelf='start';          // 先讓它照自己的內容高，不然量到的是整排（被羈絆撐高）的高度
  const h=board.offsetHeight;
  board.style.alignSelf='';
  if(h) grid.style.setProperty('--row1-h', h+'px');
}
function fitRow2(){
  fitRow1();
  const grid=document.querySelector('.main-grid'), first=document.querySelector('.board-panel');
  if(!grid||!first||innerWidth<=900) return;
  // 量的是「陣容名稱上緣到陣容區底部」：滾輪第二段停在陣容名稱貼著畫面上緣（js/section-scroll.js），那時整塊剛好塞滿畫面
  // 頂端列收起時（js/bar-toggle.js）滾輪只停頁首一段，改量「頁面最上面到陣容區底部」，停在最上面就整塊塞滿畫面
  const bar=document.querySelector('.topbar'), folded=document.documentElement.classList.contains('bar-folded');
  const top=grid.getBoundingClientRect().top-(folded ? -scrollY : bar?bar.getBoundingClientRect().top-6:0), gap=parseFloat(getComputedStyle(grid).rowGap)||12;
  const h=Math.round(Math.max(200, Math.min(360, innerHeight-top-first.offsetHeight-gap-10)));
  if(grid.style.getPropertyValue('--row2-h')!==h+'px'){ grid.style.setProperty('--row2-h', h+'px'); fitUnitPalette(); fitItemPalette(); }
}
addEventListener('resize', fitRow2);
addEventListener('load', fitRow2);
