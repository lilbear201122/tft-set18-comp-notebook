"use strict";
/* ---------------- 滑鼠停留資訊卡（比照英雄筆記頁 js/notes/hover.js） ----------------
   英雄、羈絆的資料來自英雄筆記的 js/notes/data.js（NOTES_DATA，index.html 在這支前面載入）；增幅用 data.js 的 AUGMENTS。
   要顯示卡片的元素加上：data-unit="<apiName>"、data-trait-name="<英文羈絆名>"、data-aug="<增幅 id>"、data-item="<裝備 id>"（裝備資料是 data.js 的 ITEMS，來自根目錄 遊戲資料/）。
   「我的筆記」唯讀，從伺服器的 /api/store/unitnotes 讀一次；沒開伺服器就不顯示。
   包在函式裡：筆記本自己也有 TRAITS 之類的全域名稱，避免撞名。 */
(() => {
  if (!NB_FEAT.hover) return;   // 分享頁不跳資訊卡（js/mode.js）
  const U = Object.fromEntries(NOTES_DATA.units.map(u => [u.id, u]));
  const T = Object.fromEntries(NOTES_DATA.traits.map(t => [t.id, t]));
  const T_BY_NAME = Object.fromEntries(NOTES_DATA.traits.map(t => [t.name_en, t]));   // data-trait-name 是英文羈絆名
  const MEMBERS = {};
  NOTES_DATA.units.forEach(u => u.traits.forEach(t => (MEMBERS[t] = MEMBERS[t] || []).push(u.id)));
  // 合作：英雄資料把 Collab 寫死在某幾隻身上是錯的，改問 championTraits（索娜＋目前站位版本選的那組）
  const COLLAB_TID = (NOTES_DATA.traits.find(t => t.name_en === 'Collab') || {}).id;
  const CHAMP_BY_API = Object.fromEntries(CHAMPIONS.filter(c => c.apiName).map(c => [c.apiName, c]));
  function hasCollab(uid) {
    const c = CHAMP_BY_API[uid];
    return !!c && championTraits(c, activeVariation()).includes(COLLAB);
  }
  function traitsOf(u) {
    const ts = u.traits.filter(t => t !== COLLAB_TID);
    if (COLLAB_TID && hasCollab(u.id)) ts.push(COLLAB_TID);
    return ts;
  }
  function membersOf(tid) {
    return tid === COLLAB_TID ? NOTES_DATA.units.filter(u => hasCollab(u.id)).map(u => u.id) : (MEMBERS[tid] || []);
  }
  const A = Object.fromEntries(AUGMENTS.map(a => [a.id, a]));
  const TIER = { bronze: 'var(--t-bronze)', silver: 'var(--t-silver)', gold: 'var(--t-gold)', prismatic: 'var(--t-prism)', prism: 'var(--t-prism)', chromatic: 'var(--t-prism)', unique: 'var(--t-unique)' };
  const TYPE_LABEL = { Band: '樂團', Class: '職業', Unique: '單人', Origin: '特殊' };
  const RARITY_LABEL = { silver: '銀色增幅', gold: '金色增幅', prism: '稜彩增幅' };
  const COST_VAR = c => `var(--cost${c})`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  let notes = { unit: {}, trait: {} };
  if (/^https?:$/.test(location.protocol)) {
    fetch('/api/store/unitnotes', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
      .then(j => { if (j && j.data) { migrateNoteKeys(j.data); notes = { unit: j.data.unit || {}, trait: j.data.trait || {} }; } }).catch(() => {});
  }
  const note = (kind, id) => (notes[kind][id] && notes[kind][id].text) || '';
  const myNote = n => n ? `<div class="my">${esc(n)}</div>` : '';

  const pips = t => `<span class="pips">${t.bps.map((b, i) => `<span class="pip" style="--tc:${TIER[t.styles[i]] || TIER.bronze}">${b}</span>`).join('')}</span>`;
  function effectHtml(t) {
    const styleOf = n => TIER[t.styles[t.bps.indexOf(n)]] || TIER[t.type === 'Unique' ? 'unique' : 'bronze'];
    const rows = (t.levels || []).map(l => `<div class="lv" style="--tc:${styleOf(l.n)}"><span class="pip">${l.n}${l.star ? '★' : ''}</span><span>${esc(l.text)}</span></div>`).join('');
    return `${t.desc ? `<p class="tdesc">${esc(t.desc)}</p>` : ''}${rows ? `<div class="lvs">${rows}</div>` : ''}`;
  }

  function unitCard(u) {
    return `<div class="art" style="background-image:url('${u.splash}')"><h3>${esc(u.name)}</h3><div class="tl">${traitsOf(u).map(t => `<span>${T[t].icon ? `<img src="${T[t].icon}">` : ''}${esc(T[t].name)}</span>`).join('')}</div>
      <span class="c" style="background:${COST_VAR(u.cost)}">${u.cost} 費</span></div>
      <div class="body"><div class="ab"><img src="${u.abilityIcon}" onerror="this.remove()"><b>${esc(u.ability)}</b>${u.stats.mana ? `<span class="mana">◆ ${u.stats.mana0 || 0}/${u.stats.mana}</span>` : ''}</div>
      <p>${esc(u.abilityDesc)}</p>${u.unlock ? `<p style="color:var(--warn-ink);-webkit-line-clamp:3">解鎖：${esc(u.unlock)}</p>` : ''}${myNote(note('unit', u.id))}</div>`;
  }
  function traitCard(t) {
    const ms = membersOf(t.id);
    return `<div class="th">${t.icon ? `<img src="${t.icon}">` : ''}<h3>${esc(t.name)}</h3><small>${TYPE_LABEL[t.type] || t.type}</small></div><div class="pipsrow">${pips(t)}</div>
      <div class="body" style="padding-top:4px">${effectHtml(t)}<div class="mem">${ms.map(m => `<img src="${U[m].img}" style="border-color:${COST_VAR(U[m].cost)}">`).join('')}</div>${myNote(note('trait', t.id))}</div>`;
  }
  function augCard(a) {
    return `<div class="th">${a.file ? `<img src="${a.file}">` : ''}<h3>${esc(a.name)}</h3><small style="color:var(--rarity-${a.rarity})">${RARITY_LABEL[a.rarity] || ''}</small></div>
      <div class="body">${a.desc ? `<p>${esc(a.desc)}</p>` : '<p>（沒有說明）</p>'}</div>`;
  }
  const I = Object.fromEntries(ITEMS.map(i => [i.id, i]));
  function itemCard(it) {
    const from = (it.from || []).map(id => I[id]).filter(Boolean);
    return `<div class="th"><img src="${it.file}" class="ic"><h3>${esc(it.name)}</h3><small>${esc(ITEM_CATEGORY_LABELS[it.cat] || it.cat)}</small></div>
      <div class="body">${it.stats && it.stats.length ? `<div class="stats">${it.stats.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : ''}
      ${it.desc ? `<p class="idesc">${esc(it.desc)}</p>` : ''}
      ${from.length ? `<div class="mem">${from.map(c => `<img src="${c.file}" title="${esc(c.name)}">`).join('<b>+</b>')}</div>` : ''}</div>`;
  }
  function cardFor(el) {
    const d = el.dataset;
    if (d.item && I[d.item]) return itemCard(I[d.item]);
    if (d.unit && U[d.unit]) return unitCard(U[d.unit]);
    if (d.traitName && T_BY_NAME[d.traitName]) return traitCard(T_BY_NAME[d.traitName]);
    if (d.aug && A[d.aug]) return augCard(A[d.aug]);
    return '';
  }

  const hc = document.createElement('div'); hc.id = 'hc'; document.body.appendChild(hc);
  let timer = null, shownFor = null;
  function show(el) {
    if (shownFor === el) return;
    const html = cardFor(el); if (!html) return;
    shownFor = el; hc.innerHTML = html;
    const r = el.getBoundingClientRect(), w = 300, h = hc.offsetHeight || 360;
    // 盤面上的英雄：卡片放到整個棋盤外側（右邊優先），連續看相鄰幾隻時不會擋住下一隻
    const board = el.closest('#board'), br = board ? board.getBoundingClientRect() : r;
    let x = br.right + 10, y = r.top;
    if (x + w > innerWidth - 8) x = br.left - w - 10;
    if (x < 8) { x = Math.min(innerWidth - w - 8, Math.max(8, r.left)); y = r.bottom + 10; }
    y = Math.max(8, Math.min(y, innerHeight - h - 8));
    hc.style.left = x + 'px'; hc.style.top = y + 'px'; hc.classList.add('on');
  }
  function hide() { clearTimeout(timer); hc.classList.remove('on'); shownFor = null; }
  document.addEventListener('mouseover', e => {
    const el = e.target.closest('[data-unit],[data-trait-name],[data-aug],[data-item]');
    if (!el) { hide(); return; }
    clearTimeout(timer); timer = setTimeout(() => show(el), hc.classList.contains('on') ? 60 : 280);
  });
  // 拖曳、點擊、捲動時收起來，不擋操作
  ['dragstart', 'mousedown'].forEach(ev => document.addEventListener(ev, hide, true));
  addEventListener('scroll', hide, true);
})();
