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
  grid.classList.toggle('mode-aug', mode==='aug');   // 海克斯分級（2026-11-27 從頁面下方搬進第二排）
  fitUnitPalette();   // 選擇器剛顯示出來才量得到寬度
  document.querySelectorAll('#row2Toggle button').forEach(b=>b.classList.toggle('on', b.dataset.mode===mode));
  try{ localStorage.setItem(ROW2_KEY, mode); }catch(e){}
}
function setPaletteMode(mode){
  paletteMode=mode;
  document.querySelectorAll('#paletteModeToggle button').forEach(b=>b.classList.toggle('active', b.dataset.pal===mode));
  document.getElementById('paletteSearch').placeholder = mode==='item' ? '搜尋道具…' : '搜尋英雄或羈絆…';
  renderPalette();
}
document.querySelectorAll('#row2Toggle button').forEach(b=>{ b.onclick=()=>setRow2(b.dataset.mode); });
document.querySelectorAll('#paletteModeToggle button').forEach(b=>{ b.onclick=()=>setPaletteMode(b.dataset.pal); });
try{ const m=localStorage.getItem(ROW2_KEY); if(m==='palette'||m==='aug') setRow2(m); }catch(e){}
