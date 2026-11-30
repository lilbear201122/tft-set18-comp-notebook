"use strict";
/* ---------------- 模式：本機／雲端版／分享頁共用同一份頁面，只差這裡的開關（設計見 介面三處共用.md） ----------------
   模式來自 js/mode-config.js（window.NB_MODE）：本機的檔案寫 local；雲端版匯出（export_friend.py）寫 cloud；
   分享頁部署（share_site/deploy.py）寫 share。不用 inline script：雲端版要求 cloud-guard.js 是第一支 script、分享站的 CSP 也不准 inline。
   本機測試可在網址加 ?mode=cloud／?mode=share（只在 127.0.0.1／localhost 有效），用同一份檔案開成三種樣子來比對（tools/compare_modes.mjs）。

   看得到看不到 → CSS：<html> 上會有 feat-<開關> 的 class，元素標 data-feat="<開關>"，style.css 把關掉的藏起來（元素還在，程式抓得到）。
   能不能改     → JS：NB_FEAT.edit 為假時，各處不接改資料的事件；另外下面「唯讀防線」預設擋掉所有點擊、拖放、輸入，只放行 RO_OK 列的動作。 */
const NB_MODES={
  //          能編輯  戰績／連結  版本與陣容選單、匯入分享複製  選擇器  頂端分頁  資訊卡  資料來源
  local: {edit:true,  stats:true,  menus:true,  palette:true,  nav:true,  hover:true,  source:'store'},
  cloud: {edit:true,  stats:false, menus:true,  palette:true,  nav:true,  hover:true,  source:'store'},
  share: {edit:false, stats:false, menus:false, palette:false, nav:false, hover:false, source:'hash'},
};
const NB_MODE=(()=>{
  const local=/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
  const asked=local && new URLSearchParams(location.search).get('mode');
  const m=asked || window.NB_MODE || 'local';
  return NB_MODES[m] ? m : 'local';
})();
const NB_FEAT=NB_MODES[NB_MODE];
document.documentElement.classList.add('mode-'+NB_MODE, ...Object.keys(NB_FEAT).filter(k=>NB_FEAT[k]===true).map(k=>'feat-'+k));

/* ---- 唯讀防線（分享頁）：放行名單，新功能沒列進來就自動擋，不用記得回來加判斷 ---- */
const RO_OK='.var-chip, .var-dots b, .var-tools .icon-btn:not(.plus), .trait-pager, .tier-chip, #btnTeamCode, #btnSaveShared, #btnCopyShared, a';
if(!NB_FEAT.edit){
  const block=e=>{
    const t=e.target;
    if(t && t.closest && t.closest(RO_OK)) return;
    e.stopPropagation(); e.preventDefault();
  };
  ['click','dblclick','contextmenu','dragstart','dragover','drop'].forEach(type=>document.addEventListener(type, block, true));
  document.addEventListener('keydown', e=>{ if(e.ctrlKey || e.metaKey) e.stopPropagation(); }, true);   // Ctrl+Z 之類（複製文字 Ctrl+C 瀏覽器自己會做）

  /* 分享頁不碰瀏覽器存放區、不打 /api/（跟雲端版不留 localStorage 同一招）：漏查到哪支程式自己去讀寫，也只會落在記憶體 */
  const memStore=()=>{ const m=new Map(); return {getItem:k=>m.has(k)?m.get(k):null, setItem:(k,v)=>m.set(k,String(v)), removeItem:k=>m.delete(k), clear:()=>m.clear(), key:i=>[...m.keys()][i]??null, get length(){ return m.size; }}; };
  for(const name of ['localStorage','sessionStorage']){
    try{ Object.defineProperty(window, name, {value:memStore(), configurable:true}); }catch(e){}
  }
  const realFetch=window.fetch;
  window.fetch=(input, init)=>{
    const url=typeof input==='string' ? input : (input && input.url) || '';
    if(/(^|\/\/[^/]+)\/api\//.test(url) || url.startsWith('api/')) return Promise.reject(new Error('分享頁不連伺服器'));
    return realFetch(input, init);
  };
}
