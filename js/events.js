"use strict";
/* ---------------- events ---------------- */
/* 陣容改名：路徑上的陣容名換成輸入框（js/header.js 的 ⋯ → 改名、新增陣容後都叫這個） */
function startCompRename(){
  const comp=activeComp();
  const btn=document.getElementById('compPick');
  const input=document.createElement('input');
  input.className='comp-name-edit crumb-edit comp';
  input.value=comp.name;
  btn.hidden=true;
  btn.parentNode.insertBefore(input, btn);
  makeInlineEdit(input);
  input.focus(); input.select();
  let done=false;
  const finish=(keep)=>{
    if(done) return; done=true;
    const val=input.value.trim();
    if(keep && val) comp.name=val;
    input.remove(); btn.hidden=false;
    save(); renderAll();
  };
  input.onblur=()=>finish(true);
  input.onkeydown=(ke)=>{
    if(ke.key==='Enter'){ ke.preventDefault(); finish(true); }
    else if(ke.key==='Escape'){ ke.preventDefault(); finish(false); }
  };
}
function newComp(){
  const ver=activeVersion();
  const nc=blankComposition(ver.compositions.length+1);
  ver.compositions.push(nc);
  ver.activeCompId=nc.id;
  save(); renderAll();
  startCompRename();
}
function deleteComp(comp){
  const ver=activeVersion();
  comp=comp||activeComp();
  if(ver.compositions.length<=1){ alert('至少要保留一個陣容。'); return; }
  // 不跳確認（琛 2026-12-17 要求）：誤刪按 Ctrl+Z 復原（js/undo.js）
  ver.compositions=ver.compositions.filter(c=>c!==comp);
  if(!ver.compositions.some(c=>c.id===ver.activeCompId)) ver.activeCompId=ver.compositions[0].id;
  save(); renderAll();
}
document.getElementById('btnClearBoard').onclick=()=>{
  if(!confirm('清空目前組法的棋盤與備戰席？')) return;
  const v=activeVariation();
  v.cells={}; v.bench={}; delete v.summons; delete v.roles;
  save(); renderAll();
};
document.getElementById('btnTeamCode').onclick=async ()=>{
  const v=activeVariation();
  const {code, overflow, error}=generateTeamCode(v);
  if(error){ alert(error); return; }
  if(overflow) alert('棋盤上超過 10 隻，隊伍規劃器最多只能放 10 隻，代碼只取前 10 隻。');

  const btn=document.getElementById('btnTeamCode');
  try{
    await navigator.clipboard.writeText(code);
    const old=btn.textContent;
    btn.textContent='已複製!';
    setTimeout(()=>{ btn.textContent=old; }, 1500);
  }catch(e){
    /* 瀏覽器不給自動寫剪貼簿權限時的退路：借用匯出/匯入那個 modal，顯示代碼讓使用者自己全選複製 */
    modalTitle.textContent='陣容代碼（自動複製失敗，手動全選複製貼進遊戲隊伍規劃器）';
    modalText.value=code;
    modalText.readOnly=true;
    modalConfirm.style.display='none';
    document.getElementById('modalFilePick').style.display='none';
    backdrop.classList.add('open');
    modalText.focus(); modalText.select();
  }
};

document.querySelectorAll('#rarityToggle button').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll('#rarityToggle button').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    augmentRarityFilter=btn.dataset.rarity;
    renderAugmentTierBoard();
  };
});
document.getElementById('paletteSearch').oninput=renderPalette;
document.getElementById('augmentSearch').oninput=renderAugmentTierBoard;

/* export / import modal */
const backdrop=document.getElementById('modalBackdrop');
const modalTitle=document.getElementById('modalTitle');
const modalText=document.getElementById('modalText');
const modalConfirm=document.getElementById('modalConfirm');
