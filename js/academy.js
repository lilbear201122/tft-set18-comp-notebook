"use strict";
/* 「匯入 TFT Academy」：從 tftacademy.com 的陣容分級抓陣容，勾選後加進筆記本的「TFT Academy」版本。
   - 資料在瀏覽器直接抓（對方 API 允許跨站讀取），不經過我們的伺服器；那是對方網站自己用的網址、沒有公開保證，
     哪天改版抓不到就顯示「抓不到」，不影響其他功能。
   - 對方用的是遊戲檔代號（DA_Zeri19、DA_SpearOfShojin），跟 CHAMPIONS／ITEMS／AUGMENTS 的 apiName 一樣，直接對；樂器、煉獄偶像放進 v.summons（js/summons.js，2026-11-27 起；原本略過）。
   - 每個陣容：終局站位＋裝備 → 組法「Academy 終局」；前期 → 組法「Academy 前期」（對方沒給位置，照定位自動排）；
     推薦增幅 → 增幅分級 A；星級、打法提示、替代出裝、原網址 → 組法筆記（對方寫的英文原文，只給自己看）。
   - 匯入到沒有規則版本號的「TFT Academy」版本，不混進自己的陣容。comp.source 記對方的 id 和更新時間：
     再匯入同一個陣容只換掉 Academy 那兩個組法（自己另加的組法、陣容筆記、自己排的增幅分級都不動），對方沒更新就跳過。
   - 存檔照「匯入連結」：伺服器確認存好才算成功，失敗整個還原。 */
