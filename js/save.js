"use strict";
/* 匯入視窗（目前只剩「複製陣容代碼」的彈出視窗在用）、鍵盤與拖曳輔助。
   存檔／匯入按鈕已拿掉：資料自動存在 data/notebook-state.json，要備份或匯入請直接處理檔案。 */
document.getElementById('modalCancel').onclick=()=>backdrop.classList.remove('open');
document.getElementById('modalFilePick').onclick=()=>document.getElementById('modalFileInput').click();
document.getElementById('modalFileInput').onchange=(e)=>{
  const file=e.target.files[0];
  if(!file) return;
  const reader=new FileReader();
  reader.onload=()=>{ modalText.value=reader.result; };
  reader.readAsText(file);
  e.target.value='';
};
modalConfirm.onclick=()=>{
  try{
    const parsed=JSON.parse(modalText.value);
    if(!Array.isArray(parsed.versions) && !Array.isArray(parsed.compositions)) throw new Error('格式不正確');
    state=parsed; migrateState(state); save(); renderAll();
    backdrop.classList.remove('open');
  }catch(e){
    alert('JSON 格式錯誤：'+e.message);
  }
};

/* click elsewhere in palette area cancels selection via Escape */
document.addEventListener('keydown',(e)=>{
  if(e.key==='Escape'){ selectedItem=null; renderPalette(); }
});

/* mouse wheel doesn't scroll during a native HTML5 drag, so auto-scroll near the viewport edges instead.
   An edge only works after the cursor has been outside it once: the item palette sits at the bottom
   of the screen, so a drag that starts there must not scroll the page down to the augments. */
const EDGE_MARGIN=80, EDGE_SPEED=22;
let edgeArmed={top:false,bottom:false};
document.addEventListener('dragstart',(e)=>{
  const y=e.clientY, h=window.innerHeight;
  edgeArmed={top:y>=EDGE_MARGIN, bottom:y<=h-EDGE_MARGIN};
}, true);
document.addEventListener('dragover',(e)=>{
  const y=e.clientY, h=window.innerHeight;
  if(y>=EDGE_MARGIN) edgeArmed.top=true;
  if(y<=h-EDGE_MARGIN) edgeArmed.bottom=true;
  if(y<EDGE_MARGIN && edgeArmed.top) window.scrollBy(0, -EDGE_SPEED*(1-y/EDGE_MARGIN));
  else if(y>h-EDGE_MARGIN && edgeArmed.bottom) window.scrollBy(0, EDGE_SPEED*(1-(h-y)/EDGE_MARGIN));
});
