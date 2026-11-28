"use strict";
/* 公開分享頁：把網址 # 後面的陣容或組法畫成唯讀畫面（整個版本是檔案，不走這裡）。內容不可信，一律用 textContent。 */
const $=id=>document.getElementById(id);
const champById=new Map(CHAMPIONS.map(c=>[c.id,c]));
const itemById=new Map(ITEMS.map(i=>[i.id,i]));
const summonById=new Map((typeof SUMMONS!=='undefined'?SUMMONS:[]).map(s=>[s.apiName,s]));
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
/* 評分（2026-11-28 起分享會帶）：唯讀，樣子跟陣容頁一樣。維度定義是 js/comps.js COMP_RATING_DIMS 的精簡版，
   那邊加維度時這裡也要加（share-codec.js 的 SHARE_RATING_MAX 同樣要加）。 */
const RATING_DIMS=[
  {key:'ceiling', label:'上限', max:5, lowHint:'普通', highHint:'版本最強'},
  {key:'floor', label:'下限', max:5, lowHint:'缺牌就崩', highHint:'缺牌也撐得住'},
  {key:'popularity', label:'熱門度', max:3, lowHint:'冷門', highHint:'熱門常被搶'},
  {key:'economy', label:'經濟要求', max:3, lowHint:'便宜', highHint:'要三星5費/頂裝'},
  {key:'augmentDep', label:'強化裝備依賴度', max:3, lowHint:'不挑', highHint:'有點挑', extraX:true},
];
function renderRating(){
  const wrap=$('shareRating');
  wrap.className='share-rating';
  wrap.replaceChildren();
  const r=comp.rating||{};
  RATING_DIMS.forEach(dim=>{
    const row=el('div','rating-row');
    row.append(el('span','rlabel',dim.label));
    const scale=el('div','rating-scale');
    scale.append(el('span','rating-end',dim.lowHint));
    const btns=el('div','rating-btns');
    for(let n=1;n<=dim.max;n++) btns.append(el('span','rating-btn'+(r[dim.key]===n?' on':''),String(n)));
    if(dim.extraX) btns.append(el('span','rating-btn rating-btn-x'+(r[dim.key]==='X'?' on':''),'X'));
    scale.append(btns, el('span','rating-end',dim.highHint));
    row.append(scale);
    wrap.append(row);
  });
}
/* 這個組法選了哪一組合作：照陣容頁的合作列，列出成員頭像（索娜本來就有，不另外畫） */
function renderCollab(v){
  const old=document.querySelector('.share-collab');
  if(old) old.remove();
  if(!Array.isArray(v.collab) || !v.collab.length) return;
  const strip=el('div','share-collab');
  const ct=TRAITS.find(t=>t.name_en===COLLAB);
  if(ct){ const icon=image((ct.variants&&ct.variants.gold)||ct.file, '合作'); icon.className='cs-icon'; strip.append(icon); }
  v.collab.map(id=>champById.get(id)).filter(Boolean).sort((a,b)=>a.cost-b.cost).forEach(c=>{
    const img=image(c.file, c.name);
    img.style.setProperty('--cc', COST_COLORS[c.cost]);
    strip.append(img);
  });
  const head=document.querySelector('.traits-head');
  head.after(strip);
}
function renderNotes(v){
  $('shareNotesComp').textContent=(comp.sharedNotes||'').trim();   // 左＝陣容共用、右＝這個組法，位置跟陣容頁一樣；沒有就留空
  $('shareNotesVar').textContent=(v.notes||'').trim();
}
const EXTRA_POPULATION_COST={elder_dragon:2};   // 跟 js/board.js 同一份（分享頁不載那支）
function renderPopulation(v){
  let n=0;
  Object.values(v.cells).forEach(cell=>{ n+=EXTRA_POPULATION_COST[cell.champ]||1; });
  $('sharePop').textContent='人口 '+n;
}
/* 海克斯分級：用跟陣容頁一樣的分級表（S～D 一列一列，沒放東西的分級也留著空白列） */
const TIER_DEFS=[{key:'S',color:'var(--tier-s)'},{key:'A',color:'var(--tier-a)'},{key:'B',color:'var(--tier-b)'},
                 {key:'C',color:'var(--tier-c)'},{key:'D',color:'var(--tier-d)'}];
function renderAugments(){
  const wrap=$('shareAugs');
  wrap.replaceChildren();
  const board=el('div','tier-board');
  TIER_DEFS.forEach(def=>{
    const row=el('div','tier-row'), label=el('div','tier-label',def.key);
    label.style.background=def.color;
    const chips=el('div','tier-chips-row');
    AUGMENTS.filter(a=>comp.augmentTiers[a.id]===def.key).forEach(a=>{
      const item=el('div','tier-aug'), icon=el('div','tier-aug-icon');
      if(a.file) icon.append(image(a.file,a.name));
      else icon.append(el('span','',a.name.slice(0,2)));
      item.title=a.name;
      item.append(icon, el('div','tier-aug-name',a.name));
      chips.append(item);
    });
    row.append(label, chips);
    board.append(row);
  });
  wrap.append(board);
}
function renderVariation(){
  $('shareVars').querySelectorAll('.var-chip').forEach(b=>b.classList.toggle('active',b.dataset.id===current.id));
  renderBoard(current); renderBench(current); renderTraits(current); renderNotes(current); renderPopulation(current); renderCollab(current);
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
  const vars=$('shareVars');   // 組法列：跟陣容頁一樣的分段按鈕
  vars.replaceChildren();
  const slot=el('div','var-slot'), seg=el('div','var-seg');
  seg.style.gridTemplateColumns='repeat('+comp.variations.length+', minmax(0,1fr))';
  comp.variations.forEach(v=>{
    const chip=el('div','var-chip');
    chip.dataset.id=v.id;
    chip.append(el('span','name',v.name));
    chip.onclick=()=>{ current=v; renderVariation(); };
    seg.append(chip);
  });
  slot.append(seg); vars.append(slot);
  renderVariation();
  renderAugments();
  renderRating();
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
