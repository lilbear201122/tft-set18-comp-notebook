"use strict";
/* 筆記本的「分享」和「匯入連結」視窗。連結格式和清洗在 share-codec.js。
   沒有 js/share-config.js（分享站還沒部署）時，兩顆按鈕都不出現。 */
(function(){
  const cfg=window.SHARE_CONFIG;
  if(!cfg||!cfg.base||!cfg.season) return;
  const $=id=>document.getElementById(id);
  const shareBtn=$('btnShare'), importBtn=$('btnImportShare');
  shareBtn.hidden=false; importBtn.hidden=false;

  /* ---- 分享 ---- */
  let buildNo=0;
  async function refreshLink(){
    const no=++buildNo;
    const code=await shareEncode(activeComp(), cfg.season, $('shareWithNotes').checked);
    if(no!==buildNo) return;
    const link=cfg.base.replace(/\/*$/,'/')+'#'+code;
    $('shareLink').value=link;
    const tooLong=link.length>SHARE_DISCORD_LIMIT;
    $('shareStatus').textContent=tooLong?'連結 '+link.length+' 字，超過 Discord 一則 2,000 字的上限。':'';
  }
  shareBtn.onclick=()=>{
    $('shareWithNotes').checked=false;
    $('shareCopy').textContent='複製連結';
    $('shareBackdrop').classList.add('open');
    refreshLink();
  };
  $('shareWithNotes').onchange=refreshLink;
  $('shareClose').onclick=()=>$('shareBackdrop').classList.remove('open');
  $('shareCopy').onclick=async()=>{
    const input=$('shareLink');
    try{ await navigator.clipboard.writeText(input.value); $('shareCopy').textContent='已複製!'; }
    catch(e){ input.focus(); input.select(); $('shareStatus').textContent='自動複製失敗，請按 Ctrl+C。'; }
  };

  /* ---- 匯入 ---- */
  let pending=null, readNo=0;
  function setImport(comp, message){
    pending=comp;
    $('importConfirm').disabled=!comp;
    $('importStatus').textContent=message;
  }
  async function readInput(){
    const no=++readNo, text=$('importLink').value;
    if(!text.trim()){ setImport(null,''); return; }
    const result=await shareDecode(text, cfg.season);
    if(no!==readNo) return;
    if(result.error){ setImport(null, shareErrorText(result)); return; }
    const units=Math.max(...result.comp.variations.map(v=>Object.keys(v.cells).length));
    setImport(result.comp, '「'+result.comp.name+'」，'+result.comp.variations.length+' 個組法，最多 '+units+' 隻。');
  }
  importBtn.onclick=()=>{
    $('importLink').value='';
    setImport(null,'');
    $('importBackdrop').classList.add('open');
    $('importLink').focus();
  };
  $('importLink').oninput=readInput;
  $('importClose').onclick=()=>$('importBackdrop').classList.remove('open');
  $('importConfirm').onclick=async()=>{
    if(!pending) return;
    if(!storeOk||storeConflict){ setImport(pending,'現在存不進筆記本，請重新整理後再試。'); return; }
    const comp=pending, ver=activeVersion(), before=ver.activeCompId;
    $('importConfirm').disabled=true;
    ver.compositions.push(comp);
    ver.activeCompId=comp.id;
    if(storeTimer){ clearTimeout(storeTimer); storeTimer=null; }
    const ok=await storeSend(false);   // 伺服器確認存好才算成功
    if(!ok){
      ver.compositions.splice(ver.compositions.indexOf(comp),1);
      ver.activeCompId=before;
      setImport(comp,'沒有存成功，請重新整理後再試。');
      return;
    }
    try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
    pending=null;
    $('importBackdrop').classList.remove('open');
    renderAll();
  };
})();
