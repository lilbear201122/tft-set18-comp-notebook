"use strict";
/* 筆記本的「分享」和「匯入」視窗。格式和清洗在 share-codec.js，放進筆記本（改名、加進去）在 clone.js。
   三層：組法、陣容用連結；整個版本用檔案（.tftnb，一定超過 Discord 2,000 字，連結會被轉成文字檔點不開）。
   匯入一律新增、不覆蓋，同名加（2）。伺服器確認存好才算成功，失敗整個還原。
   沒有 js/share-config.js（分享站還沒部署）時，兩顆按鈕都不出現。 */
(function(){
  const cfg=window.SHARE_CONFIG;
  if(!cfg||!cfg.base||!cfg.season) return;
  const $=id=>document.getElementById(id);
  const shareBtn=$('btnShare'), importBtn=$('btnImportShare');
  shareBtn.hidden=false; importBtn.hidden=false;

  /* ---- 分享 ---- */
  let level='comp', buildNo=0, fileText='';
  function fileName(){ return (versionName(activeVersion())||'筆記本').replace(/[\\/:*?"<>|]/g,'_')+'.tftnb'; }
  async function refresh(){
    const no=++buildNo, notes=$('shareWithNotes').checked, comp=activeComp(), ver=activeVersion();
    $('shareLevels').querySelectorAll('button').forEach(b=>b.classList.toggle('on', b.dataset.level===level));
    $('shareLink').hidden=level==='ver';
    $('shareCopy').textContent=level==='ver'?'下載檔案':'複製連結';
    $('shareStatus').textContent='';
    if(level==='var') $('shareWhat').textContent='「'+comp.name+'」的組法「'+activeVariation(comp).name+'」';
    else if(level==='comp') $('shareWhat').textContent='「'+comp.name+'」，'+comp.variations.length+' 個組法';
    else $('shareWhat').textContent='版本「'+versionName(ver)+'」，'+ver.compositions.length+' 個陣容。存成檔案傳給對方，對方在「匯入」選這個檔案。';
    let code;
    if(level==='var') code=await shareEncodeVariation(comp, activeVariation(comp), cfg.season, notes);
    else if(level==='comp') code=await shareEncode(comp, cfg.season, notes);
    else code=await shareEncodeVersion(ver, versionName(ver), cfg.season, notes);
    if(no!==buildNo) return;
    if(level==='ver'){ fileText=code; return; }
    const link=cfg.base.replace(/\/*$/,'/')+'#'+code;
    $('shareLink').value=link;
    if(link.length>SHARE_DISCORD_LIMIT) $('shareStatus').textContent='連結 '+link.length+' 字，超過 Discord 一則 2,000 字的上限。';
  }
  /* 三層各自的「⋯ → 分享」直接開到那一層（js/header.js、comps.js 呼叫）；頂端「分享」預設陣容 */
  window.openShare=(lvl)=>{
    level=lvl||'comp';
    $('shareWithNotes').checked=false;
    $('shareBackdrop').classList.add('open');
    refresh();
  };
  shareBtn.onclick=()=>openShare('comp');
  $('shareLevels').onclick=(e)=>{
    const b=e.target.closest('button');
    if(!b) return;
    level=b.dataset.level;
    refresh();
  };
  $('shareWithNotes').onchange=refresh;
  $('shareClose').onclick=()=>$('shareBackdrop').classList.remove('open');
  $('shareCopy').onclick=async()=>{
    if(level==='ver'){
      if(!fileText) return;
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([fileText],{type:'text/plain'}));
      a.download=fileName();
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href), 1000);
      $('shareStatus').textContent='已下載 '+a.download;
      return;
    }
    const input=$('shareLink');
    try{ await navigator.clipboard.writeText(input.value); $('shareCopy').textContent='已複製!'; }
    catch(e){ input.focus(); input.select(); $('shareStatus').textContent='自動複製失敗，請按 Ctrl+C。'; }
  };

  /* ---- 匯入 ---- */
  let pending=null, readNo=0;
  const NEW_COMP='__new__';
  function option(value, text, selected){
    const o=document.createElement('option'); o.value=value; o.textContent=text; o.selected=!!selected;
    return o;
  }
  /* 「放到哪」：先選版本，再選陣容（另開成新陣容，或加進某個現有陣容的組法）；版本檔→不用選。
     預設：陣容連結→目前版本、另開新陣容；組法連結→目前版本、目前陣容。一律新增，加進現有陣容也只是多幾個組法，不動那個陣容本來的東西。 */
  function renderComps(){
    const where=$('importWhere'), ver=state.versions.find(v=>v.id===$('importVer').value) || activeVersion();
    where.replaceChildren(option(NEW_COMP, '另開成新陣容「'+pending.comp.name+'」', pending.kind==='comp'));
    ver.compositions.forEach(c=>where.append(option(c.id, '加進「'+c.name+'」（多 '+pending.comp.variations.length+' 個組法）',
      pending.kind==='var' && ver===activeVersion() && c.id===ver.activeCompId)));
  }
  function renderTarget(){
    $('importTarget').hidden=!pending||pending.kind==='ver';
    if(!pending||pending.kind==='ver') return;
    $('importVer').replaceChildren(...state.versions.map(v=>option(v.id, versionName(v), v===activeVersion())));
    renderComps();
  }
  $('importVer').onchange=()=>{ if(pending) renderComps(); };
  function setImport(result, message){
    pending=result;
    $('importConfirm').disabled=!result;
    $('importStatus').textContent=message;
    renderTarget();
  }
  function describe(r){
    if(r.kind==='ver') return '整個版本「'+r.version.name+'」，'+r.version.compositions.length+' 個陣容，會新增成一個版本。';
    const units=Math.max(...r.comp.variations.map(v=>Object.keys(v.cells).length));
    if(r.kind==='var') return '「'+r.comp.name+'」的組法「'+r.comp.variations[0].name+'」，'+units+' 隻。';
    return '陣容「'+r.comp.name+'」，'+r.comp.variations.length+' 個組法，最多 '+units+' 隻。';
  }
  async function read(text, file){
    const no=++readNo;
    if(!text.trim()){ setImport(null,''); return; }
    const result=await shareDecode(text, cfg.season, {file});
    if(no!==readNo) return;
    if(result.error){ setImport(null, shareErrorText(result)); return; }
    setImport(result, describe(result));
  }
  importBtn.onclick=()=>{
    $('importLink').value='';
    $('importFile').value='';
    setImport(null,'');
    $('importBackdrop').classList.add('open');
    $('importLink').focus();
  };
  $('importLink').oninput=()=>read($('importLink').value, false);
  $('importPick').onclick=()=>$('importFile').click();
  $('importFile').onchange=async()=>{
    const f=$('importFile').files[0];
    if(!f) return;
    $('importLink').value='';
    if(f.size>SHARE_FILE_MAX_CODE+1000){ setImport(null,'檔案太大，不是筆記本的版本檔。'); return; }
    read(await f.text(), true);
  };
  $('importClose').onclick=()=>$('importBackdrop').classList.remove('open');
  /* 把匯入的東西放進 state，回傳要停在哪（版本、陣容） */
  function place(r){
    if(r.kind==='ver'){
      const comps=r.version.compositions;
      const nv={id:uid('ver'), name:uniqueName(r.version.name, state.versions.map(versionName)),
                activeCompId:comps[0].id, compositions:comps};
      state.versions.push(nv);
      state.activeVersionId=nv.id;
      return;
    }
    const ver=state.versions.find(v=>v.id===$('importVer').value) || activeVersion();
    const comp=ver.compositions.find(c=>c.id===$('importWhere').value);
    state.activeVersionId=ver.id;
    if(!comp){
      addCompTo(ver, r.comp);
      ver.activeCompId=r.comp.id;
      return;
    }
    const added=r.comp.variations.map(v=>addVariationTo(comp, v));   // 解碼時 id 已全部重產（shareBuildComp），直接放
    comp.activeVariationId=added[0].id;
    ver.activeCompId=comp.id;
  }
  $('importConfirm').onclick=async()=>{
    if(!pending) return;
    if(!storeOk||storeConflict){ $('importStatus').textContent='現在存不進筆記本，請重新整理後再試。'; return; }
    const snapshot=JSON.stringify(state), r=pending;
    $('importConfirm').disabled=true;
    place(r);
    if(storeTimer){ clearTimeout(storeTimer); storeTimer=null; }
    const ok=await storeSend(false);   // 伺服器確認存好才算成功
    if(!ok){
      state=JSON.parse(snapshot);
      $('importConfirm').disabled=false;
      $('importStatus').textContent='沒有存成功，請重新整理後再試。';
      return;
    }
    try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
    pending=null;
    $('importBackdrop').classList.remove('open');
    renderAll();
  };

  /* 從分享頁「存到我的筆記本」連過來：網址 ?import=<分享連結 # 後面那段>。打開匯入視窗、填好，讓人選版本／陣容再按加入。
     用 ?（不是 #）：雲端版沒登入時 Cloudflare Access 會轉去登入頁再轉回來，# 後面那段在這一圈會掉，? 會保留。
     內容一樣不可信，照常走 shareDecode 清洗；讀完馬上從網址拿掉，重新整理不會再跳一次。 */
  window.shareImportFromUrl=()=>{
    const params=new URLSearchParams(location.search), code=params.get('import');
    if(code===null) return;
    params.delete('import');
    const rest=params.toString();
    history.replaceState(null, '', location.pathname+(rest?'?'+rest:'')+location.hash);
    if(!code.trim()) return;
    importBtn.onclick();
    $('importLink').value='#'+code.replace(/^#/,'');
    read($('importLink').value, false);
  };
})();