(function(){
  const API = 'https://tftacademy.com/api/tierlist/comps?set=';
  const PAGE = 'https://tftacademy.com/tierlist/comps/';
  const VERSION_NAME = 'TFT Academy';
  const TIER_ORDER = ['S', 'A', 'B', 'C', 'X'];
  const DEFAULT_TIERS = new Set(['S', 'A']);
  const MAX_TEXT = 4000;
  const $ = id => document.getElementById(id);
  const setNo = (typeof NOTES_DATA !== 'undefined' && NOTES_DATA.set) || 19;
  const idBy = list => Object.fromEntries(list.filter(x => x.apiName).map(x => [x.apiName, x.id]));
  const CH = idBy(CHAMPIONS), IT = idBy(ITEMS), AU = idBy(AUGMENTS);
  const champName = api => (CHAMPIONS.find(c => c.apiName === api) || {}).name || api;
  const itemName = api => (ITEMS.find(i => i.apiName === api) || {}).name || api;
  const str = (x, n) => (typeof x === 'string' ? x : '').slice(0, n || MAX_TEXT);

  let guides = [], skipped = new Set();

  function academyVersion(create){
    let ver = state.versions.find(v => !v.rulesVersion && v.name === VERSION_NAME);
    if(!ver && create){
      ver = { id: uid('ver'), name: VERSION_NAME, note: '', activeCompId: null, compositions: [] };
      state.versions.push(ver);
    }
    return ver;
  }
  const existing = g => { const ver = academyVersion(false); return ver && ver.compositions.find(c => c.source && c.source.site === 'tftacademy' && c.source.id === g.id); };

  function items(list){
    return (Array.isArray(list) ? list : []).map(a => IT[a] || (skipped.add(a), null)).filter(Boolean).slice(0, 3);   // 不去重：常常兩把同樣的武器
  }
  function finalCells(units, summons){
    const cells = {};
    (units || []).forEach(u => {
      const id = CH[u.apiName], i = u.boardIndex;
      if(!id && !(summons && SUMMON_BY_API[u.apiName])){ skipped.add(u.apiName); return; }
      if(!Number.isInteger(i) || i < 0 || i >= BOARD_COLS * BOARD_ROWS) return;
      const key = (i % BOARD_COLS) + '-' + Math.floor(i / BOARD_COLS);
      if(id) cells[key] = { champ: id, items: items(u.items) };
      else summons[key] = u.apiName;
    });
    return cells;
  }
  function earlyCells(units){
    const v = { cells: {} };
    (units || []).forEach(u => {
      const id = CH[u.apiName];
      if(!id){ skipped.add(u.apiName); return; }
      const key = nextEmptyBoardKeyFor(v, CHAMPIONS.find(c => c.id === id));
      if(key) v.cells[key] = { champ: id, items: items(u.items) };
    });
    return v.cells;
  }
  function stars(units){
    return (units || []).filter(u => u.stars > 1 && CH[u.apiName]).map(u => champName(u.apiName) + ' ' + u.stars + '★').join('、');
  }
  function notes(g){
    const out = [`來源：TFT Academy「${str(g.metaTitle || g.title, 200)}」（${str(g.tier, 4)} 級・${str(g.style, 60)}・${str(g.difficulty, 20)}）`,
                 PAGE + encodeURIComponent(str(g.compSlug, 200)) + '　（更新 ' + str(g.updated, 10) + '）'];
    const s = stars(g.finalComp);
    if(s) out.push('', '星級：' + s);
    if(g.augmentsTip) out.push('', '增幅／玩法：' + str(g.augmentsTip));
    (g.tips || []).forEach(t => out.push('', str(t.stage, 40) + '：' + str(t.tip)));
    const alt = (g.altBuilds || []).filter(a => CH[a.apiName]).map(a => champName(a.apiName) + '：' + (a.items || []).map(itemName).join('、'));
    if(alt.length) out.push('', '替代出裝：' + alt.join('；'));
    const cap = (g.maxCap || []).filter(a => CH[a.apiName]).map(a => champName(a.apiName) + (a.stars > 1 ? ' ' + a.stars + '★' : '')
      + ((a.predecessors || []).length ? '（取代 ' + a.predecessors.map(champName).join('、') + '）' : ''));
    if(cap.length) out.push('', '上限加入：' + cap.join('、'));
    return out.join('\n');
  }
  function variations(g){
    const sm = {};
    const fin = { id: uid('v'), name: 'Academy 終局', source: 'academy:final', cells: finalCells(g.finalComp, sm), bench: {}, notes: notes(g) };
    if(Object.keys(sm).length) fin.summons = sm;
    const vs = [fin];
    if((g.earlyComp || []).length) vs.push({ id: uid('v'), name: 'Academy 前期', source: 'academy:early', cells: earlyCells(g.earlyComp), bench: {}, notes: '' });
    return vs;
  }
  /* 陣容名：對方標題裡的英雄、羈絆英文換成官方繁中（長的詞先換，K/DA、True Damage 這種多字的才不會被拆開），其他字照留。
     不再加「S｜」：那是對方的評級，跟自己的評分混在一起會誤會；對方評級記在 comp.source.tier 和終局組法筆記。 */
  const NAME_WORDS = [...CHAMPIONS.map(c => [c.name_en, c.name]), ...TRAITS.map(t => [t.name_en, t.name])]
    .filter(([en, zh]) => en && zh && en !== zh).sort((a, b) => b[0].length - a[0].length);
  const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const NAME_RE = NAME_WORDS.length ? new RegExp('(^|[^A-Za-z])(' + NAME_WORDS.map(([en]) => esc(en)).join('|') + ')(?![A-Za-z])', 'gi') : null;
  const NAME_MAP = Object.fromEntries(NAME_WORDS.map(([en, zh]) => [en.toLowerCase(), zh]));
  const zhTitle = t => NAME_RE ? t.replace(NAME_RE, (m, pre, w) => pre + (NAME_MAP[w.toLowerCase()] || w)).replace(/\s+/g, ' ').trim() : t;
  const compName = g => zhTitle(str(g.metaTitle || g.title, 200));
  const OLD_NAME = /^([SABCDX])\s*[|｜]\s*/;   // 11-26 以前匯入的名字「S｜Juggernaut Graves」
  const autoNamed = old => old.name === (old.source && old.source.autoName) || OLD_NAME.test(old.name || '');
  /* 舊名字換成新規則（不用重新匯入）：開頁時跑一次（js/boot.js），有改就存。只動程式取的名字，自己改過的不碰。
     朋友反映 11-26 以前匯入的還是英文：因為「已匯入、對方沒更新」的陣容按匯入會被略過，名字一直沒換。 */
  window.academyRenameOld = () => {
    let n = 0;
    (state.versions || []).forEach(v => (v.compositions || []).forEach(c => {
      if (!(c.source && c.source.site === 'tftacademy')) return;
      const m = OLD_NAME.exec(c.name || '');
      if (!m) return;
      c.name = zhTitle(c.name.slice(m[0].length));
      c.source.autoName = c.name; if (!c.source.tier) c.source.tier = m[1];
      n++;
    }));
    return n;
  };

  function apply(g){
    const ver = academyVersion(true), old = existing(g), vs = variations(g);
    const augs = {};
    (g.augments || []).forEach(a => { if(AU[a.apiName]) augs[AU[a.apiName]] = 'A'; else skipped.add(a.apiName); });
    if(!old){
      const comp = { id: uid('comp'), name: compName(g), rating: {}, augmentTiers: augs, activeVariationId: vs[0].id, variations: vs,
                     source: { site: 'tftacademy', id: g.id, updated: g.updated, tier: str(g.tier, 4), autoName: compName(g) } };
      ver.compositions.push(comp);
      return comp;
    }
    const keep = (old.variations || []).filter(v => !String(v.source || '').startsWith('academy:'));
    vs.forEach(v => { const was = (old.variations || []).find(x => x.source === v.source); if(was && was.roles) v.roles = was.roles; });   // 自己標的主C／主T 留著
    old.variations = [...vs, ...keep];
    if(!old.variations.some(v => v.id === old.activeVariationId)) old.activeVariationId = vs[0].id;
    Object.entries(augs).forEach(([id, t]) => { if(old.augmentTiers[id] === undefined) old.augmentTiers[id] = t; });
    if(autoNamed(old)) old.name = compName(g);   // 自己改過名字就不蓋
    old.source.updated = g.updated; old.source.tier = str(g.tier, 4); old.source.autoName = compName(g);
    return old;
  }

  function status(t){ $('academyStatus').textContent = t; }
  function stateOf(g){ const c = existing(g); return !c ? '新' : (c.source.updated === g.updated ? '已匯入' : '有更新'); }
  function renderList(){
    const box = $('academyList');
    box.replaceChildren();
    TIER_ORDER.concat([...new Set(guides.map(g => g.tier))].filter(t => !TIER_ORDER.includes(t))).forEach(tier => {
      const list = guides.filter(g => g.tier === tier);
      if(!list.length) return;
      const h = document.createElement('div'); h.className = 'academy-tier'; h.textContent = tier + ' 級';
      box.appendChild(h);
      list.forEach(g => {
        const st = stateOf(g);
        const row = document.createElement('label'); row.className = 'share-check academy-row';
        const cb = document.createElement('input'); cb.type = 'checkbox'; cb.value = g.id;
        cb.checked = DEFAULT_TIERS.has(tier) && st !== '已匯入';
        const name = document.createElement('span'); name.textContent = compName(g); name.title = str(g.metaTitle || g.title, 200);
        const meta = document.createElement('small'); meta.textContent = str(g.style, 60) + (st === '新' ? '' : '・' + st);
        row.append(cb, name, meta);
        box.appendChild(row);
      });
    });
    count();
  }
  function count(){
    const n = $('academyList').querySelectorAll('input:checked').length;
    $('academyConfirm').disabled = !n;
    $('academyConfirm').textContent = n ? `匯入 ${n} 個` : '匯入';
  }

  $('btnAcademy').onclick = async () => {
    $('academyBackdrop').classList.add('open');
    $('academyList').replaceChildren();
    $('academyConfirm').disabled = true;
    status('讀取中…');
    try{
      const r = await fetch(API + setNo, { cache: 'no-store' });
      if(!r.ok) throw new Error(r.status);
      const j = await r.json();
      guides = (j && Array.isArray(j.guides) ? j.guides : []).filter(g => g && g.id && g.isPublic !== false && Number(g.set) === Number(setNo));
      if(!guides.length){ status('TFT Academy 目前沒有 Set ' + setNo + ' 的陣容。'); return; }
      status(guides.length + ' 個陣容');
      renderList();
    }catch(e){ status('抓不到 TFT Academy 的資料（網站可能改版或連不上）。'); }
  };
  $('academyList').onchange = count;
  $('academyClose').onclick = () => $('academyBackdrop').classList.remove('open');
  $('academyConfirm').onclick = async () => {
    const ids = new Set([...$('academyList').querySelectorAll('input:checked')].map(x => x.value));
    const picked = guides.filter(g => ids.has(g.id) && stateOf(g) !== '已匯入');
    if(!picked.length){ status('勾的都已經匯入過，對方也沒更新。'); return; }
    if(!storeOk || storeConflict){ status('現在存不進筆記本，請重新整理後再試。'); return; }
    const snapshot = JSON.stringify(state);
    skipped = new Set();
    $('academyConfirm').disabled = true;
    let last = null;
    picked.forEach(g => { last = apply(g); });
    const ver = academyVersion(false);
    ver.activeCompId = last.id;
    state.activeVersionId = ver.id;
    if(storeTimer){ clearTimeout(storeTimer); storeTimer = null; }
    const ok = await storeSend(false);   // 伺服器確認存好才算成功
    if(!ok){
      state = JSON.parse(snapshot);
      status('沒有存成功，請重新整理後再試。');
      count();
      return;
    }
    try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){}
    $('academyBackdrop').classList.remove('open');
    renderAll();
    if(skipped.size) console.info('TFT Academy 匯入：略過對不到的代號', [...skipped]);
  };
})();
