"use strict";
/* ---------------- TFT 資料的共用設定和小工具（遊戲資料本身在 js/data-generated.js，產生的、不要手改）。原說明：CHAMPIONS／TRAITS／AUGMENTS 由 data/*.py 產生、ITEMS 由 data/build_items.py 從 ../遊戲資料/ 產生、TEAM_CODE_* 由 ../陣容代碼工具/team_code.py 同步；這幾行不要手改 ---------------- */
const COST_COLORS = {1:'var(--cost1)',2:'var(--cost2)',3:'var(--cost3)',4:'var(--cost4)',5:'var(--cost5)',6:'var(--cost6)',7:'var(--cost7)'};
function matchesSearch(entity, q){
  if(!q) return true;
  return entity.name.toLowerCase().includes(q) || (entity.name_en && entity.name_en.toLowerCase().includes(q))
    || (typeof aliasHit==='function' && aliasHit(entity.apiName, q));   // 俗稱（js/aliases.js）
}
const ITEM_CATEGORY_ORDER = ['completed','artifact','emblem','support'];   // 選擇器只列這四類（半成品、聖光、棋手專屬、消耗品不放）
const ITEM_CATEGORY_LABELS = {   // 分類由 遊戲資料/items.py 依遊戲標籤決定；ITEMS 由 data/build_items.py 產生
  component:'半成品', completed:'一般裝備', artifact:'神器', radiant:'聖光裝備',
  emblem:'紋章', support:'輔助裝', tactician:'棋手專屬', consumable:'消耗品'
};

/* 一般裝備在選擇器裡的排序：坦裝 → AD 裝 → AP 裝（2026-11-27 使用者要求，只排序不分區）。
   手寫的分法（照 TFT 慣用的定位，不照合成材料硬算：嗜血者、夜色是 AD，寶石手套、納什是 AP）；換季有新裝備沒列到，就看合成材料多數決。 */
const ITEM_ROLE={
  tank:['bramble_vest','dragon_s_claw','gargoyle_stoneplate','sunfire_cape','warmog_s_armor','evenshroud','crownguard','protector_s_vow','spirit_visage','steadfast_heart','adaptive_helm','ionic_spark','titan_s_resolve'],
  ad:['deathblade','infinity_edge','giant_slayer','last_whisper','red_buff','kraken_s_fury','bloodthirster','edge_of_night','sterak_s_gage','striker_s_flail','hand_of_justice','guinsoo_s_rageblade','quicksilver','thief_s_gloves'],
  ap:['rabadon_s_deathcap','archangel_s_staff','blue_buff','jeweled_gauntlet','hextech_gunblade','morellonomicon','nashor_s_tooth','spear_of_shojin','void_staff'],
};
const ITEM_ROLE_COMPONENT={chain_vest:'tank',negatron_cloak:'tank',giant_s_belt:'tank',b_f_sword:'ad',recurve_bow:'ad',sparring_gloves:'ad',needlessly_large_rod:'ap',tear_of_the_goddess:'ap'};
function itemRoleRank(it){
  const order=['tank','ad','ap'];
  for(let i=0;i<order.length;i++){ const k=ITEM_ROLE[order[i]].indexOf(it.id); if(k>=0) return i*100+k; }
  const n={tank:0,ad:0,ap:0}; (it.from||[]).forEach(c=>{ if(ITEM_ROLE_COMPONENT[c]) n[ITEM_ROLE_COMPONENT[c]]++; });
  const r=order.reduce((a,b)=>n[b]>n[a]?b:a,'tank');
  return order.indexOf(r)*100+99;
}
const BOARD_COLS=7, BOARD_ROWS=4, BENCH_SIZE=9;
const HEX_W=80, HEX_H=92;
