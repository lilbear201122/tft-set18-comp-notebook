(function(){
"use strict";

/* ---------------- TFT Set 18 data (scraped from MetaTFT, images stored locally under assets/) ---------------- */
const COST_COLORS = {1:'var(--cost1)',2:'var(--cost2)',3:'var(--cost3)',4:'var(--cost4)',5:'var(--cost5)'};
function matchesSearch(entity, q){
  if(!q) return true;
  return entity.name.toLowerCase().includes(q) || (entity.name_en && entity.name_en.toLowerCase().includes(q));
}
const ITEM_CATEGORY_ORDER = ['component','completed','artifact','radiant','emblem','tactician','consumable'];
const ITEM_CATEGORY_LABELS = {
  component:'半成品', completed:'一般裝備', artifact:'Artifact', radiant:'聖輝裝備',
  emblem:'紋章', tactician:'戰術大師專屬', consumable:'消耗品'
};

const CHAMPIONS = [{"id":"akali","name":"阿卡莉","name_en":"Akali","cost":1,"traits":["地獄火使者","幻化者","劫肆者"],"traits_en":["Inferno","Adaptor","Ravager"],"file":"assets/champions/akali.png"},{"id":"camille","name":"卡蜜兒","name_en":"Camille","cost":1,"traits":["女巫","劫肆者"],"traits_en":["Coven","Ravager"],"file":"assets/champions/camille.png"},{"id":"cinderling","name":"樹精","name_en":"Cinderling","cost":1,"traits":["峽谷巨獸","獵手"],"traits_en":["Riftbeast","Hunter"],"file":"assets/champions/cinderling.png"},{"id":"karma","name":"卡瑪","name_en":"Karma","cost":1,"traits":["盛放繁花","術士"],"traits_en":["Blossom","Spellweaver"],"file":"assets/champions/karma.png"},{"id":"kobuko","name":"柯布柯","name_en":"Kobuko","cost":1,"traits":["百戰老兵","武鬥家"],"traits_en":["Sprykin","Brawler"],"file":"assets/champions/kobuko.png"},{"id":"leona","name":"雷歐娜","name_en":"Leona","cost":1,"traits":["日輝之光","捍衛者"],"traits_en":["Solar","Defender"],"file":"assets/champions/leona.png"},{"id":"ornn","name":"鄂爾","name_en":"Ornn","cost":1,"traits":["神木精靈","捍衛者"],"traits_en":["Elderwood","Defender"],"file":"assets/champions/ornn.png"},{"id":"pebbles","name":"小石子","name_en":"Pebbles","cost":1,"traits":["峽谷巨獸","神諭者"],"traits_en":["Riftbeast","Invoker"],"file":"assets/champions/pebbles.png"},{"id":"rakan","name":"銳空","name_en":"Rakan","cost":1,"traits":["妖精","重裝戰士","先鋒戰士"],"traits_en":["Fae","Juggernaut","Vanguard"],"file":"assets/champions/rakan.png"},{"id":"rek_sai","name":"雷珂煞","name_en":"Rek'Sai","cost":1,"traits":["黑荊棘","武鬥家"],"traits_en":["Blackthorn","Brawler"],"file":"assets/champions/rek_sai.png"},{"id":"varus","name":"法洛士","name_en":"Varus","cost":1,"traits":["地獄火使者","速射"],"traits_en":["Inferno","Rapidfire"],"file":"assets/champions/varus.png"},{"id":"veigar","name":"維迦","name_en":"Veigar","cost":1,"traits":["黑荊棘","百戰老兵","術士"],"traits_en":["Blackthorn","Sprykin","Spellweaver"],"file":"assets/champions/veigar.png"},{"id":"xayah","name":"剎雅","name_en":"Xayah","cost":1,"traits":["神木精靈","妖精","速射"],"traits_en":["Elderwood","Fae","Rapidfire"],"file":"assets/champions/xayah.png"},{"id":"yorick","name":"約瑞科","name_en":"Yorick","cost":1,"traits":["盛放繁花","重裝戰士","喚物大師"],"traits_en":["Blossom","Juggernaut","Summoner"],"file":"assets/champions/yorick.png"},{"id":"alistar","name":"亞歷斯塔","name_en":"Alistar","cost":2,"traits":["神木精靈","武鬥家"],"traits_en":["Elderwood","Brawler"],"file":"assets/champions/alistar.png"},{"id":"caitlyn","name":"凱特琳","name_en":"Caitlyn","cost":2,"traits":["女巫","獵手"],"traits_en":["Coven","Hunter"],"file":"assets/champions/caitlyn.png"},{"id":"elise","name":"伊莉絲","name_en":"Elise","cost":2,"traits":["女巫","先鋒戰士"],"traits_en":["Coven","Vanguard"],"file":"assets/champions/elise.png"},{"id":"gromp","name":"啾吉","name_en":"Gromp","cost":2,"traits":["峽谷巨獸","幻化者"],"traits_en":["Riftbeast","Adaptor"],"file":"assets/champions/gromp.png"},{"id":"kayle","name":"凱爾","name_en":"Kayle","cost":2,"traits":["日輝之光","速射"],"traits_en":["Solar","Rapidfire"],"file":"assets/champions/kayle.png"},{"id":"leblanc","name":"勒布朗","name_en":"LeBlanc","cost":2,"traits":["神木精靈","術士"],"traits_en":["Elderwood","Spellweaver"],"file":"assets/champions/leblanc.png"},{"id":"murkwolf","name":"魔狼","name_en":"Murkwolf","cost":2,"traits":["峽谷巨獸","劫肆者"],"traits_en":["Riftbeast","Ravager"],"file":"assets/champions/murkwolf.png"},{"id":"scuttlecrab","name":"河蟹","name_en":"Scuttlecrab","cost":2,"traits":["峽谷巨獸","重裝戰士"],"traits_en":["Riftbeast","Juggernaut"],"file":"assets/champions/scuttlecrab.png"},{"id":"sejuani","name":"史瓦妮","name_en":"Sejuani","cost":2,"traits":["日輝之光","重裝戰士"],"traits_en":["Solar","Juggernaut"],"file":"assets/champions/sejuani.png"},{"id":"shen","name":"慎","name_en":"Shen","cost":2,"traits":["地獄火使者","捍衛者"],"traits_en":["Inferno","Defender"],"file":"assets/champions/shen.png"},{"id":"teemo","name":"提摩","name_en":"Teemo","cost":2,"traits":["百戰老兵","神諭者"],"traits_en":["Sprykin","Invoker"],"file":"assets/champions/teemo.png"},{"id":"warwick","name":"沃維克","name_en":"Warwick","cost":2,"traits":["黑荊棘","劫肆者"],"traits_en":["Blackthorn","Ravager"],"file":"assets/champions/warwick.png"},{"id":"yunara","name":"尤娜拉","name_en":"Yunara","cost":2,"traits":["盛放繁花","處刑者"],"traits_en":["Blossom","Executioner"],"file":"assets/champions/yunara.png"},{"id":"azir","name":"阿祈爾","name_en":"Azir","cost":3,"traits":["黑荊棘","處刑者","喚物大師"],"traits_en":["Blackthorn","Executioner","Summoner"],"file":"assets/champions/azir.png"},{"id":"cassiopeia","name":"卡莎碧雅","name_en":"Cassiopeia","cost":3,"traits":["女巫","術士"],"traits_en":["Coven","Spellweaver"],"file":"assets/champions/cassiopeia.png"},{"id":"diana","name":"黛安娜","name_en":"Diana","cost":3,"traits":["月光使者","劫肆者","先鋒戰士"],"traits_en":["Lunar","Ravager","Vanguard"],"file":"assets/champions/diana.png"},{"id":"fiddlesticks","name":"費德提克","name_en":"Fiddlesticks","cost":3,"traits":["絕命花華","捍衛者","術士"],"traits_en":["Flora Fatalis","Defender","Spellweaver"],"file":"assets/champions/fiddlesticks.png"},{"id":"hecarim","name":"赫克林","name_en":"Hecarim","cost":3,"traits":["神木精靈","先鋒戰士"],"traits_en":["Elderwood","Vanguard"],"file":"assets/champions/hecarim.png"},{"id":"kha_zix","name":"卡力斯","name_en":"Kha'Zix","cost":3,"traits":["仇敵"],"traits_en":["Rival"],"file":"assets/champions/kha_zix.png"},{"id":"kog_maw","name":"寇格魔","name_en":"Kog'Maw","cost":3,"traits":["腐蝕","幻化者","神諭者"],"traits_en":["Caustic","Adaptor","Invoker"],"file":"assets/champions/kog_maw.png"},{"id":"krug","name":"石怪","name_en":"Krug","cost":3,"traits":["峽谷巨獸","武鬥家"],"traits_en":["Riftbeast","Brawler"],"file":"assets/champions/krug.png"},{"id":"mama_beak","name":"巨喙鳥媽媽","name_en":"Mama Beak","cost":3,"traits":["峽谷巨獸","喚物大師","速射"],"traits_en":["Riftbeast","Summoner","Rapidfire"],"file":"assets/champions/mama_beak.png"},{"id":"master_yi","name":"易大師","name_en":"Master Yi","cost":3,"traits":["盛放繁花","幻化者"],"traits_en":["Blossom","Adaptor"],"file":"assets/champions/master_yi.png"},{"id":"rammus","name":"拉姆斯","name_en":"Rammus","cost":3,"traits":["百戰老兵","捍衛者"],"traits_en":["Sprykin","Defender"],"file":"assets/champions/rammus.png"},{"id":"rengar","name":"雷葛爾","name_en":"Rengar","cost":3,"traits":["仇敵"],"traits_en":["Rival"],"file":"assets/champions/rengar.png"},{"id":"tristana","name":"崔絲塔娜","name_en":"Tristana","cost":3,"traits":["妖精","百戰老兵","獵手"],"traits_en":["Fae","Sprykin","Hunter"],"file":"assets/champions/tristana.png"},{"id":"vi","name":"菲艾","name_en":"Vi","cost":3,"traits":["野性","重裝戰士"],"traits_en":["Primal","Juggernaut"],"file":"assets/champions/vi.png"},{"id":"ahri","name":"阿璃","name_en":"Ahri","cost":4,"traits":["盛放繁花","術士"],"traits_en":["Blossom","Spellweaver"],"file":"assets/champions/ahri.png"},{"id":"amumu","name":"阿姆姆","name_en":"Amumu","cost":4,"traits":["地獄火使者","重裝戰士"],"traits_en":["Inferno","Juggernaut"],"file":"assets/champions/amumu.png"},{"id":"aphelios","name":"亞菲利歐","name_en":"Aphelios","cost":4,"traits":["月光使者","速射"],"traits_en":["Lunar","Rapidfire"],"file":"assets/champions/aphelios.png"},{"id":"brambleback","name":"樹精長老","name_en":"Brambleback","cost":4,"traits":["峽谷巨獸","劫肆者"],"traits_en":["Riftbeast","Ravager"],"file":"assets/champions/brambleback.png"},{"id":"ezreal","name":"伊澤瑞爾","name_en":"Ezreal","cost":4,"traits":["神木精靈","處刑者"],"traits_en":["Elderwood","Executioner"],"file":"assets/champions/ezreal.png"},{"id":"lillia","name":"莉莉亞","name_en":"Lillia","cost":4,"traits":["妖精","捍衛者"],"traits_en":["Fae","Defender"],"file":"assets/champions/lillia.png"},{"id":"malphite","name":"墨菲特","name_en":"Malphite","cost":4,"traits":["黑荊棘","巨岩壁壘"],"traits_en":["Blackthorn","Monolith"],"file":"assets/champions/malphite.png"},{"id":"morgana","name":"魔甘娜","name_en":"Morgana","cost":4,"traits":["女巫","神諭者"],"traits_en":["Coven","Invoker"],"file":"assets/champions/morgana.png"},{"id":"nidalee","name":"奈德麗","name_en":"Nidalee","cost":4,"traits":["野性","幻化者"],"traits_en":["Primal","Adaptor"],"file":"assets/champions/nidalee.png"},{"id":"sentinel","name":"守望者","name_en":"Sentinel","cost":4,"traits":["峽谷巨獸","先鋒戰士","神諭者"],"traits_en":["Riftbeast","Vanguard","Invoker"],"file":"assets/champions/sentinel.png"},{"id":"sett","name":"賽特","name_en":"Sett","cost":4,"traits":["盛放繁花","武鬥家"],"traits_en":["Blossom","Brawler"],"file":"assets/champions/sett.png"},{"id":"sivir","name":"希維爾","name_en":"Sivir","cost":4,"traits":["野性","獵手"],"traits_en":["Primal","Hunter"],"file":"assets/champions/sivir.png"},{"id":"soraka","name":"索拉卡","name_en":"Soraka","cost":4,"traits":["絕命花華","處刑者"],"traits_en":["Flora Fatalis","Executioner"],"file":"assets/champions/soraka.png"},{"id":"zyra","name":"枷蘿","name_en":"Zyra","cost":4,"traits":["荊棘少女","喚物大師"],"traits_en":["Thornmaiden","Summoner"],"file":"assets/champions/zyra.png"},{"id":"alune","name":"亞盧妮","name_en":"Alune","cost":5,"traits":["調節","月光使者","術士"],"traits_en":["Attuned","Lunar","Spellweaver"],"file":"assets/champions/alune.png"},{"id":"ashe","name":"艾希","name_en":"Ashe","cost":5,"traits":["盛放繁花","獵手"],"traits_en":["Blossom","Hunter"],"file":"assets/champions/ashe.png"},{"id":"draven","name":"達瑞文","name_en":"Draven","cost":5,"traits":["賞金獵手"],"traits_en":["Bounty Seeker"],"file":"assets/champions/draven.png"},{"id":"elder_dragon","name":"遠古巨龍","name_en":"Elder Dragon","cost":5,"traits":["頂尖掠食者","峽谷巨獸"],"traits_en":["Apex Predator","Riftbeast"],"file":"assets/champions/elder_dragon.png"},{"id":"gnar","name":"吶兒","name_en":"Gnar","cost":5,"traits":["神木精靈","百戰老兵","武鬥家"],"traits_en":["Elderwood","Sprykin","Brawler"],"file":"assets/champions/gnar.png"},{"id":"ivern","name":"埃爾文","name_en":"Ivern","cost":5,"traits":["綠林"],"traits_en":["Greenfather"],"file":"assets/champions/ivern.png"},{"id":"kennen","name":"凱能","name_en":"Kennen","cost":5,"traits":["地獄火使者","處刑者"],"traits_en":["Inferno","Executioner"],"file":"assets/champions/kennen.png"},{"id":"lux","name":"拉克絲","name_en":"Lux","cost":5,"traits":["聖靈使"],"traits_en":["Avatar"],"file":"assets/champions/lux.png"},{"id":"maokai","name":"茂凱","name_en":"Maokai","cost":5,"traits":["原始林","重裝戰士"],"traits_en":["Old Growth","Juggernaut"],"file":"assets/champions/maokai.png"},{"id":"taric","name":"塔里克","name_en":"Taric","cost":5,"traits":["翡翠化身","先鋒戰士"],"traits_en":["Emerald Aspect","Vanguard"],"file":"assets/champions/taric.png"}];
const ITEMS = [{"id":"radiant_health_potion","name":"聖光生命藥水","name_en":"Radiant Health Potion","cat":"radiant","file":"assets/items/radiant_health_potion.png"},{"id":"wit_s_end","name":"智慧末刃","name_en":"Wit's End","cat":"artifact","file":"assets/items/wit_s_end.png"},{"id":"flickerblades","name":"閃刃","name_en":"Flickerblades","cat":"artifact","file":"assets/items/flickerblades.png"},{"id":"radiant_mana_potion","name":"聖光魔力藥水","name_en":"Radiant Mana Potion","cat":"radiant","file":"assets/items/radiant_mana_potion.png"},{"id":"radiant_blast_potion","name":"聖光爆炸藥水","name_en":"Radiant Blast Potion","cat":"radiant","file":"assets/items/radiant_blast_potion.png"},{"id":"gargoyle_stoneplate","name":"石像鬼磐核","name_en":"Gargoyle Stoneplate","cat":"completed","file":"assets/items/gargoyle_stoneplate.png"},{"id":"lightshield_crest","name":"光盾之紋","name_en":"Lightshield Crest","cat":"artifact","file":"assets/items/lightshield_crest.png"},{"id":"lich_bane","name":"巫妖之禍","name_en":"Lich Bane","cat":"artifact","file":"assets/items/lich_bane.png"},{"id":"radiant_thief_s_gloves","name":"聖光竊賊手套","name_en":"Radiant Thief's Gloves","cat":"radiant","file":"assets/items/radiant_thief_s_gloves.png"},{"id":"radiant_blue_buff","name":"聖光藍Buff","name_en":"Radiant Blue Buff","cat":"radiant","file":"assets/items/radiant_blue_buff.png"},{"id":"radiant_adaptive_helm","name":"聖光適性神盔","name_en":"Radiant Adaptive Helm","cat":"radiant","file":"assets/items/radiant_adaptive_helm.png"},{"id":"hellfire_hatchet","name":"獄火手斧","name_en":"Hellfire Hatchet","cat":"artifact","file":"assets/items/hellfire_hatchet.png"},{"id":"radiant_bramble_vest","name":"聖光刺藤胸甲","name_en":"Radiant Bramble Vest","cat":"radiant","file":"assets/items/radiant_bramble_vest.png"},{"id":"talisman_of_ascension","name":"昇華護符","name_en":"Talisman of Ascension","cat":"artifact","file":"assets/items/talisman_of_ascension.png"},{"id":"eternal_pact","name":"永恆契約","name_en":"Eternal Pact","cat":"artifact","file":"assets/items/eternal_pact.png"},{"id":"dawncore","name":"破曉之核","name_en":"Dawncore","cat":"artifact","file":"assets/items/dawncore.png"},{"id":"blighting_jewel","name":"枯萎寶石","name_en":"Blighting Jewel","cat":"artifact","file":"assets/items/blighting_jewel.png"},{"id":"warmogs_armor","name":"好戰者鎧甲","name_en":"Warmogs Armor","cat":"completed","file":"assets/items/warmogs_armor.png"},{"id":"radiant_guinsoo_s_rageblade","name":"聖光鬼索的狂暴之刃","name_en":"Radiant Guinsoo's Rageblade","cat":"radiant","file":"assets/items/radiant_guinsoo_s_rageblade.png"},{"id":"radiant_giant_slayer","name":"聖光巨人殺手","name_en":"Radiant Giant Slayer","cat":"radiant","file":"assets/items/radiant_giant_slayer.png"},{"id":"seeker_s_armguard","name":"探索者護腕","name_en":"Seeker's Armguard","cat":"artifact","file":"assets/items/seeker_s_armguard.png"},{"id":"spear_of_shojin","name":"精進之矛","name_en":"Spear of Shojin","cat":"completed","file":"assets/items/spear_of_shojin.png"},{"id":"gold_collector","name":"金幣收藏家","name_en":"Gold Collector","cat":"artifact","file":"assets/items/gold_collector.png"},{"id":"radiant_striker_s_flail","name":"聖光打手連枷","name_en":"Radiant Striker's Flail","cat":"radiant","file":"assets/items/radiant_striker_s_flail.png"},{"id":"rapid_firecannon","name":"衝擊火炮","name_en":"Rapid Firecannon","cat":"artifact","file":"assets/items/rapid_firecannon.png"},{"id":"radiant_rabadon_s_deathcap","name":"聖光死亡之帽","name_en":"Radiant Rabadon's Deathcap","cat":"radiant","file":"assets/items/radiant_rabadon_s_deathcap.png"},{"id":"radiant_sterak_s_gage","name":"聖光史特拉克手套","name_en":"Radiant Sterak's Gage","cat":"radiant","file":"assets/items/radiant_sterak_s_gage.png"},{"id":"radiant_infinity_edge","name":"聖光無盡之刃","name_en":"Radiant Infinity Edge","cat":"radiant","file":"assets/items/radiant_infinity_edge.png"},{"id":"thief_s_gloves","name":"竊賊手套","name_en":"Thief's Gloves","cat":"completed","file":"assets/items/thief_s_gloves.png"},{"id":"radiant_kraken_s_fury","name":"聖光海妖之怒","name_en":"Radiant Kraken's Fury","cat":"radiant","file":"assets/items/radiant_kraken_s_fury.png"},{"id":"radiant_red_buff","name":"聖光紅Buff","name_en":"Radiant Red Buff","cat":"radiant","file":"assets/items/radiant_red_buff.png"},{"id":"spirit_visage","name":"振奮盔甲","name_en":"Spirit Visage","cat":"completed","file":"assets/items/spirit_visage.png"},{"id":"guinsoo_s_rageblade","name":"鬼索的狂暴之刃","name_en":"Guinsoo's Rageblade","cat":"completed","file":"assets/items/guinsoo_s_rageblade.png"},{"id":"radiant_edge_of_night","name":"聖光夜色緣界","name_en":"Radiant Edge of Night","cat":"radiant","file":"assets/items/radiant_edge_of_night.png"},{"id":"radiant_last_whisper","name":"聖光最後耳語","name_en":"Radiant Last Whisper","cat":"radiant","file":"assets/items/radiant_last_whisper.png"},{"id":"infinity_edge","name":"無盡之刃","name_en":"Infinity Edge","cat":"completed","file":"assets/items/infinity_edge.png"},{"id":"jeweled_gauntlet","name":"寶石手套","name_en":"Jeweled Gauntlet","cat":"completed","file":"assets/items/jeweled_gauntlet.png"},{"id":"radiant_morellonomicon","name":"聖光黑魔禁書","name_en":"Radiant Morellonomicon","cat":"radiant","file":"assets/items/radiant_morellonomicon.png"},{"id":"radiant_titan_s_resolve","name":"聖光泰坦的決意","name_en":"Radiant Titan's Resolve","cat":"radiant","file":"assets/items/radiant_titan_s_resolve.png"},{"id":"radiant_quicksilver","name":"聖光水銀兜帽","name_en":"Radiant Quicksilver","cat":"radiant","file":"assets/items/radiant_quicksilver.png"},{"id":"radiant_jeweled_gauntlet","name":"聖光寶石手套","name_en":"Radiant Jeweled Gauntlet","cat":"radiant","file":"assets/items/radiant_jeweled_gauntlet.png"},{"id":"giant_slayer","name":"巨人殺手","name_en":"Giant Slayer","cat":"completed","file":"assets/items/giant_slayer.png"},{"id":"red_buff","name":"紅Buff","name_en":"Red Buff","cat":"completed","file":"assets/items/red_buff.png"},{"id":"titanic_hydra","name":"泰坦九頭蛇","name_en":"Titanic Hydra","cat":"artifact","file":"assets/items/titanic_hydra.png"},{"id":"protector_s_vow","name":"保衛者之誓","name_en":"Protector's Vow","cat":"completed","file":"assets/items/protector_s_vow.png"},{"id":"void_gauntlet","name":"虛空武鬥場","name_en":"Void Gauntlet","cat":"artifact","file":"assets/items/void_gauntlet.png"},{"id":"mittens","name":"縮小手套","name_en":"Mittens","cat":"artifact","file":"assets/items/mittens.png"},{"id":"radiant_evenshroud","name":"聖光均等法衣","name_en":"Radiant Evenshroud","cat":"radiant","file":"assets/items/radiant_evenshroud.png"},{"id":"adaptive_helm","name":"適性神盔","name_en":"Adaptive Helm","cat":"completed","file":"assets/items/adaptive_helm.png"},{"id":"void_staff","name":"虛空之杖","name_en":"Void Staff","cat":"completed","file":"assets/items/void_staff.png"},{"id":"sunfire_cape","name":"日炎斗篷","name_en":"Sunfire Cape","cat":"completed","file":"assets/items/sunfire_cape.png"},{"id":"radiant_archangel_s_staff","name":"聖光大天使之杖","name_en":"Radiant Archangel's Staff","cat":"radiant","file":"assets/items/radiant_archangel_s_staff.png"},{"id":"crownguard","name":"皇冠守衛","name_en":"Crownguard","cat":"completed","file":"assets/items/crownguard.png"},{"id":"fishbones","name":"惡鯊火箭","name_en":"Fishbones","cat":"artifact","file":"assets/items/fishbones.png"},{"id":"rabadon_s_deathcap","name":"死亡之帽","name_en":"Rabadon's Deathcap","cat":"completed","file":"assets/items/rabadon_s_deathcap.png"},{"id":"blue_buff","name":"藍Buff","name_en":"Blue Buff","cat":"completed","file":"assets/items/blue_buff.png"},{"id":"zhonya_s_paradox","name":"中婭悖論之鐘","name_en":"Zhonya's Paradox","cat":"artifact","file":"assets/items/zhonya_s_paradox.png"},{"id":"the_indomitable","name":"不屈鬥魂","name_en":"The Indomitable","cat":"artifact","file":"assets/items/the_indomitable.png"},{"id":"edge_of_night","name":"夜色緣界","name_en":"Edge of Night","cat":"completed","file":"assets/items/edge_of_night.png"},{"id":"statikk_shiv","name":"史提克彈簧刀","name_en":"Statikk Shiv","cat":"artifact","file":"assets/items/statikk_shiv.png"},{"id":"radiant_nashor_s_tooth","name":"聖光納什之牙","name_en":"Radiant Nashor's Tooth","cat":"radiant","file":"assets/items/radiant_nashor_s_tooth.png"},{"id":"last_whisper","name":"最後耳語","name_en":"Last Whisper","cat":"completed","file":"assets/items/last_whisper.png"},{"id":"striker_s_flail","name":"打手連枷","name_en":"Striker's Flail","cat":"completed","file":"assets/items/striker_s_flail.png"},{"id":"infinity_force","name":"無盡之力","name_en":"Infinity Force","cat":"artifact","file":"assets/items/infinity_force.png"},{"id":"deathblade","name":"死神之刃","name_en":"Deathblade","cat":"completed","file":"assets/items/deathblade.png"},{"id":"silvermere_dawn","name":"銀織黎明","name_en":"Silvermere Dawn","cat":"artifact","file":"assets/items/silvermere_dawn.png"},{"id":"dragon_s_claw","name":"龍之爪","name_en":"Dragon's Claw","cat":"completed","file":"assets/items/dragon_s_claw.png"},{"id":"sterak_s_gage","name":"史特拉克手套","name_en":"Sterak's Gage","cat":"completed","file":"assets/items/sterak_s_gage.png"},{"id":"radiant_void_staff","name":"聖光虛空之杖","name_en":"Radiant Void Staff","cat":"radiant","file":"assets/items/radiant_void_staff.png"},{"id":"steadfast_heart","name":"堅定之心","name_en":"Steadfast Heart","cat":"completed","file":"assets/items/steadfast_heart.png"},{"id":"radiant_deathblade","name":"聖光死神之刃","name_en":"Radiant Deathblade","cat":"radiant","file":"assets/items/radiant_deathblade.png"},{"id":"hextech_gunblade","name":"海克斯科技槍刃","name_en":"Hextech Gunblade","cat":"completed","file":"assets/items/hextech_gunblade.png"},{"id":"evenshroud","name":"均等法衣","name_en":"Evenshroud","cat":"completed","file":"assets/items/evenshroud.png"},{"id":"morellonomicon","name":"黑魔禁書","name_en":"Morellonomicon","cat":"completed","file":"assets/items/morellonomicon.png"},{"id":"aegis_of_dawn","name":"黎明聖盾","name_en":"Aegis of Dawn","cat":"artifact","file":"assets/items/aegis_of_dawn.png"},{"id":"radiant_warmog_s_armor","name":"聖光好戰者鎧甲","name_en":"Radiant Warmog's Armor","cat":"radiant","file":"assets/items/radiant_warmog_s_armor.png"},{"id":"horizon_focus","name":"視界專注","name_en":"Horizon Focus","cat":"artifact","file":"assets/items/horizon_focus.png"},{"id":"radiant_ionic_spark","name":"聖光離子星火","name_en":"Radiant Ionic Spark","cat":"radiant","file":"assets/items/radiant_ionic_spark.png"},{"id":"archangel_s_staff","name":"大天使之杖","name_en":"Archangel's Staff","cat":"completed","file":"assets/items/archangel_s_staff.png"},{"id":"bramble_vest","name":"刺藤胸甲","name_en":"Bramble Vest","cat":"completed","file":"assets/items/bramble_vest.png"},{"id":"hand_of_justice","name":"正義手套","name_en":"Hand Of Justice","cat":"completed","file":"assets/items/hand_of_justice.png"},{"id":"radiant_spirit_visage","name":"聖光振奮盔甲","name_en":"Radiant Spirit Visage","cat":"radiant","file":"assets/items/radiant_spirit_visage.png"},{"id":"kraken_s_fury","name":"海妖之怒","name_en":"Kraken's Fury","cat":"completed","file":"assets/items/kraken_s_fury.png"},{"id":"titan_s_resolve","name":"泰坦的決意","name_en":"Titan's Resolve","cat":"completed","file":"assets/items/titan_s_resolve.png"},{"id":"ionic_spark","name":"離子星火","name_en":"Ionic Spark","cat":"completed","file":"assets/items/ionic_spark.png"},{"id":"aegis_of_dusk","name":"黃昏聖盾","name_en":"Aegis of Dusk","cat":"artifact","file":"assets/items/aegis_of_dusk.png"},{"id":"bloodthirster","name":"嗜血者","name_en":"Bloodthirster","cat":"completed","file":"assets/items/bloodthirster.png"},{"id":"luden_s_tempest","name":"盧登驟雨","name_en":"Luden's Tempest","cat":"artifact","file":"assets/items/luden_s_tempest.png"},{"id":"nashor_s_tooth","name":"納什之牙","name_en":"Nashor's Tooth","cat":"completed","file":"assets/items/nashor_s_tooth.png"},{"id":"radiant_spear_of_shojin","name":"聖光精進之矛","name_en":"Radiant Spear of Shojin","cat":"radiant","file":"assets/items/radiant_spear_of_shojin.png"},{"id":"radiant_sunfire_cape","name":"聖光日炎斗篷","name_en":"Radiant Sunfire Cape","cat":"radiant","file":"assets/items/radiant_sunfire_cape.png"},{"id":"quicksilver","name":"水銀兜帽","name_en":"Quicksilver","cat":"completed","file":"assets/items/quicksilver.png"},{"id":"mogul_smail","name":"權貴之甲","name_en":"Mogul'sMail","cat":"artifact","file":"assets/items/mogul_smail.png"},{"id":"radiant_hand_of_justice","name":"聖光正義手套","name_en":"Radiant Hand of Justice","cat":"radiant","file":"assets/items/radiant_hand_of_justice.png"},{"id":"manazane","name":"魔力之蘊","name_en":"Manazane","cat":"artifact","file":"assets/items/manazane.png"},{"id":"radiant_dragon_s_claw","name":"聖光龍之爪","name_en":"Radiant Dragon's Claw","cat":"radiant","file":"assets/items/radiant_dragon_s_claw.png"},{"id":"radiant_hextech_gunblade","name":"聖光海克斯科技槍刃","name_en":"Radiant Hextech Gunblade","cat":"radiant","file":"assets/items/radiant_hextech_gunblade.png"},{"id":"forbidden_idol","name":"禁忌之像","name_en":"Forbidden Idol","cat":"artifact","file":"assets/items/forbidden_idol.png"},{"id":"executioner_emblem","name":"處刑者徽章","name_en":"Executioner Emblem","cat":"emblem","file":"assets/items/executioner_emblem.png"},{"id":"brawler_emblem","name":"武鬥家徽章","name_en":"Brawler Emblem","cat":"emblem","file":"assets/items/brawler_emblem.png"},{"id":"radiant_protector_s_vow","name":"聖光保衛者之誓","name_en":"Radiant Protector's Vow","cat":"radiant","file":"assets/items/radiant_protector_s_vow.png"},{"id":"gambler_s_blade","name":"賭徒之刀","name_en":"Gambler's Blade","cat":"artifact","file":"assets/items/gambler_s_blade.png"},{"id":"flora_fatalis_emblem","name":"絕命花華徽章","name_en":"Flora Fatalis Emblem","cat":"emblem","file":"assets/items/flora_fatalis_emblem.png"},{"id":"invoker_emblem","name":"神諭者徽章","name_en":"Invoker Emblem","cat":"emblem","file":"assets/items/invoker_emblem.png"},{"id":"radiant_gargoyle_stoneplate","name":"聖光石像鬼磐核","name_en":"Radiant Gargoyle Stoneplate","cat":"radiant","file":"assets/items/radiant_gargoyle_stoneplate.png"},{"id":"tacticians_crown","name":"棋手皇冠","name_en":"Tacticians Crown","cat":"tactician","file":"assets/items/tacticians_crown.png"},{"id":"vanguard_emblem","name":"先鋒戰士徽章","name_en":"Vanguard Emblem","cat":"emblem","file":"assets/items/vanguard_emblem.png"},{"id":"hunter_emblem","name":"獵手徽章","name_en":"Hunter Emblem","cat":"emblem","file":"assets/items/hunter_emblem.png"},{"id":"rapidfire_emblem","name":"速射徽章","name_en":"Rapidfire Emblem","cat":"emblem","file":"assets/items/rapidfire_emblem.png"},{"id":"elderwood_emblem","name":"神木精靈徽章","name_en":"Elderwood Emblem","cat":"emblem","file":"assets/items/elderwood_emblem.png"},{"id":"fae_emblem","name":"妖精徽章","name_en":"Fae Emblem","cat":"emblem","file":"assets/items/fae_emblem.png"},{"id":"defender_emblem","name":"捍衛者徽章","name_en":"Defender Emblem","cat":"emblem","file":"assets/items/defender_emblem.png"},{"id":"juggernaut_emblem","name":"重裝戰士徽章","name_en":"Juggernaut Emblem","cat":"emblem","file":"assets/items/juggernaut_emblem.png"},{"id":"spellweaver_emblem","name":"術士徽章","name_en":"Spellweaver Emblem","cat":"emblem","file":"assets/items/spellweaver_emblem.png"},{"id":"lunar_emblem","name":"月華徽章","name_en":"Lunar Emblem","cat":"emblem","file":"assets/items/lunar_emblem.png"},{"id":"inferno_emblem","name":"地獄火使者徽章","name_en":"Inferno Emblem","cat":"emblem","file":"assets/items/inferno_emblem.png"},{"id":"sprykin_emblem","name":"百戰老兵徽章","name_en":"Sprykin Emblem","cat":"emblem","file":"assets/items/sprykin_emblem.png"},{"id":"tear_of_the_goddess","name":"女神之淚","name_en":"Tear Of The Goddess","cat":"component","file":"assets/items/tear_of_the_goddess.png"},{"id":"blossom_emblem","name":"盛放繁花徽章","name_en":"Blossom Emblem","cat":"emblem","file":"assets/items/blossom_emblem.png"},{"id":"chain_vest","name":"鎖子甲","name_en":"Chain Vest","cat":"component","file":"assets/items/chain_vest.png"},{"id":"tactician_s_cape","name":"棋手披風","name_en":"Tactician's Cape","cat":"completed","file":"assets/items/tactician_s_cape.png"},{"id":"primal_emblem","name":"野性徽章","name_en":"Primal Emblem","cat":"emblem","file":"assets/items/primal_emblem.png"},{"id":"negatron_cloak","name":"負極斗篷","name_en":"Negatron Cloak","cat":"component","file":"assets/items/negatron_cloak.png"},{"id":"needlessly_large_rod","name":"巨型魔棒","name_en":"Needlessly Large Rod","cat":"component","file":"assets/items/needlessly_large_rod.png"},{"id":"recurve_bow","name":"反曲弓","name_en":"Recurve Bow","cat":"component","file":"assets/items/recurve_bow.png"},{"id":"ravager_emblem","name":"劫肆者徽章","name_en":"Ravager Emblem","cat":"emblem","file":"assets/items/ravager_emblem.png"},{"id":"giant_s_belt","name":"巨人腰帶","name_en":"Giant's Belt","cat":"component","file":"assets/items/giant_s_belt.png"},{"id":"sparring_gloves","name":"格鬥手套","name_en":"Sparring Gloves","cat":"component","file":"assets/items/sparring_gloves.png"},{"id":"blackthorn_emblem","name":"黑荊棘徽章","name_en":"Blackthorn Emblem","cat":"emblem","file":"assets/items/blackthorn_emblem.png"},{"id":"tacticians_shield","name":"棋手之盾","name_en":"Tacticians Shield","cat":"tactician","file":"assets/items/tacticians_shield.png"},{"id":"b_f_sword","name":"暴風之劍","name_en":"B.F. Sword","cat":"component","file":"assets/items/b_f_sword.png"},{"id":"health_potion","name":"生命藥水","name_en":"Health Potion","cat":"consumable","file":"assets/items/health_potion.png"},{"id":"blast_potion","name":"爆炸藥水","name_en":"Blast Potion","cat":"consumable","file":"assets/items/blast_potion.png"},{"id":"mana_potion","name":"魔法藥水","name_en":"Mana Potion","cat":"consumable","file":"assets/items/mana_potion.png"},{"id":"frying_pan","name":"平底鍋","name_en":"Frying Pan","cat":"component","file":"assets/items/frying_pan.png"},{"id":"coven_emblem","name":"女巫徽章","name_en":"Coven Emblem","cat":"emblem","file":"assets/items/coven_emblem.png"},{"id":"radiant_crownguard","name":"聖光皇冠守衛","name_en":"Radiant Crownguard","cat":"radiant","file":"assets/items/radiant_crownguard.png"},{"id":"radiant_bloodthirster","name":"聖光嗜血者","name_en":"Radiant Bloodthirster","cat":"radiant","file":"assets/items/radiant_bloodthirster.png"},{"id":"radiant_steadfast_heart","name":"聖光堅定之心","name_en":"Radiant Steadfast Heart","cat":"radiant","file":"assets/items/radiant_steadfast_heart.png"},{"id":"spatula","name":"鍋鏟","name_en":"Spatula","cat":"component","file":"assets/items/spatula.png"}];
const AUGMENTS = [{"id":"advanced_loan","name":"進階貸款","name_en":"Advanced Loan","rarity":"gold","file":"assets/augments/advanced_loan.png"},{"id":"advanced_loan_2","name":"進階貸款","name_en":"Advanced Loan+","rarity":"gold","file":"assets/augments/advanced_loan.png"},{"id":"arcane_viktor_y","name":"奧術：維克特必勝","name_en":"Arcane Viktor-y","rarity":"gold","file":"assets/augments/arcane_viktor_y.png"},{"id":"partial_ascension","name":"不完全飛昇","name_en":"Partial Ascension","rarity":"silver","file":"assets/augments/partial_ascension.png"},{"id":"augmented_power","name":"增幅之力","name_en":"Augmented Power","rarity":"silver","file":"assets/augments/augmented_power.png"},{"id":"backline_blueprint","name":"後排藍圖","name_en":"Backline Blueprint","rarity":"gold","file":"assets/augments/backline_blueprint.png"},{"id":"birthday_present","name":"生日禮物","name_en":"Birthday Present","rarity":"prism","file":"assets/augments/birthday_present.png"},{"id":"bodyguard_training","name":"保鑣訓練","name_en":"Bodyguard Training","rarity":"gold","file":"assets/augments/bodyguard_training.png"},{"id":"booster_pack","name":"強化包","name_en":"Booster Pack","rarity":"gold","file":"assets/augments/booster_pack.png"},{"id":"booster_pack_2","name":"強化包","name_en":"Booster Pack+","rarity":"gold","file":"assets/augments/booster_pack.png"},{"id":"booster_pack_3","name":"強化包","name_en":"Booster Pack++","rarity":"gold","file":"assets/augments/booster_pack.png"},{"id":"boxing_lessons","name":"拳擊訓練","name_en":"Boxing Lessons","rarity":"silver","file":"assets/augments/boxing_lessons.png"},{"id":"bronze_for_life_ii","name":"銅級之命II","name_en":"Bronze For Life II","rarity":"prism","file":"assets/augments/bronze_for_life_ii.png"},{"id":"build_a_bud","name":"開局新手包","name_en":"Build A Bud","rarity":"prism","file":"assets/augments/build_a_bud.png"},{"id":"calculated_loss","name":"這次戰敗也在計算之中","name_en":"Calculated Loss","rarity":"gold","file":"assets/augments/calculated_loss.png"},{"id":"called_shot","name":"打擊宣言","name_en":"Called Shot","rarity":"silver","file":"assets/augments/called_shot.png"},{"id":"capital_gains_ii","name":"資本利得II","name_en":"Capital Gains II","rarity":"gold","file":"assets/augments/capital_gains_ii.png"},{"id":"celestial_blessing_iii","name":"天賜聖典 III","name_en":"Celestial Blessing III","rarity":"prism","file":"assets/augments/celestial_blessing_iii.png"},{"id":"challenger_s_grace","name":"挑戰者恩惠","name_en":"Challenger's Grace","rarity":"gold","file":"assets/augments/challenger_s_grace.png"},{"id":"champ_delivery","name":"英雄外送++","name_en":"Champ Delivery++","rarity":"silver","file":"assets/augments/champ_delivery.png"},{"id":"clear_mind","name":"清晰思緒","name_en":"Clear Mind","rarity":"gold","file":"assets/augments/clear_mind.png"},{"id":"clockwork_accelerator","name":"發條加速器","name_en":"Clockwork Accelerator","rarity":"gold","file":"assets/augments/clockwork_accelerator.png"},{"id":"cluttered_mind","name":"思緒雜亂","name_en":"Cluttered Mind","rarity":"gold","file":"assets/augments/cluttered_mind.png"},{"id":"cognitive_tax","name":"智商稅","name_en":"Cognitive Tax+","rarity":"silver","file":"assets/augments/cognitive_tax.png"},{"id":"comeback_story","name":"逆轉佳話","name_en":"Comeback Story","rarity":"prism","file":"assets/augments/comeback_story.png"},{"id":"commerce_core","name":"貿易核心","name_en":"Commerce Core","rarity":"prism","file":"assets/augments/commerce_core.png"},{"id":"forge_a_friend","name":"鑄造朋友","name_en":"Forge A Friend","rarity":"silver","file":"assets/augments/forge_a_friend.png"},{"id":"corrosion","name":"腐蝕","name_en":"Corrosion","rarity":"silver","file":"assets/augments/corrosion.png"},{"id":"cursed_crown","name":"詛咒之冠","name_en":"Cursed Crown","rarity":"prism","file":"assets/augments/cursed_crown.png"},{"id":"silver_destiny","name":"銀色命運","name_en":"Silver Destiny++","rarity":"silver","file":"assets/augments/silver_destiny.png"},{"id":"double_trouble","name":"出雙入對","name_en":"Double Trouble","rarity":"gold","file":"assets/augments/double_trouble.png"},{"id":"early_learnings","name":"早期教育","name_en":"Early Learnings","rarity":"gold","file":"assets/augments/early_learnings.png"},{"id":"electrocharge_ii","name":"電光反擊 II","name_en":"Electrocharge II","rarity":"gold","file":"assets/augments/electrocharge_ii.png"},{"id":"epic_rolldown","name":"史詩重抽","name_en":"Epic Rolldown","rarity":"gold","file":"assets/augments/epic_rolldown.png"},{"id":"epoch","name":"紀元+","name_en":"Epoch+","rarity":"gold","file":"assets/augments/epoch.png"},{"id":"explosive_growth","name":"爆炸性成長+","name_en":"Explosive Growth+","rarity":"gold","file":"assets/augments/explosive_growth.png"},{"id":"feeling_lucky","name":"鴻運當頭","name_en":"Feeling Lucky","rarity":"silver","file":"assets/augments/feeling_lucky.png"},{"id":"find_your_center","name":"中堅自強","name_en":"Find Your Center","rarity":"silver","file":"assets/augments/find_your_center.png"},{"id":"focused_fire","name":"集中火力","name_en":"Focused Fire","rarity":"silver","file":"assets/augments/focused_fire.png"},{"id":"frontline_foundation","name":"前線基礎","name_en":"Frontline Foundation","rarity":"gold","file":"assets/augments/frontline_foundation.png"},{"id":"future_focused","name":"著眼未來","name_en":"Future Focused","rarity":"silver","file":"assets/augments/future_focused.png"},{"id":"gain_21_gold","name":"獲得21金錢","name_en":"Gain 21 Gold","rarity":"gold","file":"assets/augments/gain_21_gold.png"},{"id":"giant_and_mighty","name":"巨大強悍","name_en":"Giant and Mighty","rarity":"prism","file":"assets/augments/giant_and_mighty.png"},{"id":"gilded_steel","name":"不破金鋼","name_en":"Gilded Steel","rarity":"gold","file":"assets/augments/gilded_steel.png"},{"id":"glass_cannon_ii","name":"玻璃大砲II","name_en":"Glass Cannon II","rarity":"gold","file":"assets/augments/glass_cannon_ii.png"},{"id":"going_long","name":"長久之計","name_en":"Going Long","rarity":"prism","file":"assets/augments/going_long.png"},{"id":"group_hug_i","name":"大家來抱抱 I","name_en":"Group Hug I","rarity":"silver","file":"assets/augments/group_hug_i.png"},{"id":"group_hug_ii","name":"大家來抱抱 II","name_en":"Group Hug II","rarity":"gold","file":"assets/augments/group_hug_ii.png"},{"id":"hard_bargain","name":"討價還價","name_en":"Hard Bargain","rarity":"gold","file":"assets/augments/hard_bargain.png"},{"id":"healing_orbs_ii","name":"治療靈球 II","name_en":"Healing Orbs II","rarity":"gold","file":"assets/augments/healing_orbs_ii.png"},{"id":"hedge_fund","name":"避險基金+","name_en":"Hedge Fund","rarity":"prism","file":"assets/augments/hedge_fund.png"},{"id":"hold_the_line","name":"堅守前線","name_en":"Hold the Line","rarity":"prism","file":"assets/augments/hold_the_line.png"},{"id":"hustler","name":"私房錢","name_en":"Hustler","rarity":"gold","file":"assets/augments/hustler.png"},{"id":"investment_strategy_ii","name":"投資策略II","name_en":"Investment Strategy II","rarity":"prism","file":"assets/augments/investment_strategy_ii.png"},{"id":"it_s_me_baby","name":"是我，寶貝","name_en":"It's Me, Baby","rarity":"gold","file":"assets/augments/it_s_me_baby.png"},{"id":"jeweled_lotus_ii","name":"珠光蓮花II","name_en":"Jeweled Lotus II","rarity":"prism","file":"assets/augments/jeweled_lotus_ii.png"},{"id":"kick_start","name":"加速開始","name_en":"Kick Start","rarity":"silver","file":"assets/augments/kick_start.png"},{"id":"kingslayer","name":"弒君之道","name_en":"Kingslayer","rarity":"silver","file":"assets/augments/kingslayer.png"},{"id":"late_game_scaling","name":"大器晚成","name_en":"Late Game Scaling","rarity":"gold","file":"assets/augments/late_game_scaling.png"},{"id":"late_game_specialist","name":"專打後期","name_en":"Late Game Specialist","rarity":"silver","file":"assets/augments/late_game_specialist.png"},{"id":"level_up","name":"升級。","name_en":"Level Up!","rarity":"prism","file":"assets/augments/level_up.png"},{"id":"twin_guardians","name":"雙生守衛","name_en":"Twin Guardians","rarity":"silver","file":"assets/augments/twin_guardians.png"},{"id":"makeshift_armor_ii","name":"臨時戰甲 II","name_en":"Makeshift Armor II","rarity":"gold","file":"assets/augments/makeshift_armor_ii.png"},{"id":"malicious_monetization","name":"惡性經營","name_en":"Malicious Monetization","rarity":"gold","file":"assets/augments/malicious_monetization.png"},{"id":"missed_connections","name":"就差你一個","name_en":"Missed Connections","rarity":"silver","file":"assets/augments/missed_connections.png"},{"id":"money_monsoon","name":"天外橫財","name_en":"Money Monsoon","rarity":"prism","file":"assets/augments/money_monsoon.png"},{"id":"money_hungry","name":"貪財+","name_en":"Money Hungry+","rarity":"gold","file":"assets/augments/money_hungry.png"},{"id":"nesting_dolls","name":"套娃","name_en":"Nesting Dolls","rarity":"prism","file":"assets/augments/nesting_dolls.png"},{"id":"no_scout_no_pivot","name":"不偵察不換陣容","name_en":"NO SCOUT NO PIVOT","rarity":"gold","file":"assets/augments/no_scout_no_pivot.png"},{"id":"pandora_s_bench","name":"潘朵拉的備戰區","name_en":"Pandora's Bench","rarity":"silver","file":"assets/augments/pandora_s_bench.png"},{"id":"patience_is_a_virtue","name":"耐心是美德","name_en":"Patience Is A Virtue","rarity":"silver","file":"assets/augments/patience_is_a_virtue.png"},{"id":"patient_study","name":"耐心學習","name_en":"Patient Study","rarity":"gold","file":"assets/augments/patient_study.png"},{"id":"plot_armor","name":"主角威能","name_en":"Plot Armor","rarity":"gold","file":"assets/augments/plot_armor.png"},{"id":"prismatic_ticket","name":"稜鏡票券","name_en":"Prismatic Ticket","rarity":"prism","file":"assets/augments/prismatic_ticket.png"},{"id":"quick_streaks","name":"接二連三","name_en":"Quick Streaks","rarity":"silver","file":"assets/augments/quick_streaks.png"},{"id":"rolling_for_days","name":"抽好抽滿","name_en":"Rolling For Days","rarity":"silver","file":"assets/augments/rolling_for_days.png"},{"id":"shopping_spree","name":"買不手軟","name_en":"Shopping Spree","rarity":"prism","file":"assets/augments/shopping_spree.png"},{"id":"silver_spoon","name":"銀湯匙","name_en":"Silver Spoon","rarity":"silver","file":"assets/augments/silver_spoon.png"},{"id":"slice_of_life","name":"循序漸進","name_en":"Slice of Life","rarity":"silver","file":"assets/augments/slice_of_life.png"},{"id":"soul_awakening","name":"魂力覺醒","name_en":"Soul Awakening","rarity":"prism","file":"assets/augments/soul_awakening.png"},{"id":"stand_united","name":"並肩作戰","name_en":"Stand United","rarity":"silver","file":"assets/augments/stand_united.png"},{"id":"subscription_service","name":"訂閱服務","name_en":"Subscription Service","rarity":"prism","file":"assets/augments/subscription_service.png"},{"id":"time_skip","name":"時光跳躍","name_en":"Time Skip","rarity":"gold","file":"assets/augments/time_skip.png"},{"id":"tons_of_stats","name":"能力值大補包","name_en":"TONS of Stats!","rarity":"prism","file":"assets/augments/tons_of_stats.png"},{"id":"trade_sector","name":"貿易大亨+","name_en":"Trade Sector+","rarity":"gold","file":"assets/augments/trade_sector.png"},{"id":"upward_mobility","name":"向上流動","name_en":"Upward Mobility","rarity":"prism","file":"assets/augments/upward_mobility.png"},{"id":"verticality_iii","name":"特性參天III","name_en":"Verticality III","rarity":"prism","file":"assets/augments/verticality_iii.png"},{"id":"worth_the_wait_ii","name":"值得等待II","name_en":"Worth the Wait II","rarity":"prism","file":"assets/augments/worth_the_wait_ii.png"},{"id":"young_and_wild_and_free","name":"自由奔放","name_en":"Young and Wild and Free","rarity":"silver","file":"assets/augments/young_and_wild_and_free.png"},{"id":"backup_bows","name":"備用弓箭","name_en":"Backup Bows","rarity":"silver","file":"assets/augments/backup_bows.png"},{"id":"band_of_thieves_ii","name":"神偷軍團 II+","name_en":"Band of Thieves II++","rarity":"prism","file":"assets/augments/band_of_thieves_ii.png"},{"id":"baron_s_lair","name":"巴龍巢穴","name_en":"Baron's Lair","rarity":"prism","file":"assets/augments/baron_s_lair.png"},{"id":"belt_overflow","name":"腰帶多多","name_en":"Belt Overflow","rarity":"prism","file":"assets/augments/belt_overflow.png"},{"id":"birthday_reunion","name":"生日團聚","name_en":"Birthday Reunion","rarity":"gold","file":"assets/augments/birthday_reunion.png"},{"id":"buried_treasures_iii","name":"地底寶藏 III","name_en":"Buried Treasures III","rarity":"prism","file":"assets/augments/buried_treasures_iii.png"},{"id":"call_to_chaos","name":"混沌召喚","name_en":"Call To Chaos","rarity":"prism","file":"assets/augments/call_to_chaos.png"},{"id":"caretaker_s_ally","name":"守望者之友","name_en":"Caretaker's Ally","rarity":"silver","file":"assets/augments/caretaker_s_ally.png"},{"id":"carve_a_path","name":"殺出血路","name_en":"Carve a Path","rarity":"silver","file":"assets/augments/carve_a_path.png"},{"id":"staffsmith","name":"杖匠","name_en":"Staffsmith","rarity":"gold","file":"assets/augments/staffsmith.png"},{"id":"swordsmith","name":"劍匠","name_en":"Swordsmith","rarity":"gold","file":"assets/augments/swordsmith.png"},{"id":"cognitive_overload","name":"認知超載","name_en":"Cognitive Overload","rarity":"gold","file":"assets/augments/cognitive_overload.png"},{"id":"component_buffet","name":"組件自助餐","name_en":"Component Buffet","rarity":"silver","file":"assets/augments/component_buffet.png"},{"id":"component_quest","name":"組件任務","name_en":"Component Quest","rarity":"prism","file":"assets/augments/component_quest.png"},{"id":"cooking_pot","name":"烹飪鍋","name_en":"Cooking Pot","rarity":"gold","file":"assets/augments/cooking_pot.png"},{"id":"coronation","name":"加冕","name_en":"Coronation","rarity":"prism","file":"assets/augments/coronation.png"},{"id":"crafted_crafting","name":"精心製作","name_en":"Crafted Crafting","rarity":"silver","file":"assets/augments/crafted_crafting.png"},{"id":"cry_me_a_river","name":"淚如泉湧","name_en":"Cry Me A River","rarity":"gold","file":"assets/augments/cry_me_a_river.png"},{"id":"cybernetic_implants","name":"模控機械移植","name_en":"Cybernetic Implants","rarity":"gold","file":"assets/augments/cybernetic_implants.png"},{"id":"cybernetic_uplink","name":"模控機械上鏈","name_en":"Cybernetic Uplink","rarity":"gold","file":"assets/augments/cybernetic_uplink.png"},{"id":"deadlier_blades","name":"更致命之刃","name_en":"Deadlier Blades","rarity":"prism","file":"assets/augments/deadlier_blades.png"},{"id":"deadlier_caps","name":"致死之帽","name_en":"Deadlier Caps","rarity":"prism","file":"assets/augments/deadlier_caps.png"},{"id":"dummify","name":"鈍化","name_en":"Dummify","rarity":"silver","file":"assets/augments/dummify.png"},{"id":"exclusive_customization","name":"量身訂做","name_en":"Exclusive Customization","rarity":"gold","file":"assets/augments/exclusive_customization.png"},{"id":"expedition","name":"遠征","name_en":"Expedition","rarity":"silver","file":"assets/augments/expedition.png"},{"id":"extra_buckles","name":"額外扣環","name_en":"Extra Buckles","rarity":"silver","file":"assets/augments/extra_buckles.png"},{"id":"flexible","name":"靈活變通","name_en":"Flexible","rarity":"prism","file":"assets/augments/flexible.png"},{"id":"flowing_tears","name":"淚光閃閃","name_en":"Flowing Tears","rarity":"silver","file":"assets/augments/flowing_tears.png"},{"id":"forged_in_strength","name":"力量鍛造","name_en":"Forged In Strength","rarity":"prism","file":"assets/augments/forged_in_strength.png"},{"id":"the_golden_egg","name":"黃金蛋","name_en":"The Golden Egg","rarity":"prism","file":"assets/augments/the_golden_egg.png"},{"id":"golden_gamble","name":"黃金豪賭","name_en":"Golden Gamble++","rarity":"prism","file":"assets/augments/golden_gamble.png"},{"id":"hard_commit","name":"強力投入","name_en":"Hard Commit","rarity":"prism","file":"assets/augments/hard_commit.png"},{"id":"heart_of_steel","name":"心之抗防","name_en":"Heart of Steel","rarity":"gold","file":"assets/augments/heart_of_steel.png"},{"id":"heroic_grab_bag","name":"英雄禮包+","name_en":"Heroic Grab Bag++","rarity":"gold","file":"assets/augments/heroic_grab_bag.png"},{"id":"infinity_protection","name":"無限守護","name_en":"Infinity Protection","rarity":"gold","file":"assets/augments/infinity_protection.png"},{"id":"invested","name":"投資","name_en":"Invested++","rarity":"prism","file":"assets/augments/invested.png"},{"id":"iron_assets","name":"鋼鐵素材","name_en":"Iron Assets","rarity":"silver","file":"assets/augments/iron_assets.png"},{"id":"item_grab_bag_i","name":"道具組合包I","name_en":"Item Grab Bag I","rarity":"silver","file":"assets/augments/item_grab_bag_i.png"},{"id":"latent_forge","name":"潛在火爐","name_en":"Latent Forge","rarity":"silver","file":"assets/augments/latent_forge.png"},{"id":"legion_of_threes","name":"「三」之軍團","name_en":"Legion Of Threes","rarity":"gold","file":"assets/augments/legion_of_threes.png"},{"id":"living_forge","name":"活火爐","name_en":"Living Forge","rarity":"prism","file":"assets/augments/living_forge.png"},{"id":"lucky_gloves","name":"好運手套+","name_en":"Lucky Gloves+","rarity":"prism","file":"assets/augments/lucky_gloves.png"},{"id":"luxury_subscription","name":"訂購奢侈品","name_en":"Luxury Subscription","rarity":"prism","file":"assets/augments/luxury_subscription.png"},{"id":"magic_roll","name":"魔法擲骰","name_en":"Magic Roll","rarity":"gold","file":"assets/augments/magic_roll.png"},{"id":"slightly_magic_roll","name":"一點點重抽魔法","name_en":"Slightly Magic Roll","rarity":"silver","file":"assets/augments/slightly_magic_roll.png"},{"id":"max_build","name":"頂裝","name_en":"Max Build","rarity":"gold","file":"assets/augments/max_build.png"},{"id":"min_max","name":"最大最小化","name_en":"Min-Max","rarity":"prism","file":"assets/augments/min_max.png"},{"id":"nesting_anvils","name":"套娃鐵砧","name_en":"Nesting Anvils+","rarity":"prism","file":"assets/augments/nesting_anvils.png"},{"id":"one_buff_two_buff","name":"一個Buff，兩個Buff","name_en":"One Buff Two Buff","rarity":"prism","file":"assets/augments/one_buff_two_buff.png"},{"id":"pandora_s_items_iii","name":"潘朵拉的道具 III","name_en":"Pandora's Items III","rarity":"prism","file":"assets/augments/pandora_s_items_iii.png"},{"id":"pilfer","name":"盜取","name_en":"Pilfer","rarity":"gold","file":"assets/augments/pilfer.png"},{"id":"portable_forge","name":"攜帶型打鐵舖++","name_en":"Portable Forge","rarity":"gold","file":"assets/augments/portable_forge.png"},{"id":"promised_protection","name":"誓言守護","name_en":"Promised Protection","rarity":"gold","file":"assets/augments/promised_protection.png"},{"id":"radiant_rascal","name":"聖光無賴","name_en":"Radiant Rascal","rarity":"prism","file":"assets/augments/radiant_rascal.png"},{"id":"radiant_relics","name":"聖物抉擇","name_en":"Radiant Relics","rarity":"prism","file":"assets/augments/radiant_relics.png"},{"id":"recombobulator","name":"重整裝置","name_en":"Recombobulator","rarity":"silver","file":"assets/augments/recombobulator.png"},{"id":"replication","name":"複製","name_en":"Replication","rarity":"gold","file":"assets/augments/replication.png"},{"id":"retribution","name":"復仇","name_en":"Retribution","rarity":"prism","file":"assets/augments/retribution.png"},{"id":"salvage_bin","name":"回收再利用+","name_en":"Salvage Bin+","rarity":"gold","file":"assets/augments/salvage_bin.png"},{"id":"seraphim_s_staff","name":"熾天使之杖","name_en":"Seraphim's Staff","rarity":"gold","file":"assets/augments/seraphim_s_staff.png"},{"id":"shimmerscale_essence","name":"微光龍鱗精粹","name_en":"Shimmerscale Essence","rarity":"prism","file":"assets/augments/shimmerscale_essence.png"},{"id":"slammin","name":"砸起來","name_en":"Slammin'+","rarity":"gold","file":"assets/augments/slammin.png"},{"id":"small_grab_bag","name":"小型禮包","name_en":"Small Grab Bag","rarity":"silver","file":"assets/augments/small_grab_bag.png"},{"id":"solo_leveling","name":"獨自升等","name_en":"Solo Leveling","rarity":"gold","file":"assets/augments/solo_leveling.png"},{"id":"solo_plate","name":"單人磐核","name_en":"Solo Plate","rarity":"gold","file":"assets/augments/solo_plate.png"},{"id":"speedy_double_kill","name":"疾速雙殺","name_en":"Speedy Double Kill","rarity":"gold","file":"assets/augments/speedy_double_kill.png"},{"id":"spirit_of_redemption","name":"靈魂救贖","name_en":"Spirit Of Redemption","rarity":"gold","file":"assets/augments/spirit_of_redemption.png"},{"id":"spreading_roots","name":"荊棘蔓延","name_en":"Spreading Roots+","rarity":"gold","file":"assets/augments/spreading_roots.png"},{"id":"sweet_treats","name":"美味甜點","name_en":"Sweet Treats","rarity":"prism","file":"assets/augments/sweet_treats.png"},{"id":"sword_overflow","name":"刀劍湧流","name_en":"Sword Overflow","rarity":"prism","file":"assets/augments/sword_overflow.png"},{"id":"tactician_s_kitchen","name":"棋手廚房","name_en":"Tactician's Kitchen","rarity":"prism","file":"assets/augments/tactician_s_kitchen.png"},{"id":"team_building","name":"建立團隊","name_en":"Team Building","rarity":"silver","file":"assets/augments/team_building.png"},{"id":"the_golden_dragon","name":"黃金巨龍","name_en":"The Golden Dragon","rarity":"gold","file":"assets/augments/the_golden_dragon.png"},{"id":"the_tower","name":"防禦高塔","name_en":"The Tower","rarity":"silver","file":"assets/augments/the_tower.png"},{"id":"the_trait_tree","name":"特性神木+","name_en":"The Trait Tree+","rarity":"prism","file":"assets/augments/the_trait_tree.png"},{"id":"trait_ladder","name":"特性階梯","name_en":"Trait Ladder","rarity":"prism","file":"assets/augments/trait_ladder.png"},{"id":"u_r_f","name":"阿福快打","name_en":"U.R.F","rarity":"gold","file":"assets/augments/u_r_f.png"},{"id":"urf_s_grab_bag","name":"阿福大禮包","name_en":"Urf's Grab Bag","rarity":"prism","file":"assets/augments/urf_s_grab_bag.png"},{"id":"wand_overflow","name":"魔杖湧流","name_en":"Wand Overflow","rarity":"prism","file":"assets/augments/wand_overflow.png"},{"id":"warpath","name":"刃馬合一","name_en":"Warpath","rarity":"gold","file":"assets/augments/warpath.png"},{"id":"we_stick_together","name":"攜手同行","name_en":"We Stick Together","rarity":"prism","file":"assets/augments/we_stick_together.png"},{"id":"woven_magic","name":"魔力編織","name_en":"Woven Magic","rarity":"gold","file":"assets/augments/woven_magic.png"},{"id":"big_grab_bag","name":"大禮包","name_en":"Big Grab Bag","rarity":"gold","file":"assets/augments/big_grab_bag.png"},{"id":"bonus_gift","name":"額外禮物+","name_en":"Bonus Gift+","rarity":"gold","file":"assets/augments/bonus_gift.png"},{"id":"branching_out","name":"斜槓英雄+","name_en":"Branching Out+","rarity":"silver","file":"assets/augments/branching_out.png"},{"id":"duo_queue","name":"雙排","name_en":"Duo Queue","rarity":"gold","file":"assets/augments/duo_queue.png"},{"id":"fourcing","name":"四之力","name_en":"FOURcing","rarity":"gold","file":"assets/augments/fourcing.png"},{"id":"good_for_something_i","name":"死得有價值I","name_en":"Good For Something I","rarity":"silver","file":"assets/augments/good_for_something_i.png"},{"id":"loaded_dice","name":"灌鉛骰子","name_en":"Loaded Dice","rarity":"silver","file":"assets/augments/loaded_dice.png"},{"id":"ones_two_three","name":"一、二、三","name_en":"Ones Two Three","rarity":"silver","file":"assets/augments/ones_two_three.png"},{"id":"one_two_five","name":"一、二、五！","name_en":"One, Two, Five!","rarity":"silver","file":"assets/augments/one_two_five.png"},{"id":"residual_magic","name":"殘餘魔法","name_en":"Residual Magic ++","rarity":"silver","file":"assets/augments/residual_magic.png"},{"id":"weight_the_worth","name":"衡量價值","name_en":"Weight The Worth","rarity":"gold","file":"assets/augments/weight_the_worth.png"},{"id":"wisp_rebate","name":"神火返利","name_en":"Wisp Rebate+","rarity":"silver","file":"assets/augments/wisp_rebate.png"},{"id":"master_of_all_origins","name":"全來源大師","name_en":"Master of All Origins","rarity":"prism","file":"assets/augments/master_of_all_origins.png"},{"id":"item_extraction","name":"道具抽取","name_en":"Item Extraction","rarity":"gold","file":"assets/augments/item_extraction.png"},{"id":"blossom_s_call","name":"繁花之喚","name_en":"Blossom's Call","rarity":"gold","file":"assets/augments/blossom_s_call.png"},{"id":"coven_acolyte","name":"巫會使徒","name_en":"Coven Acolyte","rarity":"gold","file":"assets/augments/coven_acolyte.png"},{"id":"dark_ritual","name":"暗黑儀式","name_en":"Dark Ritual","rarity":"gold","file":"assets/augments/dark_ritual.png"},{"id":"nature_s_shelter","name":"自然庇護","name_en":"Nature's Shelter","rarity":"gold","file":"assets/augments/nature_s_shelter.png"},{"id":"embiggen","name":"妖精巨化","name_en":"Embiggen","rarity":"gold","file":"assets/augments/embiggen.png"},{"id":"consuming_flora","name":"奪命花華","name_en":"Consuming Flora","rarity":"gold","file":"assets/augments/consuming_flora.png"},{"id":"consuming_flora_2","name":"奪命花華","name_en":"Consuming Flora","rarity":"gold","file":"assets/augments/consuming_flora.png"},{"id":"flame_on","name":"開火","name_en":"Flame On","rarity":"silver","file":"assets/augments/flame_on.png"},{"id":"sun_and_moon","name":"太陽與月亮","name_en":"Sun and Moon","rarity":"gold","file":"assets/augments/sun_and_moon.png"},{"id":"sun_and_moon_2","name":"太陽與月亮+","name_en":"Sun and Moon+","rarity":"gold","file":"assets/augments/sun_and_moon_2.png"},{"id":"beast_within","name":"獸性大發","name_en":"Beast Within+","rarity":"gold","file":"assets/augments/beast_within.png"},{"id":"omega_riftbeast","name":"戰爭機器 峽谷巨獸","name_en":"Omega Riftbeast","rarity":"gold","file":"assets/augments/omega_riftbeast.png"},{"id":"unrivaled","name":"領先群雄","name_en":"Unrivaled","rarity":"gold","file":"assets/augments/unrivaled.png"},{"id":"chosen_of_the_sun","name":"烈陽驕子","name_en":"Chosen of the Sun","rarity":"gold","file":"assets/augments/chosen_of_the_sun.png"},{"id":"small_furry_friend","name":"毛茸茸小夥伴","name_en":"Small Furry Friend","rarity":"gold","file":"assets/augments/small_furry_friend.png"}];
const TRAITS = [{"id":"elderwood","name":"神木精靈","name_en":"Elderwood","file":"assets/traits/elderwood.png","tiers":[{"min":3,"color":"bronze"},{"min":5,"color":"silver"},{"min":7,"color":"gold"},{"min":9,"color":"gold"},{"min":11,"color":"prism"}],"variants":{"gray":"assets/traits/elderwood_gray.png","bronze":"assets/traits/elderwood_bronze.png","silver":"assets/traits/elderwood_silver.png","gold":"assets/traits/elderwood_gold.png","prism":"assets/traits/elderwood_prism.png","unique":"assets/traits/elderwood_unique.png"}},{"id":"avatar","name":"聖靈使","name_en":"Avatar","file":"assets/traits/avatar.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/avatar_gray.png","bronze":"assets/traits/avatar_bronze.png","silver":"assets/traits/avatar_silver.png","gold":"assets/traits/avatar_gold.png","prism":"assets/traits/avatar_prism.png","unique":"assets/traits/avatar_unique.png"}},{"id":"ravager","name":"劫肆者","name_en":"Ravager","file":"assets/traits/ravager.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"silver"},{"min":6,"color":"gold"}],"variants":{"gray":"assets/traits/ravager_gray.png","bronze":"assets/traits/ravager_bronze.png","silver":"assets/traits/ravager_silver.png","gold":"assets/traits/ravager_gold.png","prism":"assets/traits/ravager_prism.png","unique":"assets/traits/ravager_unique.png"}},{"id":"bounty_seeker","name":"賞金獵手","name_en":"Bounty Seeker","file":"assets/traits/bounty_seeker.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/bounty_seeker_gray.png","bronze":"assets/traits/bounty_seeker_bronze.png","silver":"assets/traits/bounty_seeker_silver.png","gold":"assets/traits/bounty_seeker_gold.png","prism":"assets/traits/bounty_seeker_prism.png","unique":"assets/traits/bounty_seeker_unique.png"}},{"id":"solar","name":"日輝之光","name_en":"Solar","file":"assets/traits/solar.png","tiers":[{"min":3,"color":"gold"}],"variants":{"gray":"assets/traits/solar_gray.png","bronze":"assets/traits/solar_bronze.png","silver":"assets/traits/solar_silver.png","gold":"assets/traits/solar_gold.png","prism":"assets/traits/solar_prism.png","unique":"assets/traits/solar_unique.png"}},{"id":"sprykin","name":"百戰老兵","name_en":"Sprykin","file":"assets/traits/sprykin.png","tiers":[{"min":3,"color":"bronze"},{"min":5,"color":"silver"},{"min":7,"color":"gold"}],"variants":{"gray":"assets/traits/sprykin_gray.png","bronze":"assets/traits/sprykin_bronze.png","silver":"assets/traits/sprykin_silver.png","gold":"assets/traits/sprykin_gold.png","prism":"assets/traits/sprykin_prism.png","unique":"assets/traits/sprykin_unique.png"}},{"id":"adaptor","name":"幻化者","name_en":"Adaptor","file":"assets/traits/adaptor.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"silver"},{"min":4,"color":"gold"}],"variants":{"gray":"assets/traits/adaptor_gray.png","bronze":"assets/traits/adaptor_bronze.png","silver":"assets/traits/adaptor_silver.png","gold":"assets/traits/adaptor_gold.png","prism":"assets/traits/adaptor_prism.png","unique":"assets/traits/adaptor_unique.png"}},{"id":"coven","name":"女巫","name_en":"Coven","file":"assets/traits/coven.png","tiers":[{"min":3,"color":"bronze"},{"min":4,"color":"silver"},{"min":5,"color":"silver"},{"min":7,"color":"gold"}],"variants":{"gray":"assets/traits/coven_gray.png","bronze":"assets/traits/coven_bronze.png","silver":"assets/traits/coven_silver.png","gold":"assets/traits/coven_gold.png","prism":"assets/traits/coven_prism.png","unique":"assets/traits/coven_unique.png"}},{"id":"eclipse","name":"日蝕","name_en":"Eclipse","file":"assets/traits/eclipse.png","tiers":[],"variants":{"gray":"assets/traits/eclipse_gray.png","bronze":"assets/traits/eclipse_bronze.png","silver":"assets/traits/eclipse_silver.png","gold":"assets/traits/eclipse_gold.png","prism":"assets/traits/eclipse_prism.png","unique":"assets/traits/eclipse_unique.png"}},{"id":"hunter","name":"獵手","name_en":"Hunter","file":"assets/traits/hunter.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"silver"},{"min":4,"color":"silver"},{"min":5,"color":"gold"}],"variants":{"gray":"assets/traits/hunter_gray.png","bronze":"assets/traits/hunter_bronze.png","silver":"assets/traits/hunter_silver.png","gold":"assets/traits/hunter_gold.png","prism":"assets/traits/hunter_prism.png","unique":"assets/traits/hunter_unique.png"}},{"id":"old_growth","name":"原始林","name_en":"Old Growth","file":"assets/traits/old_growth.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/old_growth_gray.png","bronze":"assets/traits/old_growth_bronze.png","silver":"assets/traits/old_growth_silver.png","gold":"assets/traits/old_growth_gold.png","prism":"assets/traits/old_growth_prism.png","unique":"assets/traits/old_growth_unique.png"}},{"id":"monolith","name":"巨岩壁壘","name_en":"Monolith","file":"assets/traits/monolith.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/monolith_gray.png","bronze":"assets/traits/monolith_bronze.png","silver":"assets/traits/monolith_silver.png","gold":"assets/traits/monolith_gold.png","prism":"assets/traits/monolith_prism.png","unique":"assets/traits/monolith_unique.png"}},{"id":"primal","name":"野性","name_en":"Primal","file":"assets/traits/primal.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"gold"}],"variants":{"gray":"assets/traits/primal_gray.png","bronze":"assets/traits/primal_bronze.png","silver":"assets/traits/primal_silver.png","gold":"assets/traits/primal_gold.png","prism":"assets/traits/primal_prism.png","unique":"assets/traits/primal_unique.png"}},{"id":"greenfather","name":"綠林","name_en":"Greenfather","file":"assets/traits/greenfather.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/greenfather_gray.png","bronze":"assets/traits/greenfather_bronze.png","silver":"assets/traits/greenfather_silver.png","gold":"assets/traits/greenfather_gold.png","prism":"assets/traits/greenfather_prism.png","unique":"assets/traits/greenfather_unique.png"}},{"id":"invoker","name":"神諭者","name_en":"Invoker","file":"assets/traits/invoker.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"silver"},{"min":4,"color":"silver"},{"min":5,"color":"gold"}],"variants":{"gray":"assets/traits/invoker_gray.png","bronze":"assets/traits/invoker_bronze.png","silver":"assets/traits/invoker_silver.png","gold":"assets/traits/invoker_gold.png","prism":"assets/traits/invoker_prism.png","unique":"assets/traits/invoker_unique.png"}},{"id":"rapidfire","name":"速射","name_en":"Rapidfire","file":"assets/traits/rapidfire.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"silver"},{"min":4,"color":"silver"},{"min":5,"color":"gold"}],"variants":{"gray":"assets/traits/rapidfire_gray.png","bronze":"assets/traits/rapidfire_bronze.png","silver":"assets/traits/rapidfire_silver.png","gold":"assets/traits/rapidfire_gold.png","prism":"assets/traits/rapidfire_prism.png","unique":"assets/traits/rapidfire_unique.png"}},{"id":"juggernaut","name":"重裝戰士","name_en":"Juggernaut","file":"assets/traits/juggernaut.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"silver"},{"min":6,"color":"gold"}],"variants":{"gray":"assets/traits/juggernaut_gray.png","bronze":"assets/traits/juggernaut_bronze.png","silver":"assets/traits/juggernaut_silver.png","gold":"assets/traits/juggernaut_gold.png","prism":"assets/traits/juggernaut_prism.png","unique":"assets/traits/juggernaut_unique.png"}},{"id":"inferno","name":"地獄火使者","name_en":"Inferno","file":"assets/traits/inferno.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"silver"},{"min":5,"color":"gold"},{"min":7,"color":"gold"}],"variants":{"gray":"assets/traits/inferno_gray.png","bronze":"assets/traits/inferno_bronze.png","silver":"assets/traits/inferno_silver.png","gold":"assets/traits/inferno_gold.png","prism":"assets/traits/inferno_prism.png","unique":"assets/traits/inferno_unique.png"}},{"id":"attuned","name":"調節","name_en":"Attuned","file":"assets/traits/attuned.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/attuned_gray.png","bronze":"assets/traits/attuned_bronze.png","silver":"assets/traits/attuned_silver.png","gold":"assets/traits/attuned_gold.png","prism":"assets/traits/attuned_prism.png","unique":"assets/traits/attuned_unique.png"}},{"id":"rival","name":"仇敵","name_en":"Rival","file":"assets/traits/rival.png","tiers":[{"min":1,"color":"gold"},{"min":1,"color":"bronze"},{"min":2,"color":"gold"}],"variants":{"gray":"assets/traits/rival_gray.png","bronze":"assets/traits/rival_bronze.png","silver":"assets/traits/rival_silver.png","gold":"assets/traits/rival_gold.png","prism":"assets/traits/rival_prism.png","unique":"assets/traits/rival_unique.png"}},{"id":"vanguard","name":"先鋒戰士","name_en":"Vanguard","file":"assets/traits/vanguard.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"silver"},{"min":6,"color":"gold"}],"variants":{"gray":"assets/traits/vanguard_gray.png","bronze":"assets/traits/vanguard_bronze.png","silver":"assets/traits/vanguard_silver.png","gold":"assets/traits/vanguard_gold.png","prism":"assets/traits/vanguard_prism.png","unique":"assets/traits/vanguard_unique.png"}},{"id":"brawler","name":"武鬥家","name_en":"Brawler","file":"assets/traits/brawler.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"silver"},{"min":6,"color":"gold"}],"variants":{"gray":"assets/traits/brawler_gray.png","bronze":"assets/traits/brawler_bronze.png","silver":"assets/traits/brawler_silver.png","gold":"assets/traits/brawler_gold.png","prism":"assets/traits/brawler_prism.png","unique":"assets/traits/brawler_unique.png"}},{"id":"blackthorn","name":"黑荊棘","name_en":"Blackthorn","file":"assets/traits/blackthorn.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"silver"},{"min":6,"color":"gold"}],"variants":{"gray":"assets/traits/blackthorn_gray.png","bronze":"assets/traits/blackthorn_bronze.png","silver":"assets/traits/blackthorn_silver.png","gold":"assets/traits/blackthorn_gold.png","prism":"assets/traits/blackthorn_prism.png","unique":"assets/traits/blackthorn_unique.png"}},{"id":"executioner","name":"處刑者","name_en":"Executioner","file":"assets/traits/executioner.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"silver"},{"min":4,"color":"gold"}],"variants":{"gray":"assets/traits/executioner_gray.png","bronze":"assets/traits/executioner_bronze.png","silver":"assets/traits/executioner_silver.png","gold":"assets/traits/executioner_gold.png","prism":"assets/traits/executioner_prism.png","unique":"assets/traits/executioner_unique.png"}},{"id":"apex_predator","name":"頂尖掠食者","name_en":"Apex Predator","file":"assets/traits/apex_predator.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/apex_predator_gray.png","bronze":"assets/traits/apex_predator_bronze.png","silver":"assets/traits/apex_predator_silver.png","gold":"assets/traits/apex_predator_gold.png","prism":"assets/traits/apex_predator_prism.png","unique":"assets/traits/apex_predator_unique.png"}},{"id":"riftbeast","name":"峽谷巨獸","name_en":"Riftbeast","file":"assets/traits/riftbeast.png","tiers":[{"min":3,"color":"bronze"},{"min":5,"color":"silver"},{"min":7,"color":"gold"},{"min":10,"color":"gold"}],"variants":{"gray":"assets/traits/riftbeast_gray.png","bronze":"assets/traits/riftbeast_bronze.png","silver":"assets/traits/riftbeast_silver.png","gold":"assets/traits/riftbeast_gold.png","prism":"assets/traits/riftbeast_prism.png","unique":"assets/traits/riftbeast_unique.png"}},{"id":"caustic","name":"腐蝕","name_en":"Caustic","file":"assets/traits/caustic.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/caustic_gray.png","bronze":"assets/traits/caustic_bronze.png","silver":"assets/traits/caustic_silver.png","gold":"assets/traits/caustic_gold.png","prism":"assets/traits/caustic_prism.png","unique":"assets/traits/caustic_unique.png"}},{"id":"fae","name":"妖精","name_en":"Fae","file":"assets/traits/fae.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"gold"}],"variants":{"gray":"assets/traits/fae_gray.png","bronze":"assets/traits/fae_bronze.png","silver":"assets/traits/fae_silver.png","gold":"assets/traits/fae_gold.png","prism":"assets/traits/fae_prism.png","unique":"assets/traits/fae_unique.png"}},{"id":"lunar","name":"月光使者","name_en":"Lunar","file":"assets/traits/lunar.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"silver"},{"min":4,"color":"silver"},{"min":5,"color":"gold"}],"variants":{"gray":"assets/traits/lunar_gray.png","bronze":"assets/traits/lunar_bronze.png","silver":"assets/traits/lunar_silver.png","gold":"assets/traits/lunar_gold.png","prism":"assets/traits/lunar_prism.png","unique":"assets/traits/lunar_unique.png"}},{"id":"defender","name":"捍衛者","name_en":"Defender","file":"assets/traits/defender.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"silver"},{"min":6,"color":"gold"}],"variants":{"gray":"assets/traits/defender_gray.png","bronze":"assets/traits/defender_bronze.png","silver":"assets/traits/defender_silver.png","gold":"assets/traits/defender_gold.png","prism":"assets/traits/defender_prism.png","unique":"assets/traits/defender_unique.png"}},{"id":"spellweaver","name":"術士","name_en":"Spellweaver","file":"assets/traits/spellweaver.png","tiers":[{"min":2,"color":"bronze"},{"min":4,"color":"silver"},{"min":6,"color":"gold"}],"variants":{"gray":"assets/traits/spellweaver_gray.png","bronze":"assets/traits/spellweaver_bronze.png","silver":"assets/traits/spellweaver_silver.png","gold":"assets/traits/spellweaver_gold.png","prism":"assets/traits/spellweaver_prism.png","unique":"assets/traits/spellweaver_unique.png"}},{"id":"thornmaiden","name":"荊棘少女","name_en":"Thornmaiden","file":"assets/traits/thornmaiden.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/thornmaiden_gray.png","bronze":"assets/traits/thornmaiden_bronze.png","silver":"assets/traits/thornmaiden_silver.png","gold":"assets/traits/thornmaiden_gold.png","prism":"assets/traits/thornmaiden_prism.png","unique":"assets/traits/thornmaiden_unique.png"}},{"id":"flora_fatalis","name":"絕命花華","name_en":"Flora Fatalis","file":"assets/traits/flora_fatalis.png","tiers":[{"min":1,"color":"bronze"},{"min":2,"color":"gold"}],"variants":{"gray":"assets/traits/flora_fatalis_gray.png","bronze":"assets/traits/flora_fatalis_bronze.png","silver":"assets/traits/flora_fatalis_silver.png","gold":"assets/traits/flora_fatalis_gold.png","prism":"assets/traits/flora_fatalis_prism.png","unique":"assets/traits/flora_fatalis_unique.png"}},{"id":"summoner","name":"喚物大師","name_en":"Summoner","file":"assets/traits/summoner.png","tiers":[{"min":2,"color":"bronze"},{"min":3,"color":"gold"}],"variants":{"gray":"assets/traits/summoner_gray.png","bronze":"assets/traits/summoner_bronze.png","silver":"assets/traits/summoner_silver.png","gold":"assets/traits/summoner_gold.png","prism":"assets/traits/summoner_prism.png","unique":"assets/traits/summoner_unique.png"}},{"id":"blossom","name":"盛放繁花","name_en":"Blossom","file":"assets/traits/blossom.png","tiers":[{"min":3,"color":"bronze"},{"min":5,"color":"silver"},{"min":7,"color":"gold"},{"min":9,"color":"gold"},{"min":11,"color":"prism"}],"variants":{"gray":"assets/traits/blossom_gray.png","bronze":"assets/traits/blossom_bronze.png","silver":"assets/traits/blossom_silver.png","gold":"assets/traits/blossom_gold.png","prism":"assets/traits/blossom_prism.png","unique":"assets/traits/blossom_unique.png"}},{"id":"emerald_aspect","name":"翡翠化身","name_en":"Emerald Aspect","file":"assets/traits/emerald_aspect.png","tiers":[{"min":1,"color":"unique"}],"variants":{"gray":"assets/traits/emerald_aspect_gray.png","bronze":"assets/traits/emerald_aspect_bronze.png","silver":"assets/traits/emerald_aspect_silver.png","gold":"assets/traits/emerald_aspect_gold.png","prism":"assets/traits/emerald_aspect_prism.png","unique":"assets/traits/emerald_aspect_unique.png"}}];

/* 隊伍規劃器代碼（跟 MetaTFT「複製陣容代碼」同一種格式，Riot 沒公開文件，
   格式是社群反查出來的：02 + 10組英雄代碼（每組3碼16進位，不足補000）+ 賽季ID）。
   每隻英雄的3碼16進位代碼來自 Community Dragon 的 team_planner_code 欄位，
   照 name_en 對應；改版換代之後要重抓，見上層資料夾的 team_code.py refresh。 */
const TEAM_CODE_SET_ID='TFTSet18';
const TEAM_CODE_HEX={"Gromp":"402","Murkwolf":"419","Pebbles":"429","Cinderling":"3F7","Scuttlecrab":"426","Krug":"40F","Sentinel":"428","Brambleback":"3F3","Xayah":"439","Ornn":"41F","Nidalee":"41B","Hecarim":"403","Ezreal":"3FF","Azir":"3F1","Rek'Sai":"423","Veigar":"436","Maokai":"415","Malphite":"414","Yorick":"43A","Yunara":"43B","Sett":"42A","Ahri":"3E9","Ashe":"3F0","Elise":"3FD","Caitlyn":"3F4","Cassiopeia":"3F6","Morgana":"418","Rakan":"420","Lillia":"412","Kobuko":"43D","Teemo":"431","Rammus":"421","Gnar":"401","Tristana":"433","Sivir":"42C","Vi":"437","Akali":"3EA","Varus":"435","Amumu":"3ED","Kennen":"40B","Aphelios":"3EF","Diana":"3FA","Alune":"3EC","Leona":"411","Kayle":"40A","Sejuani":"427","Kha'Zix":"40C","Rengar":"424","Kog'Maw":"40E","Zyra":"43C","Fiddlesticks":"400","Soraka":"42E","Taric":"430","Ivern":"404","Lux":"405","Alistar":"3EB","Draven":"3FB","Elder Dragon":"3FC","Karma":"407","LeBlanc":"410","Master Yi":"416","Shen":"42B","Warwick":"438","Camille":"3F5","Mama Beak":"422"};

const BOARD_COLS=7, BOARD_ROWS=4, BENCH_SIZE=9;
const HEX_W=80, HEX_H=92;
/* ---------------- state ---------------- */
const STORAGE_KEY='tftCompNotebookV3';

function demoState(){
  return {
    activeVersionId:'ver1',
    versions:[{
    id:'ver1', name:'初始版本',
    activeCompId:'comp1',
    compositions:[
      {
        id:'comp1', name:'我的第一個陣容',
        rating:{},
        augmentTiers: {},
        activeVariationId:'v1',
        variations:[
          {id:'v1', name:'標準站位', cells:{}, bench:{},
           notes:'在這裡寫這個組法的重點：核心羈絆、關鍵回合、優先站位…\n\n開始：到「單位」分頁把英雄拖到棋盤上，再到「海克斯強化」分頁把常拿的強化分級。'}
        ]
      }
    ]
    }]
  };
}

let state=null;
function migrateVersionFormat(state){
  // saves before the version feature stored compositions at the top level; wrap them as the first version
  if(!Array.isArray(state.versions)){
    state.versions=[{id:'ver1', name:'初始版本', activeCompId:state.activeCompId, compositions:state.compositions||[]}];
    state.activeVersionId='ver1';
    delete state.compositions; delete state.activeCompId;
  }
  if(!state.versions.some(v=>v.id===state.activeVersionId)) state.activeVersionId=state.versions[state.versions.length-1].id;
}
function allCompositions(state){
  return (state.versions||[]).flatMap(ver=>ver.compositions||[]);
}
function migrateState(state){
  migrateVersionFormat(state);
  migrateBenchFormat(state);
  migrateRatingFormat(state);
  migrateNotesToVariation(state);
}
function migrateNotesToVariation(state){
  // notes used to hang on the composition; now each variation has its own. Copy the old text to every variation so nothing is lost.
  allCompositions(state).forEach(comp=>{
    if(typeof comp.notes!=='string') return;
    (comp.variations||[]).forEach(v=>{ if(typeof v.notes!=='string') v.notes=comp.notes; });
    delete comp.notes;
  });
}
function migrateBenchFormat(state){
  // older saves stored bench slots as a bare champion id string; normalize to {champ, items} like cells
  allCompositions(state).forEach(comp=>{
    (comp.variations||[]).forEach(v=>{
      Object.keys(v.bench||{}).forEach(key=>{
        if(typeof v.bench[key]==='string') v.bench[key]={champ:v.bench[key], items:[]};
      });
    });
  });
}
function migrateRatingFormat(state){
  // economy/augmentDep/popularity used to be 1-5; now they're 1-3 (+ an 'X' option on augmentDep)
  allCompositions(state).forEach(comp=>{
    const r=comp.rating;
    if(!r) return;
    if(typeof r.augmentDep==='number'){
      if(r.augmentDep>=5) r.augmentDep='X';
      else if(r.augmentDep>3) r.augmentDep=3;
    }
    ['economy','popularity'].forEach(k=>{
      if(typeof r[k]==='number' && r[k]>3) r[k]=3;
    });
  });
}
/* 資料檔：從總入口（tft-comp-db 伺服器）開的時候，筆記本的內容存在 data/notebook-state.json，
   直接改那個檔案、重新整理就會載入。打不到伺服器（雙擊 file:// 開、伺服器沒開）就只用瀏覽器的
   localStorage，跟以前一樣。檔案優先：有檔案就以檔案為準，沒有檔案才用目前瀏覽器裡的內容建立它。 */
const STORE_URL='/api/store/notebook';
let storeRev=null, storeOk=false, storeTimer=null, storeConflict=false;
async function storeLoad(){
  if(!/^https?:$/.test(location.protocol)) return null;
  try{
    const r=await fetch(STORE_URL,{cache:'no-store'});
    if(r.status===404){ storeOk=true; return {missing:true}; }
    if(!r.ok) return null;
    const j=await r.json();
    storeOk=true; storeRev=j.rev;
    return {data:j.data};
  }catch(e){ return null; }
}
async function storeSend(keepalive){
  if(!storeOk||storeConflict) return;
  try{
    const r=await fetch(STORE_URL,{method:'POST',keepalive:!!keepalive,body:JSON.stringify({rev:storeRev,data:state})});
    if(r.status===409){
      storeConflict=true;
      alert('筆記本的資料檔在別處被改過，這個分頁後來的修改沒有存進檔案。\n請重新整理頁面，會載入檔案裡的版本。');
    }else if(r.ok){ storeRev=(await r.json()).rev; }
  }catch(e){}
}
function storePush(){
  if(!storeOk||storeConflict) return;
  clearTimeout(storeTimer);
  storeTimer=setTimeout(()=>{ storeTimer=null; storeSend(false); },400);
}
/* 關掉分頁時還沒送出的修改，立刻送出去 */
addEventListener('pagehide',()=>{ if(storeTimer){ clearTimeout(storeTimer); storeTimer=null; storeSend(true); } });
async function load(){
  let fromLocal=false;
  try{
    const raw=localStorage.getItem(STORAGE_KEY);
    if(raw){ state=JSON.parse(raw); fromLocal=true; }
  }catch(e){}
  const st=await storeLoad();
  if(st && st.data) state=st.data;
  if(!state){
    try{
      const res=await fetch(encodeURI('backups/tft-comp-notebook-存檔.json'), {cache:'no-store'});
      if(res.ok) state=await res.json();
    }catch(e){}
  }
  if(!state) state=demoState();
  // 檔案還不存在：用瀏覽器裡自己存的內容建立它（不拿舊存檔或示範資料去建，免得蓋掉真正的資料）
  const seedStore=!!(st && st.missing && fromLocal);
  /* 網址帶 ?restore=<backups 裡的檔名> 時，用那份存檔取代目前內容（會先問一次）。
     用在搬資料：換了網址（file:// ↔ http://）之後，瀏覽器的儲存空間是空的。 */
  let restored=false;
  try{
    const want=new URLSearchParams(location.search).get('restore');
    if(want && /^[\w.\-]+\.json$/.test(want)){
      const res=await fetch('backups/'+encodeURIComponent(want), {cache:'no-store'});
      if(res.ok){
        const incoming=await res.json();
        if(confirm('要用「'+want+'」取代目前筆記本裡的內容嗎？（目前的內容會被蓋掉）')){
          state=incoming; restored=true;
        }
      }
      history.replaceState(null,'',location.pathname);
    }
  }catch(e){}
  migrateState(state);
  if(restored) save();
  else if(seedStore) storeSend(false);
}
function save(){
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
  storePush();
}
function activeVersion(){
  return state.versions.find(v=>v.id===state.activeVersionId) || state.versions[state.versions.length-1];
}
function activeComp(){
  const ver=activeVersion();
  return ver.compositions.find(c=>c.id===ver.activeCompId) || ver.compositions[0];
}
function activeVariation(comp){
  comp = comp||activeComp();
  return comp.variations.find(v=>v.id===comp.activeVariationId) || comp.variations[0];
}
function uid(prefix){ return prefix+Math.random().toString(36).slice(2,9); }

/* ---------------- selection (transient) ---------------- */
let selectedItem=null;
let paletteMode='unit';
let currentTab='augments';
let augmentRarityFilter='all';
let pendingVariationEdit=null;
let highlightedTraits=new Map(); // trait name_en -> highlight color
const TRAIT_HIGHLIGHT_PALETTE=['#6fb8c9','#e07fe0','#f0c04d','#7ee0a0','#e88a6f','#8f9bff','#e0d97f','#7ecfe0'];

/* ---------------- render: board ---------------- */
function hexPos(col,row){
  const x = col*HEX_W + (row%2===1 ? HEX_W/2 : 0);
  const y = row*(HEX_H*0.76);
  return {x,y};
}
function boardHeight(){
  return (BOARD_ROWS-1)*(HEX_H*0.76) + HEX_H + 10;
}

function renderBoard(){
  const board=document.getElementById('board');
  board.style.height=boardHeight()+'px';
  board.style.width=(BOARD_COLS*HEX_W+HEX_W/2+10)+'px';
  board.innerHTML='';
  const comp=activeComp(); const v=activeVariation(comp);

  for(let col=0; col<BOARD_COLS; col++){
    for(let row=0; row<BOARD_ROWS; row++){
      const key=col+'-'+row;
      const {x,y}=hexPos(col,row);
      const hex=document.createElement('div');
      hex.className='hex';
      hex.style.left=x+'px';
      hex.style.top=y+'px';
      const baseZ=BOARD_ROWS-row;
      hex.dataset.baseZ=baseZ;
      hex.style.zIndex=baseZ;

      const cellData = v.cells[key];
      if(cellData){
        hex.classList.add('filled');
        const champ=CHAMPIONS.find(c=>c.id===cellData.champ);
        hex.style.setProperty('--glow', COST_COLORS[champ?champ.cost:1]);
        hex.appendChild(renderUnitAvatar(cellData));
        const rx=document.createElement('div');
        rx.className='remove-x'; rx.textContent='✕';
        rx.onclick=(e)=>{e.stopPropagation(); delete v.cells[key]; save(); renderAll();};
        hex.appendChild(rx);
        hex.draggable=true;
        hex.ondragstart=(e)=>{
          e.dataTransfer.setData('text/plain', JSON.stringify({type:'champion', id:cellData.champ, fromGroup:'cells', fromKey:key}));
          e.dataTransfer.effectAllowed='move';
          setCleanDragImage(e, hex);
        };
        hex.ondragend=(e)=>{
          if(e.dataTransfer.dropEffect==='none'){ delete v.cells[key]; save(); renderAll(); }
        };
        hex.oncontextmenu=(e)=>{ e.preventDefault(); delete v.cells[key]; save(); renderAll(); };
      }

      hex.onclick=()=>onCellClick(v,'cells',key,cellData);
      wireDropTarget(hex, (data)=>{
        if(data.type==='champion') moveOrSwapChampion(v, data, 'cells', key);
        else if(data.type==='item') attachItemAt(cellData, data.id);
      });
      board.appendChild(hex);
    }
  }
  renderPopulation(v);
}

const EXTRA_POPULATION_COST={elder_dragon:2};
function championPopulationCost(champId){
  return EXTRA_POPULATION_COST[champId] || 1;
}

/* emblem items grant their wearer membership in the matching trait, e.g. "Executioner Emblem" -> "Executioner" */
const EMBLEM_TRAIT_MAP={};
ITEMS.forEach(it=>{
  if(it.cat==='emblem' && it.name_en && it.name_en.endsWith(' Emblem')){
    EMBLEM_TRAIT_MAP[it.id]=it.name_en.slice(0,-' Emblem'.length);
  }
});
/* some units count as more than one member of a trait (e.g. Elder Dragon counts double for Riftbeast) */
const TRAIT_COUNT_OVERRIDE={ elder_dragon:{ 'Riftbeast':2 } };
function traitCountFor(champId, traitNameEn){
  const o=TRAIT_COUNT_OVERRIDE[champId];
  return (o && o[traitNameEn]) || 1;
}
function effectiveTraitsFor(champ, cellData){
  const traits=new Set(champ.traits_en||champ.traits);
  (cellData.items||[]).forEach(itemId=>{
    const grantedTrait=EMBLEM_TRAIT_MAP[itemId];
    if(grantedTrait) traits.add(grantedTrait);
  });
  return traits;
}
function renderPopulation(v){
  const total=Object.values(v.cells||{}).reduce((sum,cd)=>sum+championPopulationCost(cd.champ),0);
  document.getElementById('populationBadge').textContent='人口 '+total;
}

/* 棋盤上目前的英雄（不管站位）-> 隊伍規劃器代碼。裝備/星級不含在代碼裡，
   這是官方代碼格式本身的限制。棋盤讀取順序跟 renderBoard 一致（左欄由上到下、
   再換下一欄），純粹是為了穩定排序，不影響貼進遊戲後的結果。 */
function generateTeamCode(v){
  const champIds=[];
  for(let col=0; col<BOARD_COLS; col++){
    for(let row=0; row<BOARD_ROWS; row++){
      const cd=v.cells[col+'-'+row];
      if(cd) champIds.push(cd.champ);
    }
  }
  if(champIds.length===0) return {error:'棋盤是空的，先放幾隻棋子再產生代碼。'};

  let overflow=false;
  if(champIds.length>10){ overflow=true; champIds.length=10; }

  const hexParts=champIds.map(id=>{
    const champ=CHAMPIONS.find(c=>c.id===id);
    return (champ && TEAM_CODE_HEX[champ.name_en]) || '000';
  });
  while(hexParts.length<10) hexParts.push('000');

  const code='02'+hexParts.join('')+TEAM_CODE_SET_ID;
  return {code, overflow};
}

function renderUnitAvatar(cellData){
  const champ=CHAMPIONS.find(c=>c.id===cellData.champ);
  const outer=document.createElement('div');
  outer.className='unit-slot';

  const wrap=document.createElement('div');
  wrap.className='unit-avatar';
  wrap.title=champ?champ.name:'';
  if(champ){
    const img=document.createElement('img');
    img.src=champ.file; img.alt=champ.name; img.draggable=false;
    wrap.appendChild(img);
  }
  outer.appendChild(wrap);

  if(cellData.items && cellData.items.length){
    const row=document.createElement('div');
    row.className='item-row';
    cellData.items.forEach((itemId,idx)=>{
      const it=ITEMS.find(i=>i.id===itemId);
      const dot=document.createElement('div');
      dot.className='item-dot';
      dot.title=it?it.name:'';
      if(it){
        const img=document.createElement('img');
        img.src=it.file; img.alt=it.name; img.draggable=false;
        dot.appendChild(img);
      }
      dot.onclick=(e)=>{
        e.stopPropagation();
        cellData.items.splice(idx,1);
        save(); renderAll();
      };
      row.appendChild(dot);
    });
    outer.appendChild(row);
  }
  return outer;
}

function placeChampionAt(v, group, key, champId){
  v[group][key] = {champ:champId, items:[]};
  save(); renderAll();
}
function nextEmptyBoardKey(v){
  for(let row=BOARD_ROWS-1; row>=0; row--){
    for(let col=0; col<BOARD_COLS; col++){
      const key=col+'-'+row;
      if(!v.cells[key]) return key;
    }
  }
  return null;
}
function nextEmptyBenchKey(v){
  for(let i=0;i<BENCH_SIZE;i++){ if(!v.bench[i]) return i; }
  return null;
}
function placeChampionNext(champId){
  const comp=activeComp(); const v=activeVariation(comp);
  const boardKey=nextEmptyBoardKey(v);
  if(boardKey){ placeChampionAt(v, 'cells', boardKey, champId); return; }
  const benchKey=nextEmptyBenchKey(v);
  if(benchKey!=null){ placeChampionAt(v, 'bench', benchKey, champId); }
}
function attachItemAt(existing, itemId){
  if(!existing) return;
  existing.items = existing.items||[];
  if(existing.items.length<3 && !existing.items.includes(itemId)){
    existing.items.push(itemId);
    save(); renderAll();
  }
}

function onCellClick(v, group, key, existing){
  if(selectedItem){
    attachItemAt(existing, selectedItem);
    return;
  }
  if(existing){
    delete v[group][key];
    save(); renderAll();
  }
}

function readDragPayload(e){
  try{ return JSON.parse(e.dataTransfer.getData('text/plain')||'{}'); }
  catch(err){ return {}; }
}
function setCleanDragImage(e, container){
  const img = container.querySelector('img');
  if(img){
    e.dataTransfer.setDragImage(img, img.offsetWidth/2, img.offsetHeight/2);
  }
}
function wireDropTarget(el, onDrop){
  const restoreZ=()=>{ el.style.zIndex = el.dataset.baseZ || ''; };
  el.ondragover=(e)=>{ e.preventDefault(); e.dataTransfer.dropEffect='move'; el.classList.add('drag-over'); el.style.zIndex=50; };
  el.ondragleave=()=>{ el.classList.remove('drag-over'); restoreZ(); };
  el.ondrop=(e)=>{
    e.preventDefault();
    el.classList.remove('drag-over');
    restoreZ();
    onDrop(readDragPayload(e));
  };
}
function clearDragSource(v, data, destGroup, destKey){
  if(!data.fromGroup) return;
  if(data.fromGroup===destGroup && data.fromKey===destKey) return;
  if(data.fromGroup==='bench') delete v.bench[data.fromKey];
  else delete v.cells[data.fromKey];
}

/* Dropping a champion onto an occupied cell/bench slot swaps the two (when dragged
   from elsewhere on the board/bench); dropping a fresh palette pick still replaces,
   since there's no prior spot to swap back into. */
function moveOrSwapChampion(v, data, destGroup, destKey){
  if(data.fromGroup===destGroup && data.fromKey===destKey) return;

  const sourceCell = data.fromGroup ? v[data.fromGroup][data.fromKey] : null;
  const carriedItems = (sourceCell && sourceCell.items) || [];
  const destOccupant = v[destGroup][destKey];

  if(destOccupant && data.fromGroup){
    // both sides occupied -- swap, carrying each side's items along with it
    v[data.fromGroup][data.fromKey]=destOccupant;
  } else if(data.fromGroup){
    clearDragSource(v, data, destGroup, destKey);
  }
  v[destGroup][destKey]={champ:data.id, items:carriedItems};
  save(); renderAll();
}

function renderBench(){
  const bench=document.getElementById('bench');
  bench.innerHTML='';
  const comp=activeComp(); const v=activeVariation(comp);
  v.bench = v.bench || {};
  for(let i=0;i<BENCH_SIZE;i++){
    const key=String(i);
    const slot=document.createElement('div');
    slot.className='bench-slot';
    const cellData = v.bench[key];
    if(cellData){
      slot.classList.add('filled');
      slot.appendChild(renderUnitAvatar(cellData));
      const rx=document.createElement('div');
      rx.className='remove-x'; rx.textContent='✕';
      rx.onclick=(e)=>{e.stopPropagation(); delete v.bench[key]; save(); renderAll();};
      slot.appendChild(rx);
      slot.draggable=true;
      slot.ondragstart=(e)=>{
        e.dataTransfer.setData('text/plain', JSON.stringify({type:'champion', id:cellData.champ, fromGroup:'bench', fromKey:key}));
        e.dataTransfer.effectAllowed='move';
        setCleanDragImage(e, slot);
      };
      slot.ondragend=(e)=>{
        if(e.dataTransfer.dropEffect==='none'){ delete v.bench[key]; save(); renderAll(); }
      };
      slot.oncontextmenu=(e)=>{ e.preventDefault(); delete v.bench[key]; save(); renderAll(); };
    }
    slot.onclick=()=>onCellClick(v,'bench',key,cellData);
    wireDropTarget(slot, (data)=>{
      if(data.type==='champion') moveOrSwapChampion(v, data, 'bench', key);
      else if(data.type==='item') attachItemAt(cellData, data.id);
    });
    bench.appendChild(slot);
  }
}

/* ---------------- traits ---------------- */
function traitCurrentTier(trait, count){
  let best=null;
  (trait.tiers||[]).forEach(t=>{ if(count>=t.min) best=t; });
  return best;
}

function renderTraits(){
  const comp=activeComp(); const v=activeVariation(comp);
  const counts={};
  Object.values(v.cells||{}).forEach(cd=>{
    const champ=CHAMPIONS.find(c=>c.id===cd.champ);
    if(champ) effectiveTraitsFor(champ,cd).forEach(t=>counts[t]=(counts[t]||0)+traitCountFor(cd.champ,t));
  });
  const list=document.getElementById('traitsList');
  const entries=Object.keys(counts)
    .map(nameEn=>({trait:TRAITS.find(t=>t.name_en===nameEn), count:counts[nameEn]}))
    .filter(e=>e.trait);
  if(!entries.length){
    list.innerHTML='<div class="empty-note">棋盤上還沒有單位</div>';
    return;
  }
  entries.forEach(e=>{ e.current=traitCurrentTier(e.trait, e.count); });
  entries.sort((a,b)=>{
    const aActive=a.current?1:0, bActive=b.current?1:0;
    if(aActive!==bActive) return bActive-aActive;
    if(aActive){
      const aIdx=a.trait.tiers.indexOf(a.current), bIdx=b.trait.tiers.indexOf(b.current);
      if(aIdx!==bIdx) return bIdx-aIdx;
    }
    return b.count-a.count;
  });

  list.innerHTML='';
  entries.forEach(({trait,count,current})=>{
    const row=document.createElement('div');
    const hlColor=highlightedTraits.get(trait.name_en);
    row.className='trait-row'+(current?'':' inactive')+(hlColor?' highlighted':'');
    if(hlColor) row.style.setProperty('--hl-color', hlColor);
    row.title='點擊以在下方單位清單標示擁有此羈絆的英雄';
    row.onclick=()=>{
      if(highlightedTraits.has(trait.name_en)){
        highlightedTraits.delete(trait.name_en);
      } else {
        const used=new Set(highlightedTraits.values());
        const color=TRAIT_HIGHLIGHT_PALETTE.find(c=>!used.has(c)) || TRAIT_HIGHLIGHT_PALETTE[highlightedTraits.size % TRAIT_HIGHLIGHT_PALETTE.length];
        highlightedTraits.set(trait.name_en, color);
      }
      renderTraits(); renderPalette();
    };

    const countBadge=document.createElement('div');
    countBadge.className='trait-count-badge'+(current?' tier-'+current.color:'');
    countBadge.textContent=count;
    row.appendChild(countBadge);

    const icon=document.createElement('img');
    icon.className='trait-icon';
    icon.src=(trait.variants && trait.variants[current?current.color:'gray']) || trait.file;
    icon.alt=trait.name;
    row.appendChild(icon);

    const info=document.createElement('div');
    info.className='trait-info';
    const nm=document.createElement('div');
    nm.className='trait-name'; nm.textContent=trait.name;
    info.appendChild(nm);

    if(trait.tiers && trait.tiers.length>1){
      const seq=document.createElement('div');
      seq.className='trait-thresholds';
      trait.tiers.forEach((t,i)=>{
        if(i>0){ const sep=document.createElement('span'); sep.className='sep'; sep.textContent='›'; seq.appendChild(sep); }
        const isCurrent=current && t.min===current.min;
        const s=document.createElement('span');
        s.className='thr'+(isCurrent?' done tier-'+t.color:'');
        s.textContent=t.min;
        seq.appendChild(s);
      });
      info.appendChild(seq);
    } else {
      const seq=document.createElement('div');
      seq.className='trait-thresholds';
      seq.textContent=count+' / '+(trait.tiers[0]?trait.tiers[0].min:1);
      info.appendChild(seq);
    }

    row.appendChild(info);
    list.appendChild(row);
  });
}

/* ---------------- augment tier board (S/A/B/C/D, DataTFT-style) ---------------- */
const TIER_DEFS=[
  {key:'S', color:'var(--tier-s)'},
  {key:'A', color:'var(--tier-a)'},
  {key:'B', color:'var(--tier-b)'},
  {key:'C', color:'var(--tier-c)'},
  {key:'D', color:'var(--tier-d)'},
];
const RARITY_ORDER={silver:0, gold:1, prism:2};

function augIconEl(aug){
  if(aug.file){
    const img=document.createElement('img'); img.src=aug.file; img.alt=aug.name; img.draggable=false;
    return img;
  }
  const badge=document.createElement('div');
  badge.className='aug-icon-fallback r-'+aug.rarity;
  badge.textContent=aug.name.slice(0,2);
  badge.title=aug.name+'（暫無圖示）';
  return badge;
}

function renderAugmentTierBoard(){
  const comp=activeComp();
  comp.augmentTiers = comp.augmentTiers || {};
  const q=document.getElementById('augmentSearch').value.trim().toLowerCase();
  const wrap=document.getElementById('augmentTierBoard');
  wrap.innerHTML='';

  // rarityFiltered drives the tier rows (S/A/B/C/D always show everything you've assigned, search shouldn't hide them);
  // visible additionally applies the text search and only drives the unranked pool below.
  const rarityFiltered = AUGMENTS
    .filter(a=>augmentRarityFilter==='all' || a.rarity===augmentRarityFilter);
  const visible = rarityFiltered.filter(a=>matchesSearch(a,q));

  function makeAugEl(a){
    const el=document.createElement('div');
    el.className='tier-aug';
    const icon=document.createElement('div');
    icon.className='tier-aug-icon';
    icon.style.borderColor = {silver:'var(--rarity-silver)',gold:'var(--rarity-gold)',prism:'var(--rarity-prism)'}[a.rarity] || 'var(--border)';
    icon.appendChild(augIconEl(a));
    const nm=document.createElement('div');
    nm.className='tier-aug-name'; nm.textContent=a.name;
    el.appendChild(icon); el.appendChild(nm);
    el.title=a.name+'（拖曳到其他分級，右鍵移除分級）';
    el.draggable=true;
    el.ondragstart=(e)=>{
      e.dataTransfer.setData('text/plain', JSON.stringify({type:'augment', id:a.id}));
      e.dataTransfer.effectAllowed='move';
      setCleanDragImage(e, el);
    };
    el.oncontextmenu=(e)=>{
      e.preventDefault();
      if(comp.augmentTiers[a.id]===undefined) return;
      delete comp.augmentTiers[a.id];
      save(); renderAugmentTierBoard();
    };
    return el;
  }

  function setTier(augId, tierKey){
    if(tierKey===null) delete comp.augmentTiers[augId];
    else comp.augmentTiers[augId]=tierKey;
    save(); renderAugmentTierBoard();
  }

  const board=document.createElement('div');
  board.className='tier-board';

  TIER_DEFS.forEach(def=>{
    const row=document.createElement('div');
    row.className='tier-row';
    const label=document.createElement('div');
    label.className='tier-label'; label.style.background=def.color; label.textContent=def.key;
    row.appendChild(label);
    const chips=document.createElement('div');
    chips.className='tier-chips-row';
    const augs=rarityFiltered.filter(a=>comp.augmentTiers[a.id]===def.key);
    if(!augs.length){
      const e=document.createElement('span'); e.className='tier-empty-hint'; e.textContent='（空）';
      chips.appendChild(e);
    }
    augs.forEach(a=>chips.appendChild(makeAugEl(a)));
    wireDropTarget(chips, (data)=>{ if(data.type==='augment') setTier(data.id, def.key); });
    row.appendChild(chips);
    board.appendChild(row);
  });

  const unrankedRow=document.createElement('div');
  unrankedRow.className='tier-row unranked';
  const unrankedLabel=document.createElement('div');
  unrankedLabel.className='tier-label unranked'; unrankedLabel.textContent='未分級';
  unrankedRow.appendChild(unrankedLabel);
  const unrankedChips=document.createElement('div');
  unrankedChips.className='tier-chips-row';
  const unranked=visible.filter(a=>!comp.augmentTiers[a.id])
    .sort((a,b)=>(RARITY_ORDER[a.rarity]??99)-(RARITY_ORDER[b.rarity]??99));
  if(!unranked.length){
    const e=document.createElement('span'); e.className='tier-empty-hint'; e.textContent='（空）';
    unrankedChips.appendChild(e);
  }
  unranked.forEach(a=>unrankedChips.appendChild(makeAugEl(a)));
  wireDropTarget(unrankedChips, (data)=>{ if(data.type==='augment') setTier(data.id, null); });
  unrankedRow.appendChild(unrankedChips);
  board.appendChild(unrankedRow);

  wrap.appendChild(board);
}

/* ---------------- palette: units/items ---------------- */
function renderPalette(){
  const search=document.getElementById('paletteSearch').value.trim().toLowerCase();
  const unitWrap=document.getElementById('unitPalette');
  const itemWrap=document.getElementById('itemPalette');
  unitWrap.style.display = paletteMode==='unit' ? '' : 'none';
  itemWrap.style.display = paletteMode==='item' ? '' : 'none';

  unitWrap.innerHTML='';
  for(let cost=1;cost<=5;cost++){
    const champs=CHAMPIONS.filter(c=>c.cost===cost && matchesSearch(c,search));
    if(!champs.length) continue;
    const group=document.createElement('div');
    group.className='cost-group';
    const label=document.createElement('div');
    label.className='glabel';
    label.style.color=COST_COLORS[cost];
    label.textContent=cost+' 費';
    group.appendChild(label);
    const sw=document.createElement('div');
    sw.className='swatches';
    champs.forEach(c=>{
      const el=document.createElement('div');
      el.className='unit-swatch';
      el.style.borderColor=COST_COLORS[cost];
      const hlTrait=(c.traits_en||c.traits).find(t=>highlightedTraits.has(t));
      if(hlTrait){ el.classList.add('trait-lit'); el.style.setProperty('--hl-color', highlightedTraits.get(hlTrait)); }
      else if(highlightedTraits.size>0){ el.classList.add('trait-dimmed'); }
      const img=document.createElement('img'); img.src=c.file; img.alt=c.name; img.draggable=false;
      el.appendChild(img);
      el.title=c.name+' · '+c.traits.join('/')+'（點擊直接上場，從棋盤左下往右上依序放置）';
      el.draggable=true;
      el.ondragstart=(e)=>{ e.dataTransfer.setData('text/plain', JSON.stringify({type:'champion', id:c.id})); e.dataTransfer.effectAllowed='move'; setCleanDragImage(e, el); };
      el.onclick=()=>{
        selectedItem=null;
        placeChampionNext(c.id);
      };
      sw.appendChild(el);
    });
    group.appendChild(sw);
    unitWrap.appendChild(group);
  }

  itemWrap.innerHTML='';
  const catsSeen={};
  ITEMS.filter(i=>matchesSearch(i,search)).forEach(it=>{ (catsSeen[it.cat]=catsSeen[it.cat]||[]).push(it); });
  ITEM_CATEGORY_ORDER.filter(cat=>catsSeen[cat]).forEach(cat=>{
    const items=catsSeen[cat];
    const group=document.createElement('div');
    group.className='cost-group';
    const label=document.createElement('div');
    label.className='glabel'; label.style.color='var(--cyan)';
    label.textContent=ITEM_CATEGORY_LABELS[cat]||cat;
    group.appendChild(label);
    const sw=document.createElement('div'); sw.className='swatches';
    items.forEach(it=>{
      const el=document.createElement('div');
      el.className='item-swatch'+(selectedItem===it.id?' selected':'');
      const img=document.createElement('img'); img.src=it.file; img.alt=it.name; img.draggable=false;
      el.appendChild(img);
      el.title=it.name;
      el.draggable=true;
      el.ondragstart=(e)=>{ e.dataTransfer.setData('text/plain', JSON.stringify({type:'item', id:it.id})); e.dataTransfer.effectAllowed='move'; setCleanDragImage(e, el); };
      el.onclick=()=>{
        selectedItem = selectedItem===it.id ? null : it.id;
        renderAll();
      };
      sw.appendChild(el);
    });
    group.appendChild(sw);
    itemWrap.appendChild(group);
  });

  const hint=document.getElementById('selectionHint');
  if(selectedItem){
    const it=ITEMS.find(x=>x.id===selectedItem);
    hint.textContent='已選取道具：'+it.name+'（點單位附加）';
  } else {
    hint.textContent='未選取';
  }
}

/* ---------------- notes ---------------- */
function wireNotesField(field, areaId, savedId){
  const target=activeVariation(); // notes live on the active variation, so each 組法 has its own
  const area=document.getElementById(areaId);
  if(document.activeElement!==area) area.value=target[field]||'';
  area.oninput=()=>{
    target[field]=area.value;
    save();
    document.getElementById(savedId).textContent='已自動儲存';
    clearTimeout(area._t);
    area._t=setTimeout(()=>{ document.getElementById(savedId).textContent=''; },1200);
  };
}
function renderNotes(){
  wireNotesField('notes','notesArea','notesSaved');
}

/* ---------------- composition / variation bar ---------------- */
function startVariationRename(v, chip, nm){
  const input=document.createElement('input');
  input.className='var-chip-edit';
  input.value=v.name;
  chip.replaceChild(input, nm);
  input.focus(); input.select();
  const commit=()=>{
    const val=input.value.trim();
    if(val) v.name=val;
    save(); renderAll();
  };
  input.onblur=commit;
  input.onkeydown=(ke)=>{
    if(ke.key==='Enter'){ ke.preventDefault(); commit(); }
    else if(ke.key==='Escape'){ ke.preventDefault(); renderAll(); }
  };
  input.onclick=(ce)=>ce.stopPropagation();
}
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
  {key:'economy', label:'經濟要求', weight:0.375, max:3, invert:true, lowHint:'便宜', highHint:'要三星5費/頂裝'},
  {key:'augmentDep', label:'強化裝備依賴度', weight:0.3125, max:3, invert:true, hasX:true, lowHint:'不挑強化裝備', highHint:'有點挑'},
];
const COMP_TIER_ORDER={S:0, A:1, B:2, C:3, X:4};
function favorableScore(dim, raw){
  return dim.invert ? (dim.max+1-raw) : raw;
}
function computeCompTier(comp){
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
  if(avg>=4) return 'S';
  if(avg>=3) return 'A';
  if(avg>=2) return 'B';
  return 'C';
}
function renderCompBar(){
  const wrap=document.getElementById('compSelectWrap');
  wrap.innerHTML='<select id="compSelect"></select>';
  const select=document.getElementById('compSelect');
  const ver=activeVersion();
  const sorted=[...ver.compositions].sort((a,b)=>{
    const ta=computeCompTier(a), tb=computeCompTier(b);
    const ra=ta!=null?COMP_TIER_ORDER[ta]:99;
    const rb=tb!=null?COMP_TIER_ORDER[tb]:99;
    return ra-rb;
  });
  sorted.forEach(c=>{
    const opt=document.createElement('option');
    const t=computeCompTier(c);
    opt.value=c.id; opt.textContent=(t?'【'+t+'】':'')+c.name;
    if(c.id===ver.activeCompId) opt.selected=true;
    select.appendChild(opt);
  });
  select.onchange=(e)=>{
    ver.activeCompId=e.target.value;
    selectedItem=null;
    save(); renderAll();
  };

  const comp=activeComp();
  const tier=computeCompTier(comp);
  const badge=document.getElementById('compTierBadge');
  badge.className='comp-tier-badge'+(tier?' tier-'+tier:'');
  badge.textContent=tier||'未評分';

  const row=document.getElementById('variationRow');
  row.innerHTML='';
  comp.variations.forEach(v=>{
    const chip=document.createElement('div');
    chip.className='var-chip'+(v.id===comp.activeVariationId?' active':'');
    const nm=document.createElement('span'); nm.className='name'; nm.textContent=v.name;
    nm.title='點擊切換組法';
    nm.onclick=()=>{ comp.activeVariationId=v.id; save(); renderAll(); };
    chip.appendChild(nm);
    if(v.id===pendingVariationEdit){
      pendingVariationEdit=null;
      startVariationRename(v, chip, nm);
    }
    const edit=document.createElement('span'); edit.className='edit'; edit.textContent='✎';
    edit.title='重新命名';
    edit.onclick=(e)=>{ e.stopPropagation(); startVariationRename(v, chip, nm); };
    chip.appendChild(edit);
    if(comp.variations.length>1){
      const x=document.createElement('span'); x.className='x'; x.textContent='✕';
      x.onclick=(e)=>{
        e.stopPropagation();
        comp.variations=comp.variations.filter(vv=>vv.id!==v.id);
        if(comp.activeVariationId===v.id) comp.activeVariationId=comp.variations[0].id;
        save(); renderAll();
      };
      chip.appendChild(x);
    }
    row.appendChild(chip);
  });
  const add=document.createElement('div');
  add.className='var-chip add';
  add.textContent='＋ 新增組法';
  add.title='會複製第一個組法的站位當作起點，方便修改';
  add.onclick=()=>{
    const base=comp.variations[0];
    const nv={
      id:uid('v'), name:'組法 '+(comp.variations.length+1),
      cells: base ? JSON.parse(JSON.stringify(base.cells)) : {},
      bench: base ? JSON.parse(JSON.stringify(base.bench)) : {},
      notes: base ? (base.notes||'') : '',
    };
    comp.variations.push(nv);
    comp.activeVariationId=nv.id;
    pendingVariationEdit=nv.id;
    save(); renderAll();
  };
  row.appendChild(add);
}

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
      b.onclick=()=>{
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
      x.onclick=()=>{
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
  renderVersionBar();
  renderCompBar();
  renderCompRating();
  renderBoard();
  renderBench();
  renderTraits();
  renderAugmentTierBoard();
  renderPalette();
  renderNotes();
}

/* ---------------- version pill: each version holds its own full set of compositions ---------------- */
let pendingVersionRename=false;
const versionWrap=document.getElementById('versionWrap');
function closeVersionMenu(){ versionWrap.classList.remove('open'); }
function renderVersionBar(){
  const cur=activeVersion();
  const pill=document.getElementById('versionPill');
  pill.textContent=cur.name;
  pill.style.display='';
  const oldInput=versionWrap.querySelector('.version-name-edit');
  if(oldInput) oldInput.remove();

  const menu=document.getElementById('versionMenu');
  menu.innerHTML='';
  // newest first: the version you're most likely working on sits on top
  [...state.versions].reverse().forEach(ver=>{
    const row=document.createElement('div');
    row.className='version-item'+(ver===cur?' active':'');
    const nm=document.createElement('span'); nm.textContent=ver.name;
    const ct=document.createElement('span'); ct.className='count'; ct.textContent=ver.compositions.length+' 個陣容';
    row.append(nm, ct);
    row.onclick=()=>{
      closeVersionMenu();
      if(ver===cur) return;
      state.activeVersionId=ver.id;
      selectedItem=null;
      save(); renderAll();
    };
    menu.appendChild(row);
  });
  const actions=document.createElement('div'); actions.className='version-actions';
  const mk=(label, cls, title, fn)=>{
    const b=document.createElement('button'); b.type='button'; b.className='btn small '+cls;
    b.textContent=label; if(title) b.title=title;
    b.onclick=(e)=>{ e.stopPropagation(); closeVersionMenu(); fn(); };
    actions.appendChild(b);
  };
  mk('＋ 新版本','primary','複製目前這個版本的所有陣容（含組法、評分、筆記、強化分級）成為新版本，舊版本原封不動保留', newVersion);
  mk('改名','','', startVersionRename);
  if(state.versions.length>1) mk('刪除','danger ghost','刪除目前這個版本', deleteVersion);
  menu.appendChild(actions);

  if(pendingVersionRename){ pendingVersionRename=false; startVersionRename(); }
}
function startVersionRename(){
  const ver=activeVersion();
  const pill=document.getElementById('versionPill');
  const input=document.createElement('input');
  input.className='version-name-edit';
  input.value=ver.name;
  pill.style.display='none';
  versionWrap.insertBefore(input, pill);
  input.focus(); input.select();
  let done=false;
  const commit=()=>{
    if(done) return; done=true;
    const val=input.value.trim();
    if(val) ver.name=val;
    save(); renderAll();
  };
  input.onblur=commit;
  input.onkeydown=(ke)=>{
    if(ke.key==='Enter'){ ke.preventDefault(); commit(); }
    else if(ke.key==='Escape'){ ke.preventDefault(); done=true; renderAll(); }
  };
}
function newVersion(){
  const base=activeVersion();
  // deep copy every composition (variations, ratings, notes, augment tiers) so the old version stays untouched
  const nv=JSON.parse(JSON.stringify(base));
  nv.id=uid('ver');
  nv.name='版本 '+(state.versions.length+1);
  state.versions.push(nv);
  state.activeVersionId=nv.id;
  pendingVersionRename=true;
  save(); renderAll();
}
function deleteVersion(){
  if(state.versions.length<=1) return;
  const ver=activeVersion();
  if(!confirm('確定要刪除版本「'+ver.name+'」以及裡面全部 '+ver.compositions.length+' 個陣容嗎？')) return;
  state.versions=state.versions.filter(v=>v!==ver);
  state.activeVersionId=state.versions[state.versions.length-1].id;
  selectedItem=null;
  save(); renderAll();
}
document.getElementById('versionPill').onclick=(e)=>{ e.stopPropagation(); versionWrap.classList.toggle('open'); };
document.addEventListener('click', (e)=>{ if(!versionWrap.contains(e.target)) closeVersionMenu(); });
document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') closeVersionMenu(); });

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

/* ---------------- one-click save: remembers a file handle (backups/ folder) via File System Access API,
   falls back to a plain browser download if the API isn't available (e.g. Firefox/Safari). ---------------- */
const HANDLE_DB='tftNotebookHandles', HANDLE_STORE='handles', HANDLE_KEY='saveFile';
function idbGet(key){
  return new Promise((resolve)=>{
    const req=indexedDB.open(HANDLE_DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(HANDLE_STORE);
    req.onsuccess=()=>{
      const tx=req.result.transaction(HANDLE_STORE,'readonly');
      const getReq=tx.objectStore(HANDLE_STORE).get(key);
      getReq.onsuccess=()=>resolve(getReq.result||null);
      getReq.onerror=()=>resolve(null);
    };
    req.onerror=()=>resolve(null);
  });
}
function idbSet(key,val){
  return new Promise((resolve)=>{
    const req=indexedDB.open(HANDLE_DB,1);
    req.onupgradeneeded=()=>req.result.createObjectStore(HANDLE_STORE);
    req.onsuccess=()=>{
      const tx=req.result.transaction(HANDLE_STORE,'readwrite');
      tx.objectStore(HANDLE_STORE).put(val,key);
      tx.oncomplete=()=>resolve(true);
      tx.onerror=()=>resolve(false);
    };
    req.onerror=()=>resolve(false);
  });
}
async function verifyWritePermission(handle){
  const opts={mode:'readwrite'};
  if((await handle.queryPermission(opts))==='granted') return true;
  if((await handle.requestPermission(opts))==='granted') return true;
  return false;
}
function downloadFallback(){
  const blob=new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  const ts=new Date().toISOString().slice(0,10);
  a.href=url;
  a.download=`tft-comp-notebook-備份-${ts}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
}
document.getElementById('btnExport').onclick=async ()=>{
  if(!window.showSaveFilePicker){ downloadFallback(); return; }
  try{
    let handle=await idbGet(HANDLE_KEY);
    if(handle && await verifyWritePermission(handle)){
      const writable=await handle.createWritable();
      await writable.write(JSON.stringify(state,null,2));
      await writable.close();
      return;
    }
    handle=await window.showSaveFilePicker({
      id:'tft-comp-notebook-save',
      suggestedName:'tft-comp-notebook-存檔.json',
      types:[{description:'JSON', accept:{'application/json':['.json']}}]
    });
    const writable=await handle.createWritable();
    await writable.write(JSON.stringify(state,null,2));
    await writable.close();
    await idbSet(HANDLE_KEY, handle);
  }catch(err){
    if(err.name!=='AbortError') downloadFallback();
  }
};
document.getElementById('btnImport').onclick=()=>{
  modalTitle.textContent='匯入 JSON（選擇檔案，或貼上先前匯出的內容）';
  modalText.value='';
  modalText.readOnly=false;
  modalConfirm.style.display='';
  document.getElementById('modalFilePick').style.display='';
  backdrop.classList.add('open');
};
document.getElementById('modalCancel').onclick=()=>backdrop.classList.remove('open');
document.getElementById('modalFilePick').onclick=()=>document.getElementById('modalFileInput').click();
document.getElementById('modalFileInput').onchange=(e)=>{
  const file=e.target.files[0];
  if(!file) return;
  const reader=new FileReader();
  reader.onload=()=>{ modalText.value=reader.result; };
  reader.readAsText(file);
  e.target.value='';
};
modalConfirm.onclick=()=>{
  try{
    const parsed=JSON.parse(modalText.value);
    if(!Array.isArray(parsed.versions) && !Array.isArray(parsed.compositions)) throw new Error('格式不正確');
    state=parsed; migrateState(state); save(); renderAll();
    backdrop.classList.remove('open');
  }catch(e){
    alert('JSON 格式錯誤：'+e.message);
  }
};

/* click elsewhere in palette area cancels selection via Escape */
document.addEventListener('keydown',(e)=>{
  if(e.key==='Escape'){ selectedItem=null; renderPalette(); }
});

/* mouse wheel doesn't scroll during a native HTML5 drag, so auto-scroll near the viewport edges instead */
document.addEventListener('dragover',(e)=>{
  const margin=80, maxSpeed=22;
  const y=e.clientY, h=window.innerHeight;
  if(y<margin) window.scrollBy(0, -maxSpeed*(1-y/margin));
  else if(y>h-margin) window.scrollBy(0, maxSpeed*(1-(h-y)/margin));
});

/* ---------------- boot ---------------- */
load().then(renderAll);

})();
