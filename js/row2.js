"use strict";
/* ---------------- 第二排切換：資訊（戰績／筆記／連結）⇄ 單位／道具選擇 ----------------
   切換鈕壓在第二排左上角；選擇器放在第二排，離棋盤近，不用捲到最底下。 */
const ROW2_KEY='tftNotebookRow2';
function setRow2(mode){
  if(mode!=='palette' && highlightedTraits.size){   // 資訊頁看不到選角器，羈絆篩選開著沒用：清掉（2026-11-27 使用者要求）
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
try{ if(localStorage.getItem(ROW2_KEY)==='palette') setRow2('palette'); }catch(e){}

/* 第二排高度跟著螢幕剩下的空間走（2026-11-27：固定 270 在矮一點的螢幕會被切掉一截）：
   頁面在最上面時，整個陣容區（上排＋第二排）剛好在畫面裡；最少 200、最多 340。 */
function fitRow2(){
  const grid=document.querySelector('.main-grid'), first=document.querySelector('.board-panel');
  if(!grid||!first||innerWidth<=900) return;
  const top=grid.getBoundingClientRect().top+scrollY, gap=parseFloat(getComputedStyle(grid).rowGap)||12;
  const h=Math.round(Math.max(200, Math.min(340, innerHeight-top-first.offsetHeight-gap-16)));
  if(grid.style.getPropertyValue('--row2-h')!==h+'px'){ grid.style.setProperty('--row2-h', h+'px'); fitUnitPalette(); fitItemPalette(); }
}
addEventListener('resize', fitRow2);
addEventListener('load', fitRow2);
