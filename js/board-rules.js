"use strict";
/* 羈絆怎麼算（不碰畫面，筆記本和公開分享頁共用）：合作、紋章、羈絆計數、目前門檻。 */
const COLLAB='Collab';
const COLLAB_ID_BY_API=Object.fromEntries(CHAMPIONS.filter(c=>c.apiName).map(c=>[c.apiName, c.id]));
function collabIds(apiNames){ return (apiNames||[]).map(a=>COLLAB_ID_BY_API[a]).filter(Boolean); }
const COLLAB_INNATE_IDS=new Set(collabIds(typeof COLLAB_INNATE==='undefined'?[]:COLLAB_INNATE));   // 本身就有合作的英雄

function championTraits(champ, v){
  const base=(champ.traits_en||champ.traits).filter(t=>t!==COLLAB);
  const has=COLLAB_INNATE_IDS.has(champ.id) || (v && Array.isArray(v.collab) && v.collab.includes(champ.id));
  if(has && TRAITS.some(t=>t.name_en===COLLAB)) base.push(COLLAB);
  return base;
}

/* emblem items grant their wearer membership in the matching trait, e.g. "Executioner Emblem" -> "Executioner" */
const EMBLEM_TRAIT_MAP={};
ITEMS.forEach(it=>{
  if(it.cat==='emblem' && it.trait){ EMBLEM_TRAIT_MAP[it.id]=it.trait; }   // build_items.py 已對好羈絆（K/DA ↔ K|DA）
  else if(it.cat==='emblem' && it.name_en && it.name_en.endsWith(' Emblem')){
    EMBLEM_TRAIT_MAP[it.id]=it.name_en.slice(0,-' Emblem'.length);
  }
});
/* some units count as more than one member of a trait (e.g. Elder Dragon counts double for Riftbeast) */
const TRAIT_COUNT_OVERRIDE={ elder_dragon:{ 'Riftbeast':2 } };
function traitCountFor(champId, traitNameEn){
  const o=TRAIT_COUNT_OVERRIDE[champId];
  return (o && o[traitNameEn]) || 1;
}
function effectiveTraitsFor(champ, cellData, v){
  const traits=new Set(championTraits(champ, v));   // 合作看站位版本設定（js/collab.js）
  (cellData.items||[]).forEach(itemId=>{
    const grantedTrait=EMBLEM_TRAIT_MAP[itemId];
    if(grantedTrait) traits.add(grantedTrait);
  });
  return traits;
}
/* 盤面上每個羈絆幾人（英文名 → 人數）；備戰席不算 */
function traitCounts(v){
  const counts={};
  Object.values(v.cells||{}).forEach(cd=>{
    const champ=CHAMPIONS.find(c=>c.id===cd.champ);
    if(champ) effectiveTraitsFor(champ,cd,v).forEach(t=>counts[t]=(counts[t]||0)+traitCountFor(cd.champ,t));
  });
  return counts;
}
function traitCurrentTier(trait, count){
  let best=null;
  (trait.tiers||[]).forEach(t=>{ if(count>=t.min) best=t; });
  return best;
}

