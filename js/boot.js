"use strict";
/* ---------------- boot ---------------- */
/* 網址 #comp=<陣容id>&var=<組法id> 直接打開那個陣容（分級頁、英雄筆記頁連過來用）。只換目前畫面，不存檔。 */
function openFromHash(){
  const m=/^#comp=([^&]+)(?:&var=(.*))?$/.exec(location.hash);
  if(!m || !state) return false;
  const cid=decodeURIComponent(m[1]), vid=m[2]?decodeURIComponent(m[2]):'';
  // 新增版本會原樣複製陣容 id，同一個 id 可能在好幾個版本：先找目前的版本，再從最新的往回找
  for(const ver of [activeVersion(), ...state.versions.slice().reverse()]){
    const c=ver.compositions.find(x=>x.id===cid);
    if(!c) continue;
    state.activeVersionId=ver.id; ver.activeCompId=c.id;
    if(vid && c.variations.some(x=>x.id===vid)) c.activeVariationId=vid;
    break;
  }
  history.replaceState(null,'',location.pathname+location.search);
  return true;
}
/* 資料從存檔來（本機、雲端版）才跑這段；分享頁的資料在網址裡，由 js/share-boot.js 接手（js/mode.js NB_FEAT.source） */
if(NB_FEAT.source==='store'){
  addEventListener('hashchange',()=>{ if(openFromHash()) renderAll(); });
  load().then(versionsSync).then(openFromHash)
    .then(()=>{ if(typeof academyRenameOld==='function' && academyRenameOld()) save(); })   // js/academy.js：舊的「S｜英文名」改成繁中
    .then(()=>{ if(sideSeedAll() && storeRev!==null) save(); })   // js/comp-sidebar.js：第一次用左側陣容欄，照評級先分好夾。還沒有存檔檔案時不存，免得拿示範資料去建檔（state.js load）
    .then(renderAll)
    .then(()=>{ if(typeof shareImportFromUrl==='function') shareImportFromUrl(); });   // js/share.js：從分享頁連過來就打開匯入視窗
  if(NB_FEAT.stats) linksLoad().then(renderLinks);   // 戰績、規則陣容連結只有本機有資料庫
}
