"use strict";
/* ---------------- global render ---------------- */
function renderCompRating(){
  const comp=activeComp();
  comp.rating=comp.rating||{};
  const wrap=document.getElementById('compRating');
  wrap.innerHTML='';
  COMP_RATING_DIMS.forEach(dim=>{
    const row=document.createElement('div'); row.className='rating-row';
    const label=document.createElement('span'); label.className='rlabel'; label.textContent=dim.label;
    label.title=dim.levels
      ? dim.label+'（跟筆記裡其他陣容比）：\n'+dim.levels.map((t,i)=>(i+1)+'分＝'+t).join('\n')
      : dim.label+'：1分＝'+dim.lowHint+'，'+dim.max+'分＝'+dim.highHint;
    row.appendChild(label);
    const scale=document.createElement('div'); scale.className='rating-scale';
    const lo=document.createElement('span'); lo.className='rating-end'; lo.textContent=dim.lowHint;
    scale.appendChild(lo);
    const btns=document.createElement('div'); btns.className='rating-btns';
    for(let n=1;n<=dim.max;n++){
      const b=document.createElement('button');
      b.type='button';
      b.className='rating-btn'+(comp.rating[dim.key]===n?' on':'');
      b.textContent=n;
      b.title=dim.levels
        ? n+'分：'+dim.levels[n-1]
        : n+'分'+(n===1?'（'+dim.lowHint+'）':n===dim.max?'（'+dim.highHint+'）':'');
      if(NB_FEAT.edit) b.onclick=()=>{
        comp.rating[dim.key] = (comp.rating[dim.key]===n) ? null : n;
        save(); renderCompRating(); renderCompBar();
      };
      btns.appendChild(b);
    }
    if(dim.hasX){
      const x=document.createElement('button');
      x.type='button';
      x.className='rating-btn rating-btn-x'+(comp.rating[dim.key]==='X'?' on':'');
      x.textContent='X';
      x.title='要特定強化才成立，太看運氣，直接歸 X 級';
      if(NB_FEAT.edit) x.onclick=()=>{
        comp.rating[dim.key] = (comp.rating[dim.key]==='X') ? null : 'X';
        save(); renderCompRating(); renderCompBar();
      };
      btns.appendChild(x);
    }
    scale.appendChild(btns);
    const hi=document.createElement('span'); hi.className='rating-end'; hi.textContent=dim.highHint;
    scale.appendChild(hi);
    row.appendChild(scale);
    wrap.appendChild(row);
  });
}

function renderAll(){
  if(typeof syncSummons==='function' && syncSummons(activeVariation())) save();   // 樂器、煉獄偶像跟著羈絆自己彈上棋盤（js/summons.js）
  renderVersionBar();
  renderCompBar();
  renderCompRating();
  renderBoard();
  renderBench();
  renderTraits();
  renderCollabBtn();
  renderAugmentTierBoard();
  renderPalette();
  renderNotes();
  renderLinks();
  if(typeof fitRow2==='function') fitRow2();   // 上排高度可能變了（js/row2.js）
}
