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

/* mouse wheel doesn't scroll during a native HTML5 drag, so auto-scroll near the viewport edges instead */
document.addEventListener('dragover',(e)=>{
  const margin=80, maxSpeed=22;
  const y=e.clientY, h=window.innerHeight;
  if(y<margin) window.scrollBy(0, -maxSpeed*(1-y/margin));
  else if(y>h-margin) window.scrollBy(0, maxSpeed*(1-(h-y)/margin));
});
