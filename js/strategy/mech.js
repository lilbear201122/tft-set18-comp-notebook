"use strict";
/* ---------- 機制（唯讀的參考資料）---------- */
/* 資料來源：littlebuddybot.com 的 loot-distribution-system／loot-orb-contents／items 三張圖（18.3）。
   數字是我（Claude）用「各階段獨立抽，再限制野怪晶球組件總數在 11～15」估的，站上沒公開聯合機率。
   所以每格可能有幾個百分點誤差，方向可信。 */
const MECH=[
 {title:'裝備（組件數）',intro:'野怪晶球＋選秀（carousel）。選秀依站上範圍推算：到 stage 4 結束共 +3 個，其中 2-4 在 3-1 之前（假設為 2-4、3-4、4-4 各一個，待確認）。',blocks:[
  {h:'stage 4 結束時組件總數（含選秀）',
   note:'站上實際數字 14：33%／15：37%／16：20%／17：7%／18：2%，估計值很接近。',
   head:['組件總數','14','15','16','17','18'],
   rows:[['機率','30%','35%','23%','9%','3%']]},
  {h:'stage 1 的組件數 → stage 4 結束時有幾件',
   note:'開 5 個才有明顯訊號（92% 會有 16 件以上）。開 3 個（一般開）幾乎沒有資訊。只有 1 件的是 1 組件＋18 金，屬於錢開。',
   head:['stage 1 組件','開局','機率','14','15','16','17','18','16 件以上'],
   rows:[
    ['1','錢開（18 金）','2%','72%','23%','4%','0','0','5%'],
    ['2','錢開為主','16%','54%','33%','11%','2%','0','13%'],
    ['3','一般開','73%','29%','38%','23%','8%','1%','32%'],
    ['4','多裝開','3%','8%','27%','36%','22%','7%','65%'],
    ['5','多裝開','6%','0','8%','29%','39%','24%','92%']]},
  {h:'stage 1＋2 的野怪組件合計 → stage 4 結束時有幾件',
   note:'比只看 stage 1 準。一半的局合計是 5，這時最後多半停在 14～15 件。',
   head:['前兩階段野怪合計','機率','14','15','16','17','18','最後平均'],
   rows:[
    ['4 以下','11%','68%','26%','6%','0','0','14.4'],
    ['5','50%','42%','39%','15%','3%','0','14.8'],
    ['6','31%','12%','37%','35%','13%','3%','15.6'],
    ['7','5%','0','13%','38%','35%','13%','16.5'],
    ['8','2%','0','1%','15%','44%','41%','17.3']]},
  {h:'stage 1 的組件數 → 3-1 開打時有幾件（含 2-4 選秀）',
   note:'一費賭陣在 3-1 啟動，看這張。stage 2 野怪只會給 2 或 3 個，加上 2-4 選秀 1 個，所以 3-1 的件數只有兩種可能。',
   head:['stage 1 組件','開局','3-1 時多半是','平均'],
   rows:[
    ['1','錢開（18 金）','5 件 68%／4 件 32%','4.7'],
    ['2','錢開為主','6 件 54%／5 件 46%','5.5'],
    ['3','一般開','6 件 57%／7 件 43%','6.4'],
    ['4','多裝開','7 件 61%／8 件 39%','7.4'],
    ['5','多裝開','8 件 63%／9 件 37%','8.4']]},
  {h:'4-2 選海克斯：件數奇偶 → 最後是偶數的機率',
   note:'推論：兩個散件合成一件，所以想讓最後是偶數。4-2 之後會再進來「4-4 選秀 1 個＋stage 4 野怪」，野怪掉 3 或 5 個（奇數）合計 58%，加上選秀 1 個＝多進來偶數個，所以奇偶多半維持不變。結論：4-2 拿完是偶數比較好（68% vs 43%）；奇數時補一個散件湊偶數合理。只算野怪晶球＋選秀，不含海克斯／商店／鐵砧給的組件。',
   head:['4-2 拿完時件數','機率','最後偶數','最後奇數'],
   rows:[
    ['偶數','49%','68%','32%'],
    ['奇數','51%','43%','57%']]},
 ]},
];
function renderMech(){
  const box=document.getElementById('mechView'); box.textContent='';
  MECH.forEach(sec=>{
    box.append(el('h2',{style:'margin:0 0 4px;font-size:16px',text:sec.title}));
    box.append(el('p',{class:'hint',text:sec.intro}));
    sec.blocks.forEach(b=>{
      const t=el('table',{style:'border-collapse:collapse;font-size:12px'});
      t.append(el('tr',null,b.head.map(h=>el('th',{style:'padding:5px 10px;color:var(--text-dim);font-weight:600;text-align:center;border-bottom:1px solid var(--border)',text:h}))));
      b.rows.forEach(r=>t.append(el('tr',null,r.map((c,i)=>
        el('td',{style:'padding:5px 10px;text-align:center;border-bottom:1px solid var(--border-soft);'+(i===0?'font-weight:700':''),text:c})))));
      box.append(el('div',{class:'card',style:'margin-bottom:12px'},
        el('h3',{style:'margin:0;font-size:14px',text:b.h}),
        el('div',{style:'overflow-x:auto'},t),
        b.note?el('div',{class:'hint',text:b.note}):null));
    });
  });
}
/* 標題旁的淺灰副標：一句話說這個分頁在做什麼（原本是英文「Strategy Notes — Set 19 Prismatic Tour」，2026-12-14 改中文） */
const TAB_SUB={strategy:'只記特殊、容易忘的打法；一張卡一件事',tier:'陣容分級；拖曳卡片可以改評級',mech:'開局、組件數這類機制研究'};
function showTab(t){
  document.getElementById('strategyView').hidden=t!=='strategy';
  document.getElementById('tierView').hidden=t!=='tier';
  document.getElementById('mechView').hidden=t!=='mech';
  document.querySelector('.topbar h1').textContent={strategy:'策略紀錄',tier:'分級',mech:'機制'}[t]||'策略紀錄';
  document.querySelector('.topbar .sub').textContent=TAB_SUB[t]||TAB_SUB.strategy;
  if(t==='mech') renderMech();
  if(t==='tier'){ renderTier(); if(!tierLoaded) loadNotebook().then(renderTier); }
}

function render(){ renderVer(); renderSide(); renderQuickAdd(); renderCards(); }

