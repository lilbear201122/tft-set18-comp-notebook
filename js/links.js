"use strict";
/* ---------------- 規則陣容連結 ----------------
   每個組法對應資料庫「規則」裡的哪些陣容。建議由資料庫伺服器算（/api/links/<賽季>），
   確認結果存在 data/comp-links.json（/api/store/links），格式：
     {"links": {"<組法 id>": {"confirmed": [系列代號], "rejected": [系列代號]}}}
   組法 id 在新增版本時會跟著複製，所以連結會沿用到新版本。
   打不到伺服器（雙擊 file:// 開）就整塊不顯示，其他功能照舊。 */
const LINKS_SET=18, LINKS_STORE='/api/store/links';
let linkStats=null, linkSuggest=null, linkData={links:{}}, linkRev=null, linkReady=false, linkTimer=null;

async function linksLoad(){
  if(!/^https?:$/.test(location.protocol)) return;
  try{
    const [s,l]=await Promise.all([fetch('/api/links/'+LINKS_SET,{cache:'no-store'}), fetch(LINKS_STORE,{cache:'no-store'})]);
    if(!s.ok) return;
    linkSuggest=await s.json();
    await linksStatsLoad();
    if(l.ok){ const j=await l.json(); linkRev=j.rev; linkData=j.data; }
    linkData.links=linkData.links||{};
    linkReady=true;
  }catch(e){}
}
/* 戰績由伺服器算好（去重、加權都在那邊），這裡只負責取回來顯示 */
async function linksStatsLoad(){
  try{ const r=await fetch('/api/comp-stats/'+LINKS_SET,{cache:'no-store'}); if(r.ok) linkStats=await r.json(); }catch(e){}
}
const fmtPct=x=>x==null?'–':Math.round(x*100)+'%';
function statText(s){ return s.n?('賽事 '+s.n+' 場 · 平均 '+s.avg+' · 前四 '+fmtPct(s.top4)+' · 吃雞 '+fmtPct(s.win)):'沒有對局'; }
function renderCompStats(){
  const el=document.getElementById('compStats');
  if(!el) return;
  const s=linkStats&&linkStats.comps[activeComp().id];
  el.style.display=s?'':'none';
  if(!s) return;
  el.textContent=statText(s)+' · 已連 '+s.linked+'/'+s.total+' 個組法';
  el.title='這個陣容所有組法連到的規則陣容，去重後合併的成績（只算賽事對局）。'
    +(s.overlap.length?'\n注意：跟「'+s.overlap.join('、')+'」共用部分規則陣容，場數有重疊。':'')
    +(s.linked<s.total?'\n還有組法沒連結，它們的對局沒算進來。':'');
}
async function linksSave(){
  try{
    let r=await fetch(LINKS_STORE,{method:'POST',body:JSON.stringify({rev:linkRev,data:linkData})});
    if(r.ok){ linkRev=(await r.json()).rev; await linksStatsLoad(); renderLinks(true); renderCompStats(); }
    else if(r.status===409) alert('連結檔在別處被改過，這次沒有存。請重新整理頁面。');
  }catch(e){}
}
function linkEntry(varId){
  const e=linkData.links[varId]=linkData.links[varId]||{confirmed:[],rejected:[]};
  e.confirmed=e.confirmed||[]; e.rejected=e.rejected||[];
  return e;
}
function linkSet(varId, fam, to){   // to: 'confirmed' | 'rejected' | null（回到建議）
  const e=linkEntry(varId);
  e.confirmed=e.confirmed.filter(x=>x!==fam);
  e.rejected=e.rejected.filter(x=>x!==fam);
  if(to) e[to].push(fam);
  linksSave(); renderLinks();
}
/* 棋盤改了之後，等存檔送出去再重新比對（建議是伺服器讀檔案算的） */
function linksRefreshSoon(){
  if(!linkReady) return;
  clearTimeout(linkTimer);
  linkTimer=setTimeout(async ()=>{
    try{ const s=await fetch('/api/links/'+LINKS_SET,{cache:'no-store'}); if(s.ok){ linkSuggest=await s.json(); renderLinks(true); }
    await linksStatsLoad(); renderCompStats(); }catch(e){}
  },1500);
}
function linkChip(text, cls, actions){
  const c=document.createElement('span'); c.className='link-chip '+cls;
  const t=document.createElement('span'); t.textContent=text; c.appendChild(t);
  actions.forEach(([label,title,fn])=>{
    const b=document.createElement('button'); b.type='button'; b.textContent=label; b.title=title; b.onclick=fn; c.appendChild(b);
  });
  return c;
}
function renderLinks(fromRefresh){
  const panel=document.getElementById('linksPanel');
  if(!panel) return;
  panel.style.display=linkReady?'':'none';
  if(!linkReady) return;
  renderCompStats();
  const body=document.getElementById('linksBody'); body.innerHTML='';
  const v=activeVariation(), vid=v.id;
  const name=f=>(linkSuggest.comps[f]||{}).name||f;
  const e=linkEntry(vid);
  const info=linkSuggest.variations.find(x=>x.var_id===vid);
  const row=(label,box)=>{ const r=document.createElement('div'); r.className='link-row';
    const l=document.createElement('span'); l.className='link-label'; l.textContent=label; r.appendChild(l); r.appendChild(box); body.appendChild(r); };
  const box=()=>{ const b=document.createElement('div'); b.className='link-chips'; return b; };

  const ok=box();
  const vs=linkStats&&linkStats.variations[vid];
  e.confirmed.forEach(f=>{
    const fs=vs&&vs.families.find(x=>x.id===f);
    const c=linkChip(name(f)+(fs?'　'+(fs.n?fs.n+' 場・均 '+fs.avg:'無對局'):''),'ok',[['✕','取消連結',()=>linkSet(vid,f,null)]]);
    if(fs) c.title=statText(fs); ok.appendChild(c);
  });
  if(!e.confirmed.length){ const n=document.createElement('span'); n.className='empty-note'; n.textContent='還沒連結'; ok.appendChild(n); }
  row('已連結',ok);
  if(vs&&vs.shared.length){ const n=document.createElement('div'); n.className='empty-note'; n.textContent='共用：跟「'+vs.shared.join('、')+'」連到同一個規則陣容，成績是整類的，不是這個組法單獨的。'; body.appendChild(n); }

  if(!info){ const n=document.createElement('div'); n.className='empty-note'; n.textContent='這個組法還沒存進檔案，稍後會自動比對。'; body.appendChild(n); if(!fromRefresh) linksRefreshSoon(); return; }
  const sug=info.candidates.filter(f=>!e.confirmed.includes(f)&&!e.rejected.includes(f));
  const sb=box();
  sug.forEach(f=>sb.appendChild(linkChip(name(f),'sug',[['✓','確認連結',()=>linkSet(vid,f,'confirmed')],['✕','不是這個',()=>linkSet(vid,f,'rejected')]])));
  if(!sug.length){ const n=document.createElement('span'); n.className='empty-note'; n.textContent=info.units?'沒有符合的規則陣容':'棋盤上沒有英雄'; sb.appendChild(n); }
  row('建議（'+linkSuggest.version+'）',sb);

  if(e.rejected.length){
    const rb=box();
    e.rejected.forEach(f=>rb.appendChild(linkChip(name(f),'no',[['↺','還原成建議',()=>linkSet(vid,f,null)]])));
    row('已排除',rb);
  }

  const add=document.createElement('div'); add.className='link-add';
  const sel=document.createElement('select');
  sel.innerHTML='<option value="">手動加入其他規則陣容…</option>';
  Object.entries(linkSuggest.comps).filter(([f])=>!e.confirmed.includes(f))
    .sort((a,b)=>a[1].name.localeCompare(b[1].name,'zh-Hant')).forEach(([f,m])=>{
      const o=document.createElement('option'); o.value=f; o.textContent=m.name; sel.appendChild(o); });
  sel.onchange=()=>{ if(sel.value) linkSet(vid,sel.value,'confirmed'); };
  add.appendChild(sel);
  body.appendChild(add);
  if(!fromRefresh) linksRefreshSoon();
}
