"use strict";
/* ---------------- 陣容評級：建議（五項分數算）＋自訂（2026-12-03 琛） ----------------
   陣容頁（index.html）和分級頁（strategy.html）都載入這一份，公式只在這裡改。
   comp.tierOverride 有值就用它，沒有就用建議；跟建議一樣不存（等於沒自訂）。
   五項分數改了、建議變了，自訂不動也不提醒。介面只在「實際 ≠ 建議」時標出建議。 */
/* 分數都照字面意義打：上限/下限是分數越高越好（1-5）；經濟要求/強化裝備依賴度/熱門度是分數越高越差（越貴/越依賴/越熱門），
   範圍縮成 1-3（細分到 1-5 太難拿捏），invert:true 的維度算分時系統會自動用 (max+1-分數) 反過來算，不用使用者自己換算。
   強化裝備依賴度多一個 X 選項，直接跳過 1-3 分級，代表「要特定強化才成立、太看運氣」。 */
const COMP_RATING_DIMS=[
  {key:'ceiling', label:'上限', weight:4.5, max:5, invert:false, lowHint:'普通', highHint:'版本最強'},
  {key:'floor', label:'下限', weight:4.5, max:5, invert:false, lowHint:'缺牌就崩', highHint:'缺牌也撐得住',
   /* 相對標準：跟「筆記裡收錄的其他陣容」比，不是跟理想名次比。滑過分數按鈕/標籤會顯示（完整說明見 評分標準.md） */
   levels:[
    '沒成型就是墊底（純賭）',
    '比多數陣容脆，缺關鍵牌就崩',
    '一般，缺了核心就只能吃分',
    '比多數陣容穩，有替代打法或能轉型',
    '這版最穩的一兩套，缺關鍵牌/裝備也能撐',
   ]},
  {key:'popularity', label:'熱門度', weight:0.3125, max:3, invert:true, lowHint:'冷門', highHint:'熱門常被搶'},
  {key:'economy', label:'經濟要求', weight:0.375, max:3, invert:true, lowHint:'便宜', highHint:'要全力拿經濟'},
  {key:'augmentDep', label:'強化裝備依賴度', weight:0.3125, max:3, invert:true, hasX:true, lowHint:'不挑', highHint:'有點挑'},
];
const COMP_TIER_ORDER={S:0, A:1, B:2, C:3, X:4};
function favorableScore(dim, raw){
  return dim.invert ? (dim.max+1-raw) : raw;
}
function suggestedCompTier(comp){   // 五項分數算出來的「建議」，沒評完回 null
  const r=comp.rating||{};
  if(COMP_RATING_DIMS.some(d=>!r[d.key])) return null; // not fully rated yet
  if(r.augmentDep==='X') return 'X'; // needs a specific rare augment -- too lucky-dependent to rank normally
  const totalWeight=COMP_RATING_DIMS.reduce((s,d)=>s+d.weight,0);
  const weightedFrac=COMP_RATING_DIMS.reduce((s,d)=>{
    const fav=favorableScore(d,r[d.key]);
    const frac=(fav-1)/(d.max-1); // normalize each dimension's own scale to 0..1 before weighting
    return s+frac*d.weight;
  },0);
  const avg=1+4*(weightedFrac/totalWeight); // rescale back to a 1..5 display range, 5=most favorable
  if(avg>=3.75) return 'S';
  if(avg>=3.25) return 'A';
  if(avg>=2.5) return 'B';
  return 'C';
}
const COMP_TIERS=['S','A','B','C','X'];
/* 實際評級：自訂優先，沒自訂用建議（沒評完回 null＝未評分） */
function computeCompTier(comp){
  const o=comp && comp.tierOverride;
  if(o && COMP_TIERS.includes(o)) return o;
  return suggestedCompTier(comp||{});
}
/* 實際評級跟建議不同（＝畫面要標出建議）。建議是未評分就不標。 */
function compTierDiffers(comp){
  const sug=suggestedCompTier(comp||{});
  return !!sug && computeCompTier(comp)!==sug;
}
/* 設評級：t 跟建議一樣或是 null 就清掉自訂。回傳有沒有改動。 */
function setCompTier(comp, t){
  const before=comp.tierOverride||null;
  const next=(t && COMP_TIERS.includes(t) && t!==suggestedCompTier(comp)) ? t : null;
  if(next) comp.tierOverride=next; else delete comp.tierOverride;
  return before!==next;
}
