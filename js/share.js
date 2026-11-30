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

  const BASE=cfg.base.replace(/\/*$/,'/');

  /* ---- 短網址（2026-11-30，設計見 短網址與預覽圖.md） ----
     連結先顯示長的（# 後面整份分享碼），再去換短的：分享站網址/<8 碼>。換不到就留長的，分享照樣能用。
     - 雲端版：POST /api/share（已登入）。
     - 本機：沒登入 Cloudflare，改帶「分享金鑰」POST 到分享站 /api/short，分享站轉給雲端版驗。金鑰在雲端版分享視窗產生，貼到本機這裡，
       存在本機瀏覽器（localStorage tft-share-key）；只能產短網址，不能讀寫筆記本。
     - 預覽標題＝陣容名（組法連結加「｜組法名」），說明＝評級、有開的羈絆、幾隻、幾個組法；不放筆記、不放帳號。 */
  const KEY_STORE='tft-share-key', KEY_RE=/^tftsh_[A-Za-z0-9_-]{43}$/;
  const shortCache=new Map();
  let keyShown=false;
  const readKey=()=>{ try{ return localStorage.getItem(KEY_STORE)||''; }catch(e){ return ''; } };
  function previewInfo(comp, lvl){
    const v=activeVariation(comp);
    const title=lvl==='var' ? comp.name+'｜'+v.name : comp.name;
    const parts=[];
    const tier=typeof computeCompTier==='function' ? computeCompTier(comp) : '';
    if(tier) parts.push('評級 '+tier);
    const traits=Object.entries(traitCounts(v)).map(([en,n])=>{
      const t=TRAITS.find(x=>x.name_en===en), on=t && traitCurrentTier(t,n);
      return on && on.color!=='unique' ? {name:t.name, n} : null;
    }).filter(Boolean).sort((a,b)=>b.n-a.n).slice(0,5);
    if(traits.length) parts.push(traits.map(t=>t.name+' '+t.n).join('、'));
    const units=Object.keys(v.cells||{}).length;
    if(units) parts.push(units+' 隻');
    if(lvl==='comp' && comp.variations.length>1) parts.push(comp.variations.length+' 個組法');
    return {title, desc:parts.join('｜')};
  }
  /* 回傳 {url} 或 {need:'key'|'bad-key', message}；網路錯誤只給 message */
  async function makeShort(code, info){
    if(shortCache.has(code)) return {url:shortCache.get(code)};
    const body=JSON.stringify({code, title:info.title, desc:info.desc});
    let r;
    try{
      if(NB_MODE==='cloud') r=await fetch('/api/share', {method:'POST', headers:{'Content-Type':'application/json'}, body});
      else if(NB_MODE==='local'){
        const key=readKey();
        if(!KEY_RE.test(key)) return {need:'key'};
        r=await fetch(BASE+'api/short', {method:'POST', headers:{'Content-Type':'application/json', Authorization:'Bearer '+key}, body});
      }
      else return {};
    }catch(e){ return {message:'連不到分享站，先給長連結（一樣能用）。'}; }
    if(r.status===401) return {need:'bad-key', message:'分享金鑰失效了，先給長連結（一樣能用）。'};
    if(r.status===429) return {message:'今天產的短網址太多了，先給長連結（一樣能用）。'};
    let data={};
    try{ data=await r.json(); }catch(e){}
    if(!r.ok || !/^[A-Za-z0-9]{8}$/.test(data.id||'')) return {message:'短網址暫時產生不了，先給長連結（一樣能用）。'};
    const url=BASE+data.id;
    shortCache.set(code, url);
    return {url};
  }
  /* 分享視窗底下那一行：雲端版＝產生給本機用的金鑰；本機＝沒金鑰／金鑰失效時貼上 */
  function renderKeyBox(need){
    const box=$('shareKeyBox'), text=$('shareKeyText'), input=$('shareKeyInput'), btn=$('shareKeyBtn');
    if(keyShown){ box.hidden=false; return; }   // 剛產生的金鑰只顯示這一次，切層級／勾筆記不要把它洗掉
    input.hidden=true; input.readOnly=false; input.value='';
    if(NB_MODE==='cloud'){
      box.hidden=false;
      text.textContent='本機筆記本也想要短網址？';
      btn.textContent='產生本機分享金鑰';
      btn.onclick=createKey;
      return;
    }
    if(NB_MODE!=='local' || !need){ box.hidden=true; return; }
    box.hidden=false;
    text.textContent=need==='bad-key' ? '分享金鑰失效了，請到雲端版的分享視窗重新產生，貼在這裡：' : '要短網址：到雲端版的分享視窗按「產生本機分享金鑰」，貼在這裡：';
    input.hidden=false; input.placeholder='tftsh_ 開頭的金鑰';
    btn.textContent='儲存';
    btn.onclick=()=>{
      const key=input.value.trim();
      if(!KEY_RE.test(key)){ text.textContent='這不是分享金鑰（要 tftsh_ 開頭），請重新貼上：'; return; }
      try{ localStorage.setItem(KEY_STORE, key); }catch(e){ text.textContent='存不進瀏覽器，請再試一次：'; return; }
      shortCache.clear();
      refresh();
    };
  }
  async function createKey(){
    const text=$('shareKeyText'), input=$('shareKeyInput'), btn=$('shareKeyBtn');
    let status={};
    try{ status=await (await fetch('/api/sharekey', {cache:'no-store'})).json(); }catch(e){}
    if(status.active && !confirm('已經有一把分享金鑰，產生新的會讓舊的立刻失效（本機要重貼），確定？')) return;
    let data={};
    try{
      const r=await fetch('/api/sharekey', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action:'create'})});
      if(r.ok) data=await r.json();
    }catch(e){}
    if(!KEY_RE.test(data.key||'')){ text.textContent='產生失敗，請重新整理再試。'; return; }
    keyShown=true;
    text.textContent='金鑰只顯示這一次，貼到本機筆記本的分享視窗（不要貼到聊天或 Discord）：';
    input.hidden=false; input.readOnly=true; input.value=data.key;
    btn.textContent='複製金鑰';
    btn.onclick=async()=>{
      try{ await navigator.clipboard.writeText(data.key); btn.textContent='已複製'; }
      catch(e){ input.focus(); input.select(); }
    };
  }

  /* ---- 分享 ---- */
  let level='comp', buildNo=0, fileText='';
  function fileName(){ return (versionName(activeVersion())||'筆記本').replace(/[\\/:*?"<>|]/g,'_')+'.tftnb'; }
  async function refresh(){
    const no=++buildNo, notes=$('shareWithNotes').checked, comp=activeComp(), ver=activeVersion();
    $('shareLevels').querySelectorAll('button').forEach(b=>b.classList.toggle('on', b.dataset.level===level));
    $('shareLink').hidden=level==='ver';
    $('shareCopy').textContent=level==='ver'?'下載檔案':'複製連結';
    $('shareStatus').textContent='';
    if(level==='ver') $('shareKeyBox').hidden=true;
    if(level==='var') $('shareWhat').textContent='「'+comp.name+'」的組法「'+activeVariation(comp).name+'」';
    else if(level==='comp') $('shareWhat').textContent='「'+comp.name+'」，'+comp.variations.length+' 個組法';
    else $('shareWhat').textContent='版本「'+versionName(ver)+'」，'+ver.compositions.length+' 個陣容。存成檔案傳給對方，對方在「匯入」選這個檔案。';
    let code;
    if(level==='var') code=await shareEncodeVariation(comp, activeVariation(comp), cfg.season, notes);
    else if(level==='comp') code=await shareEncode(comp, cfg.season, notes);
    else code=await shareEncodeVersion(ver, versionName(ver), cfg.season, notes);
    if(no!==buildNo) return;
    if(level==='ver'){ fileText=code; return; }
    const link=BASE+'#'+code;
    $('shareLink').value=link;
    const tooLong=()=>{ if(link.length>SHARE_DISCORD_LIMIT) $('shareStatus').textContent='連結 '+link.length+' 字，超過 Discord 一則 2,000 字的上限。'; };
    tooLong();
    const short=await makeShort(code, previewInfo(comp, level));
    if(no!==buildNo) return;
    if(short.url){ $('shareLink').value=short.url; $('shareStatus').textContent=''; }
    else if(short.message){ $('shareStatus').textContent=short.message; }
    renderKeyBox(short.need);
  }
  /* 三層各自的「⋯ → 分享」直接開到那一層（js/header.js、comps.js 呼叫）；頂端「分享」預設陣容 */
  window.openShare=(lvl)=>{
    level=lvl||'comp';
    keyShown=false;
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
  /* 貼的是短網址（分享站網址/<8 碼>）：先跟分享站換回分享碼。只認自己的分享站，不去抓別的網址。 */
  async function expandShort(text){
    const t=text.trim();
    if(!t.startsWith(BASE)) return text;
    const id=t.slice(BASE.length).replace(/\/$/,'');
    if(!/^[A-Za-z0-9]{8}$/.test(id)) return text;
    try{
      const r=await fetch(BASE+id+'/code', {cache:'no-store'});
      const data=await r.json();
      return r.ok && typeof data.code==='string' ? '#'+data.code : null;
    }catch(e){ return null; }
  }
  async function read(text, file){
    const no=++readNo;
    if(!text.trim()){ setImport(null,''); return; }
    if(!file){
      const expanded=await expandShort(text);
      if(no!==readNo) return;
      if(expanded===null){ setImport(null,'讀不到這個短網址（連不到分享站，或連結已經失效）。'); return; }
      text=expanded;
    }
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
