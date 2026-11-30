"use strict";
/* ---------------- 分享頁的開場（只在分享模式跑，js/mode.js NB_FEAT.source==='hash'） ----------------
   分享頁跟筆記本跑同一份頁面和程式（介面三處共用.md），差別只在資料從哪來：
   本機、雲端版由 js/boot.js 從存檔讀；分享頁由這支把網址 # 後面的分享資料解開（js/share-codec.js 負責清洗，內容不可信），
   組成記憶體裡的一份 state（一個版本、一個陣容），再交給同一個 renderAll()。不存檔、不碰 localStorage、不打 /api/（mode.js 擋）。
   要在 boot.js 之前載入。取代 2026-11-29 前的 tools/share_site/share-view.js（那是一份抄本，跟陣容頁一直對不齊）。 */
if(NB_FEAT.source==='hash'){
  const tool=document.querySelector('.tft-bar .tool');
  if(tool) tool.textContent='陣容分享';
  const SHARE_PARTS=['.comp-bar','.main-grid','.tabbed','.crumb-center','#btnSaveShared'];
  const showShareError=message=>{
    SHARE_PARTS.forEach(s=>{ const el=document.querySelector(s); if(el) el.hidden=true; });
    const box=document.getElementById('shareError');
    box.hidden=false; box.textContent=message;
    document.title='陣容分享';
  };
  const showShared=async()=>{
    if(!location.hash.slice(1)){ showShareError('這個連結沒有陣容資料。'); return; }
    const result=await shareDecode(location.hash, window.SHARE_CONFIG && window.SHARE_CONFIG.season);
    if(result.error){ showShareError(shareErrorText(result)); return; }
    if(!result.comp){ showShareError('這是整個版本的資料，請在筆記本按「匯入」選檔案。'); return; }
    const comp=result.comp;
    if(result.kind==='var') comp.name=comp.name+'｜'+comp.variations[0].name;   // 組法連結：標題是「陣容名｜組法名」（不會存，分享頁沒有存檔）
    state={activeVersionId:'shared', versions:[{id:'shared', name:'', rulesVersion:null, activeCompId:comp.id, compositions:[comp]}]};
    if(typeof undoStack!=='undefined'){ undoStack=[]; redoStack=[]; }
    document.getElementById('shareError').hidden=true;
    SHARE_PARTS.forEach(s=>{ const el=document.querySelector(s); if(el) el.hidden=false; });
    document.title=comp.name+'｜陣容分享';
    renderAll();
  };
  /* 「存到我的筆記本」：有雲端版網址（share-config.js 的 notebook，share_site/deploy.py 寫）就直接開「看的人自己的」雲端版，
     網址帶 ?import=<分享碼>，雲端版開好會自動跳出匯入視窗讓人選版本、陣容（js/share.js shareImportFromUrl）。
     用 ?（不用 #）：沒登入時要繞去 Cloudflare 登入頁再回來，# 後面那段會掉。沒有雲端版的人用旁邊的「複製連結」。 */
  const copyLink=async btn=>{
    try{ await navigator.clipboard.writeText(location.href); btn.textContent='已複製，到筆記本按「匯入」貼上'; }
    catch(e){ btn.textContent='請複製網址，到筆記本按「匯入」貼上'; }
  };
  const notebook=window.SHARE_CONFIG && window.SHARE_CONFIG.notebook;
  const saveBtn=document.getElementById('btnSaveShared'), copyBtn=document.getElementById('btnCopyShared');
  if(notebook && /^https:\/\//.test(notebook)){
    saveBtn.textContent='存到我的雲端筆記本';
    saveBtn.title='開你自己的雲端版筆記本，選要存進哪個版本、陣容（要先登入）';
    saveBtn.onclick=()=>{
      const code=location.hash.slice(1);
      if(code) window.open(notebook+'?import='+encodeURIComponent(code), '_blank', 'noopener');
    };
    SHARE_PARTS.push('#btnCopyShared');   // 連結壞掉時跟著藏
    copyBtn.hidden=false;
    copyBtn.onclick=()=>copyLink(copyBtn);
  }else{
    saveBtn.onclick=()=>copyLink(saveBtn);
  }
  addEventListener('hashchange', showShared);
  showShared();
}
