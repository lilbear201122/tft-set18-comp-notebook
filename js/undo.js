"use strict";
/* ---------------- 復原／重做（Ctrl+Z／Ctrl+Y、Ctrl+Shift+Z） ----------------
   每次 save() 後記一份整個 state 的快照（存檔約 10 幾 KB，最多留 100 份，記憶體用量可以忽略），
   Ctrl+Z 退回上一份、重畫、照常存檔。打字（筆記、名稱框）一秒內連續的修改併成一步。
   游標在輸入框裡時不攔，讓瀏覽器自己復原那個框的文字。只記在這個分頁，重新整理就清空。
   載入順序：save.js 之後、boot.js 之前（包住 save 和 renderAll）。 */
const UNDO_MAX=100, UNDO_MERGE_MS=1000;
let undoStack=[], redoStack=[], undoLastAt=0, undoRestoring=false;
function undoSnap(){ return JSON.stringify(state); }
function undoTyping(){ const a=document.activeElement; return !!a && (a.tagName==='TEXTAREA' || (a.tagName==='INPUT' && /^(text|search)$/.test(a.type))); }
{
  const baseSave=save;
  save=function(){
    if(!NB_FEAT.edit) return;   // 唯讀（分享頁）：什麼都不存、不記復原（js/mode.js）
    baseSave();
    if(undoRestoring || !state) return;
    const snap=undoSnap(), now=Date.now();
    if(snap===undoStack[undoStack.length-1]) return;
    if(undoTyping() && now-undoLastAt<UNDO_MERGE_MS && undoStack.length>1) undoStack[undoStack.length-1]=snap;
    else { undoStack.push(snap); if(undoStack.length>UNDO_MAX) undoStack.shift(); }
    undoLastAt=now; redoStack=[];
  };
  const baseRender=renderAll;
  renderAll=function(){
    if(state && !undoStack.length) undoStack.push(undoSnap());   // 第一次畫面出來時的樣子當起點
    baseRender();
  };
}
function undoApply(snap){
  undoRestoring=true;
  try{ state=JSON.parse(snap); save(); renderAll(); }
  finally{ undoRestoring=false; }
}
document.addEventListener('keydown', e=>{
  if(!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k=e.key.toLowerCase();
  const isUndo=k==='z' && !e.shiftKey, isRedo=k==='y' || (k==='z' && e.shiftKey);
  if(!isUndo && !isRedo) return;
  if(undoTyping() || document.querySelector('.modal-backdrop.open')) return;
  e.preventDefault();
  if(isUndo && undoStack.length>1){ redoStack.push(undoStack.pop()); undoApply(undoStack[undoStack.length-1]); }
  else if(isRedo && redoStack.length){ const s=redoStack.pop(); undoStack.push(s); undoApply(s); }
});
