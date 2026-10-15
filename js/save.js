"use strict";
/* ---------------- one-click save: remembers a file handle (backups/ folder) via File System Access API,
   falls back to a plain browser download if the API isn't available (e.g. Firefox/Safari). ---------------- */
const HANDLE_DB='tftNotebookHandles', HANDLE_STORE='handles', HANDLE_KEY='saveFile';
function idbGet(key){
  return new Promise((resolve)=>{
    const req=indexedDB.open(HANDLE_DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(HANDLE_STORE);
    req.onsuccess=()=>{
      const tx=req.result.transaction(HANDLE_STORE,'readonly');
      const getReq=tx.objectStore(HANDLE_STORE).get(key);
      getReq.onsuccess=()=>resolve(getReq.result||null);
      getReq.onerror=()=>resolve(null);
    };
    req.onerror=()=>resolve(null);
  });
}
function idbSet(key,val){
  return new Promise((resolve)=>{
    const req=indexedDB.open(HANDLE_DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(HANDLE_STORE);
    req.onsuccess=()=>{
      const tx=req.result.transaction(HANDLE_STORE,'readwrite');
      tx.objectStore(HANDLE_STORE).put(val,key);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>resolve(false);
    };
    req.onerror=()=>resolve(false);
  });
}
async function verifyWritePermission(handle){
  const opts={mode:'readwrite'};
  if((await handle.queryPermission(opts))==='granted') return true;
  if((await handle.requestPermission(opts))==='granted') return true;
  return false;
}
function downloadFallback(){
  const blob=new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  const ts=new Date().toISOString().slice(0,10);
  a.href=url;
  a.download=`tft-comp-notebook-備份-${ts}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}
document.getElementById('btnExport').onclick=async ()=>{
  if(!window.showSaveFilePicker){ downloadFallback(); return; }
  try{
    let handle=await idbGet(HANDLE_KEY);
    if(handle && await verifyWritePermission(handle)){
      const writable=await handle.createWritable();
      await writable.write(JSON.stringify(state,null,2));
      await writable.close();
      return;
    }
    handle=await window.showSaveFilePicker({
      id:'tft-comp-notebook-save',
      suggestedName:'tft-comp-notebook-存檔.json',
      types:[{description:'JSON', accept:{'application/json':['.json']}}]
    });
    const writable=await handle.createWritable();
    await writable.write(JSON.stringify(state,null,2));
    await writable.close();
    await idbSet(HANDLE_KEY, handle);
  }catch(err){
    if(err.name!=='AbortError') downloadFallback();
  }
};
document.getElementById('btnImport').onclick=()=>{
  modalTitle.textContent='匯入 JSON（選擇檔案，或貼上先前匯出的內容）';
  modalText.value='';
  modalText.readOnly=false;
  modalConfirm.style.display='';
  document.getElementById('modalFilePick').style.display='';
  backdrop.classList.add('open');
};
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
