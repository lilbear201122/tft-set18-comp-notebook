"use strict";
/* ---------------- events ---------------- */
function startCompRename(){
  const comp=activeComp();
  const wrap=document.getElementById('compSelectWrap');
  const input=document.createElement('input');
  input.className='comp-name-edit';
  input.value=comp.name;
  wrap.innerHTML='';
  wrap.appendChild(input);
  input.focus(); input.select();
  const commit=()=>{
    const val=input.value.trim();
    if(val) comp.name=val;
    save(); renderAll();
  };
  input.onblur=commit;
  input.onkeydown=(ke)=>{
    if(ke.key==='Enter'){ ke.preventDefault(); commit(); }
    else if(ke.key==='Escape'){ ke.preventDefault(); renderAll(); }
  };
}
document.getElementById('btnNewComp').onclick=()=>{
  const ver=activeVersion();
  const nc={id:uid('comp'), name:'新陣容 '+(ver.compositions.length+1), rating:{}, augmentTiers:{}, activeVariationId:null, variations:[]};
  const v={id:uid('v'), name:'標準站位', cells:{}, bench:{}, notes:''};
  nc.variations.push(v); nc.activeVariationId=v.id;
  ver.compositions.push(nc);
  ver.activeCompId=nc.id;
  save(); renderAll();
  startCompRename();
};
document.getElementById('btnRenameComp').onclick=startCompRename;
document.getElementById('btnDeleteComp').onclick=()=>{
  const ver=activeVersion();
  if(ver.compositions.length<=1){ alert('至少要保留一個陣容。'); return; }
  if(!confirm('確定要刪除「'+activeComp().name+'」嗎？')) return;
  ver.compositions=ver.compositions.filter(c=>c.id!==ver.activeCompId);
  ver.activeCompId=ver.compositions[0].id;
  save(); renderAll();
};
document.getElementById('btnClearBoard').onclick=()=>{
  if(!confirm('清空目前組法的棋盤與備戰席？')) return;
  const v=activeVariation();
  v.cells={}; v.bench={};
  save(); renderAll();
};
document.getElementById('btnResetDemo').onclick=()=>{
  if(!confirm('這會清除目前所有本地資料並還原成示範內容，確定嗎？')) return;
  state=demoState(); save(); renderAll();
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

document.querySelectorAll('.tab-btn').forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
    btn.classList.add('active');
    const tab=btn.dataset.tab;   // augments | units | items
    document.getElementById(tab==='items' ? 'tab-units' : 'tab-'+tab).classList.add('active');
    currentTab=tab;
    if(tab==='units' || tab==='items'){
      paletteMode = tab==='items' ? 'item' : 'unit';
      document.getElementById('paletteSearch').placeholder = tab==='items' ? '搜尋道具…' : '搜尋單位…';
      renderPalette();
    }
  };
});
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
