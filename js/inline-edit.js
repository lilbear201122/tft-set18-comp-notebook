"use strict";
/* 原地改名（版本、陣容、組法共用，2026-11-27）：輸入框長得跟原本的字一樣（同字型、同顏色、透明底），
   只多一條強調色底線和游標，讓人知道正在編輯；寬度跟著字變（中文字寬，不能用字數算，用畫布量）。 */
const _measureCtx=document.createElement('canvas').getContext('2d');
function fitInlineEdit(input){
  const cs=getComputedStyle(input);
  _measureCtx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
  const w=_measureCtx.measureText(input.value||input.placeholder||'').width;
  input.style.width=Math.ceil(w+16)+'px';
}
function makeInlineEdit(input){
  input.classList.add('inline-edit');
  const fit=()=>fitInlineEdit(input);
  input.addEventListener('input', fit);
  requestAnimationFrame(fit); fit();
  return input;
}
