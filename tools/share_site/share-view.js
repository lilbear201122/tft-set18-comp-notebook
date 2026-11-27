"use strict";
/* 公開分享頁：把網址 # 後面的陣容或組法畫成唯讀畫面（整個版本是檔案，不走這裡）。內容不可信，一律用 textContent。 */
const $=id=>document.getElementById(id);
const champById=new Map(CHAMPIONS.map(c=>[c.id,c]));
const itemById=new Map(ITEMS.map(i=>[i.id,i]));
const summonById=new Map((typeof SUMMONS!=='undefined'?SUMMONS:[]).map(s=>[s.apiName,s]));
const TIER_ORDER=['S','A','B','C','D'];
let comp=null, current=null;

function el(tag, className, text){
  const node=document.createElement(tag);
  if(className) node.className=className;
  if(text!==undefined) node.textContent=text;
  return node;
}
function image(src, alt){
  const img=el('img'); img.src=src; img.alt=alt; img.title=alt; img.draggable=false;
  return img;
}
function unitAvatar(cell){
  const champ=champById.get(cell.champ);
  const outer=el('div','unit-slot'), wrap=el('div','unit-avatar');
  wrap.append(image(champ.file, champ.name));
  outer.append(wrap);
  if(cell.items.length){
    const row=el('div','item-row');
    cell.items.forEach(id=>{
      const it=itemById.get(id), dot=el('div','item-dot');
      dot.append(image(it.file, it.name));
      row.append(dot);
    });
    outer.append(row);
  }
  return outer;
}
function renderBoard(v){
  const board=$('shareBoard');
  board.replaceChildren();
  board.style.position='relative';
  board.style.height=((BOARD_ROWS-1)*(HEX_H*0.76)+HEX_H+10)+'px';
  board.style.width=(BOARD_COLS*HEX_W+HEX_W/2+10)+'px';
  for(let col=0;col<BOARD_COLS;col++) for(let row=0;row<BOARD_ROWS;row++){
    const hex=el('div','hex');
    hex.style.left=(col*HEX_W+(row%2?HEX_W/2:0))+'px';
    hex.style.top=(row*HEX_H*0.76)+'px';
    hex.style.zIndex=BOARD_ROWS-row;
    const cell=v.cells[col+'-'+row];
    if(cell){
      hex.classList.add('filled');
      hex.style.setProperty('--glow', COST_COLORS[champById.get(cell.champ).cost]);
      hex.append(unitAvatar(cell));
    }else if(v.summons && summonById.has(v.summons[col+'-'+row])){   // 樂器、煉獄偶像（清洗時已確認那格沒英雄）
      const sm=summonById.get(v.summons[col+'-'+row]);
      const outer=el('div','unit-slot'), wrap=el('div','unit-avatar');
      wrap.append(image(sm.file, sm.name)); outer.append(wrap);
      hex.classList.add('filled'); hex.append(outer);
    }
    board.append(hex);
  }
}
function renderBench(v){
  const bench=$('shareBench');
  bench.replaceChildren();
  for(let i=0;i<BENCH_SIZE;i++){
    const slot=el('div','bench-slot'), cell=v.bench[i];
    if(cell){ slot.classList.add('filled'); slot.append(unitAvatar(cell)); }
    bench.append(slot);
  }
}
function renderTraits(v){
  const counts={};
  Object.values(v.cells).forEach(cell=>{
    const champ=champById.get(cell.champ);
    effectiveTraitsFor(champ,cell,v).forEach(t=>{ counts[t]=(counts[t]||0)+traitCountFor(cell.champ,t); });
  });
  const entries=Object.keys(counts).map(name=>{
    const trait=TRAITS.find(t=>t.name_en===name);
    return trait && {trait,count:counts[name],current:traitCurrentTier(trait,counts[name])};
  }).filter(Boolean).sort((a,b)=>{
    const ai=a.current?a.trait.tiers.indexOf(a.current):-1, bi=b.current?b.trait.tiers.indexOf(b.current):-1;
    return (b.current?1:0)-(a.current?1:0) || bi-ai || b.count-a.count;
  });
  const list=$('shareTraits');
  list.replaceChildren();
  if(!entries.length){ list.append(el('div','empty-note','棋盤上還沒有單位')); return; }
  entries.forEach(({trait,count,current:tier})=>{
    const row=el('div','trait-row'+(tier?'':' inactive'));
    row.append(el('div','trait-count-badge'+(tier?' tier-'+tier.color:''),count));
    const icon=image((trait.variants&&trait.variants[tier?tier.color:'gray'])||trait.file, trait.name);
    icon.className='trait-icon';
    const info=el('div','trait-info');
    info.append(el('div','trait-name',trait.name));
    const seq=el('div','trait-thresholds');
    trait.tiers.forEach((t,i)=>{
      if(i) seq.append(el('span','sep','›'));
      seq.append(el('span','thr'+(tier&&t.min===tier.min?' done tier-'+t.color:''),t.min));
    });
    info.append(seq);
    row.append(icon,info);
    list.append(row);
  });
}
function renderNotes(v){
  const parts=[comp.sharedNotes,v.notes].filter(t=>t&&t.trim());
  $('shareNotesPanel').hidden=!parts.length;
  $('shareNotes').textContent=parts.join('\n\n');
}
function renderAugments(){
  const wrap=$('shareAugs');
  wrap.replaceChildren();
  let any=false;
  TIER_ORDER.forEach(tier=>{
    const augs=AUGMENTS.filter(a=>comp.augmentTiers[a.id]===tier);
    if(!augs.length) return;
    any=true;
    const row=el('div','share-aug-row'), list=el('div','share-aug-list');
    row.append(el('div','share-aug-tier tier-'+tier.toLowerCase(),tier));
    augs.forEach(a=>{
      const item=el('div','share-aug');
      if(a.file) item.append(image(a.file,a.name));
      item.append(el('span','',a.name));
      list.append(item);
    });
    row.append(list);
    wrap.append(row);
  });
  $('shareAugPanel').hidden=!any;
}
function renderVariation(){
  $('shareVars').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.id===current.id));
  renderBoard(current); renderBench(current); renderTraits(current); renderNotes(current);
}
function showError(message){
  $('shareMain').hidden=true;
  $('btnSaveShared').hidden=true;
  $('shareName').textContent='陣容分享';
  $('shareError').hidden=false;
  $('shareError').textContent=message;
}
async function show(){
  if(!location.hash.slice(1)){ showError('這個連結沒有陣容資料。'); return; }
  const result=await shareDecode(location.hash, window.SHARE_CONFIG&&window.SHARE_CONFIG.season);
  if(result.error){ showError(shareErrorText(result)); return; }
  if(!result.comp){ showError('這是整個版本的資料，請在筆記本按「匯入」選檔案。'); return; }
  comp=result.comp;
  current=comp.variations.find(v=>v.id===comp.activeVariationId);
  const title=result.kind==='var' ? comp.name+'｜'+current.name : comp.name;
  document.title=title+'｜陣容分享';
  $('shareName').textContent=title;
  $('shareError').hidden=true;
  $('shareMain').hidden=false;
  $('btnSaveShared').hidden=false;
  const vars=$('shareVars');
  vars.replaceChildren();
  vars.hidden=comp.variations.length<2;
  comp.variations.forEach(v=>{
    const b=el('button','btn small',v.name);
    b.type='button'; b.dataset.id=v.id;
    b.onclick=()=>{ current=v; renderVariation(); };
    vars.append(b);
  });
  renderVariation();
  renderAugments();
}
$('btnSaveShared').onclick=async()=>{
  const btn=$('btnSaveShared');
  try{
    await navigator.clipboard.writeText(location.href);
    btn.textContent='已複製，到筆記本按「匯入」貼上';
  }catch(e){ btn.textContent='請複製網址，到筆記本按「匯入」貼上'; }
};
addEventListener('hashchange',show);
show();
