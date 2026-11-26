"use strict";
/* ---------------- 英雄筆記：查表、筆記內容、畫面（角色列、主角卡、羈絆卡、數值） ----------------
   資料在 js/notes/data.js（產生的）；筆記存哪裡、什麼時候存由 boot.js 決定，這裡只呼叫 saveNotes()。 */
const NOTES_SET = NOTES_DATA.set, UNITS = NOTES_DATA.units, TRAITS = NOTES_DATA.traits;
const U = Object.fromEntries(UNITS.map(u => [u.id, u]));
const T = Object.fromEntries(TRAITS.map(t => [t.id, t]));
const MEMBERS = {};   // 每個羈絆有哪些英雄（依費用排）
UNITS.forEach(u => u.traits.forEach(t => (MEMBERS[t] = MEMBERS[t] || []).push(u.id)));
/* 筆記：{set, unit: {apiName: {text, at}}, trait: {...}}；key 用遊戲內部名稱，換中文名不會掉 */
let NOTES = { set: NOTES_SET, unit: {}, trait: {}, collab: {} };   // collab：合作各組合的筆記（js/notes/collab.js）
function note(kind, id) { return (NOTES[kind][id] && NOTES[kind][id].text) || ''; }
function setNote(kind, id, text) {   // 只換 text／at，同一筆的其他欄位（合作組合的 tag：comps）留著
  const { text: _t, at: _a, ...rest } = NOTES[kind][id] || {};
  if (text.trim()) NOTES[kind][id] = { ...rest, text, at: Date.now() };
  else if (Object.keys(rest).length) NOTES[kind][id] = rest;
  else delete NOTES[kind][id];
  saveNotes();
}
const COST_VAR = c => `var(--cost${c})`;
const TYPE_LABEL = { Band: '樂團', Class: '職業', Unique: '單人', Origin: '特殊' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LOCK = '<svg viewBox="0 0 16 16"><path d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 1 0-4 0v2z"/></svg>';
const TIER = { bronze: 'var(--t-bronze)', silver: 'var(--t-silver)', gold: 'var(--t-gold)', prismatic: 'var(--t-prism)', prism: 'var(--t-prism)', chromatic: 'var(--t-prism)', unique: 'var(--t-unique)' };
const $ = s => document.querySelector(s);
const film = $('#film'), main = $('#main');
/* #combo=<合作組合 key>：陣容頁「合作」選單連過來，打開合作羈絆頁並展開那一組（js/notes/collab-comps.js） */
let HASH_COMBO = null;
function fromHash() {
  const h = decodeURIComponent(location.hash), c = /^#combo=(.+)$/.exec(h);
  if (c) { const t = TRAITS.find(x => x.name_en === 'Collab'); if (t) { HASH_COMBO = c[1]; return { kind: 'trait', id: t.id }; } }
  const m = /^#(unit|trait)=(.+)$/.exec(h); return m && (m[1] === 'unit' ? U[m[2]] : T[m[2]]) ? { kind: m[1], id: m[2] } : null;
}
let cur = fromHash() || { kind: 'unit', id: UNITS[0].id };

/* ---------- 小元件 ---------- */
const pips = t => `<span class="pips">${t.bps.map((b, i) => `<span class="pip" style="--tc:${TIER[t.styles[i]] || TIER.bronze}">${b}</span>`).join('')}</span>`;
const area = (kind, id, ph, extra = '') => `<div class="field"><span class="saved" data-saved="${kind}:${id}">已存 ✓</span><textarea data-kind="${kind}" data-id="${id}" placeholder="${esc(ph)}" ${extra}>${esc(note(kind, id))}</textarea></div>`;
function mate(uid, extra = '') {
  const u = U[uid];
  return `<div class="m ${uid === cur.id ? 'me' : ''} ${extra}" data-unit="${uid}"><div class="pic ${note('unit', uid) ? 'dot' : ''}" data-dot="${uid}"><img src="${u.img}" loading="lazy" style="border-color:${COST_VAR(u.cost)}">${u.unlock ? `<span class="lockb">${LOCK}</span>` : ''}</div><div class="nm">${esc(u.name)}</div></div>`;
}
const firstLine = s => s.split('\n').find(x => x.trim()) || '';
const peek = ids => ids.filter(id => id !== cur.id && note('unit', id)).map(id => `<div class="row" data-peek-edit="${id}"><b data-unit="${id}">${esc(U[id].name)}</b><span>${esc(firstLine(note('unit', id)))}</span></div>`).join('');
/* 各門檻效果：資料來自 tftips（build_notes_data.py 併進 data.js），沒有就退回沒數字的總說明 */
function effectHtml(t, compact) {
  const lv = t.levels || [], styleOf = n => TIER[t.styles[t.bps.indexOf(n)]] || TIER[t.type === 'Unique' ? 'unique' : 'bronze'];
  const rows = lv.map(l => `<div class="lv" style="--tc:${styleOf(l.n)}"><span class="pip">${l.n}${l.star ? '★' : ''}</span><span>${esc(l.text)}</span></div>`).join('');
  return `${t.desc ? `<p class="tdesc">${esc(t.desc)}</p>` : ''}${rows ? `<div class="lvs ${compact ? 'compact' : ''}">${rows}</div>` : ''}`;
}

/* 技能說明：一行一段（被動／主動分開），數字加粗好掃讀 */
const skillHtml = d => d.split('\n').filter(x => x.trim()).map(line =>
  `<p>${esc(line).replace(/^(被動|主動|Passive|Active)[：:]/, '<span class="tag">$1</span>').replace(/\d[\d.,]*%?(?:\/\d[\d.,]*%?)*/g, '<b>$&</b>')}</p>`).join('');

/* ---------- 基礎數值 ---------- */
// 使用者 2026-11-18：生命、雙防（護甲／魔抗合一格）、攻速、攻擊距離、魔力；爆擊每隻一樣、攻擊力先不放
const STATS = [['hp', '生命', v => Math.round(v)], ['def', '雙防', null],
  ['as', '攻速', v => v.toFixed(2)], ['range', '攻擊距離', v => v + ' 格'], ['mana', '魔力', null]];
// 93 隻全部同一個值的欄位是來源還沒填的預設值，當成沒有（顯示「?」）
const PLACEHOLDER = new Set(['hp', 'armor', 'mr', 'as', 'range'].filter(k => new Set(UNITS.map(u => u.stats[k])).size === 1));
const statOf = (u, k) => PLACEHOLDER.has(k) ? null : u.stats[k];
const RULES = '1 星數值。升星：攻擊力 ×1.5、生命 ×1.8（有例外）；4 費 3 星 +1000 生命、5 費 3 星 +5000。\n攻速上限 5.0。普攻回魔；只有坦克挨打也回魔。\n爆擊基礎 25%、爆擊傷害 140%。\n（tftips.app）';
function statsHtml(u) {
  const tiles = STATS.map(([k, label, fmt]) => {
    const na = `<div class="st na" title="還沒公開，PBE 數值出來後會自動補上"><div class="k">${label}</div><div class="v">?</div></div>`;
    if (k === 'mana') return { ok: !!u.stats.mana, html: `<div class="st"><div class="k">${label}</div><div class="v">${u.stats.mana ? `${u.stats.mana0 || 0}/${u.stats.mana}` : '無'}</div></div>` };
    if (k === 'def') { const a = statOf(u, 'armor'), m = statOf(u, 'mr');
      return a == null && m == null ? { ok: false, html: na } : { ok: true, html: `<div class="st" title="護甲／魔抗"><div class="k">${label}</div><div class="v">${a == null ? '?' : Math.round(a)}/${m == null ? '?' : Math.round(m)}</div></div>` }; }
    const v = statOf(u, k);
    if (v == null) return { ok: false, html: na };
    return { ok: true, html: `<div class="st"><div class="k">${label}</div><div class="v">${fmt(v)}</div></div>` };
  });
  return `<div class="stats">${tiles.map(t => t.html).join('')}</div>
    <div class="stmeta"><span class="info" title="${RULES}">1 星數值 ⓘ</span></div>`;
}

/* ---------- 角色列 ---------- */
/* 角色列有兩種：英雄（照費用）／羈絆（照種類）。換頁時跟著頁面種類走，手動切的維持到下次換種類（roster.js 的切換鈕） */
let filmMode = null, filmModeFor = null;
const TRAIT_GROUP_ORDER = ['Band', 'Origin', 'Class', 'Unique'];
function renderTraitFilm() {
  const mine = new Set(cur.kind === 'unit' ? U[cur.id].traits : []);
  const types = [...TRAIT_GROUP_ORDER, ...new Set(TRAITS.map(t => t.type))].filter((t, i, a) => a.indexOf(t) === i);
  // 合作永遠排第一個（使用者最常用，2026-11-26 指定），自己一組放最前面
  const first = TRAITS.filter(t => t.name_en === 'Collab'), rest = TRAITS.filter(t => t.name_en !== 'Collab');
  const groups = [...(first.length ? [['', first]] : []), ...types.map(ty => [ty, rest.filter(t => t.type === ty)])];
  film.innerHTML = groups.map(([ty, ts]) => { if (!ts.length) return '';
    return `<div class="grp">${ty ? `<span class="cl">${esc(TYPE_LABEL[ty] || ty)}</span>` : ''}${ts.map(t =>
      `<div class="f tr ${cur.kind === 'trait' && t.id === cur.id ? 'cur' : ''} ${mine.has(t.id) ? 'mate' : ''}" data-trait="${t.id}"><div class="av ${note('trait', t.id) ? 'dot' : ''}" data-dot="${t.id}"><img src="${t.icon}" draggable="false"></div><span class="fn">${esc(t.name)}</span></div>`).join('')}</div>`; }).join('');
}
function renderFilm() {
  if (filmModeFor !== cur.kind) { filmMode = cur.kind; filmModeFor = cur.kind; }
  document.querySelectorAll('#vtog button').forEach(b => b.classList.toggle('on', b.dataset.film === filmMode));
  film.classList.toggle('traits', filmMode === 'trait');
  const keep = film.scrollLeft;
  if (filmMode === 'trait') { renderTraitFilm(); applyRoster(); film.scrollLeft = keep; return filmScrollToCur(); }
  const mates = new Set(cur.kind === 'unit' ? U[cur.id].traits.flatMap(t => MEMBERS[t] || []) : (MEMBERS[cur.id] || []));
  film.innerHTML = [...new Set(UNITS.map(u => u.cost))].map(c => `<div class="grp" data-cost="${c}"><span class="cl" data-jump="${c}" style="color:${COST_VAR(c)}">${c} 費</span>${UNITS.filter(u => u.cost === c).map(u =>
    `<div class="f ${u.id === cur.id ? 'cur' : ''} ${mates.has(u.id) && u.id !== cur.id ? 'mate' : ''}" data-unit="${u.id}"><div class="av ${note('unit', u.id) ? 'dot' : ''}" data-dot="${u.id}" style="border-color:${COST_VAR(u.cost)}"><img src="${u.img}" draggable="false">${u.unlock ? `<span class="lockb">${LOCK}</span>` : ''}</div><span class="fn">${esc(u.name)}</span></div>`).join('')}</div>`).join('');
  applyRoster();   // 篩選（roster.js）
  film.scrollLeft = keep;
  filmScrollToCur();
}
function filmScrollToCur() {
  const c = film.querySelector('.cur') || film.querySelector('.mate');
  if (c && (c.offsetLeft < film.scrollLeft || c.offsetLeft + c.offsetWidth > film.scrollLeft + film.clientWidth)) film.scrollLeft = c.offsetLeft - film.clientWidth / 2;   // 直接跳，不用滑動動畫（使用者覺得太花）
}
/* 進度數字和「下一個沒寫的」按鈕 2026-11-26 拿掉（使用者想到才寫，用不到進度；綠點就看得出寫過沒）。N 鍵留著。 */
function progress() {}   // 呼叫的地方（render、boot.js）留著，之後要加回進度不用到處改

/* ---------- 主畫面 ---------- */
function render() {
  renderFilm(); progress(); hideCard();
  const mem = cur.kind === 'trait' ? (MEMBERS[cur.id] || []) : [];
  const bgUnit = cur.kind === 'unit' ? U[cur.id] : U[mem[mem.length - 1]];
  $('#bg').style.backgroundImage = bgUnit ? `url("${bgUnit.img}")` : 'none';
  if (cur.kind === 'unit') {
    const u = U[cur.id], count = {};
    u.traits.forEach(t => (MEMBERS[t] || []).forEach(m => count[m] = (count[m] || 0) + 1));
    main.innerHTML = `<section class="hero card glass" style="--hero-cost:${COST_VAR(u.cost)}">
        <div class="portrait"><img src="${u.splash}" onerror="this.onerror=null;this.src='${u.img}'"><span class="costchip" style="background:${COST_VAR(u.cost)}">${u.cost} 費</span>
          <div class="ptxt"><h1>${esc(u.name)}</h1><div class="sub">${esc(u.role)}</div></div></div>
        <div class="tchips">${u.traits.map(t => `<span class="tchip" data-trait="${t}">${T[t].icon ? `<img src="${T[t].icon}">` : ''}${esc(T[t].name)}</span>`).join('')}</div>
        ${area('unit', u.id, '出裝、站位、追三時機、搭檔…', 'data-main')}
        ${statsHtml(u)}
        <div class="sec skill"><div class="sh"><img src="${u.abilityIcon}" onerror="this.remove()"><div><small>技能</small><b>${esc(u.ability)}</b></div></div>
          ${skillHtml(u.abilityDesc)}</div>
        ${u.unlock ? `<div class="sec unlock"><small>${LOCK}解鎖條件</small><p>${esc(u.unlock)}</p></div>` : ''}</section>
      <div class="lanes">${u.traits.map((tid, i) => { const t = T[tid], ms = MEMBERS[tid] || [];
        return `<section class="lane card glass" style="animation-delay:${i * 50}ms"><div class="lh">${t.icon ? `<img class="ti" src="${t.icon}">` : ''}<span class="tn" data-trait="${tid}">${esc(t.name)}</span>${pips(t)}<span class="meta">${TYPE_LABEL[t.type] || t.type} · ${ms.length} 隻</span></div>
          ${area('trait', tid, '幾人口開、強在哪個階段、跟什麼搭…')}
          <details class="leff"><summary>效果</summary>${effectHtml(t, true)}</details>
          <div class="mates">${ms.map(m => mate(m, m !== u.id && count[m] > 1 ? 'twice' : '')).join('')}</div>
          <div class="peek" data-peek="${tid}">${peek(ms)}</div></section>`; }).join('')}</div>`;
  } else {
    const t = T[cur.id];
    main.innerHTML = `<section class="hero card glass"><div class="thead"><div class="ticon">${t.icon ? `<img src="${t.icon}">` : ''}</div>
        <div><h1>${esc(t.name)}</h1><div class="sub">${TYPE_LABEL[t.type] || t.type} · ${mem.length} 隻 ${pips(t)}</div></div></div>
        ${area('trait', t.id, '幾人口開、搭什麼、強在哪個階段…', 'data-main')}
        <div class="effect"><h4>羈絆效果</h4>${effectHtml(t)}</div>${t.id === COLLAB_ID && t.cashouts && t.cashouts.length ? '<button type="button" class="btn orb-btn" data-orbs>寶珠開出機率</button>' : ''}</section>
      <div class="lanes">${t.id === COLLAB_ID ? collabLaneHtml() : `<section class="lane card glass">${mem.map(uid => { const u = U[uid];
        return `<div class="member">${mate(uid)}<div><div class="who"><b data-unit="${uid}">${esc(u.name)}</b>${u.cost} 費 · ${esc(u.role)}${u.unlock ? ' · 需解鎖' : ''}
          ${u.traits.filter(x => x !== t.id).map(x => `<span class="pill" data-trait="${x}">${esc(T[x].name)}</span>`).join('')}</div>
          ${area('unit', uid, `寫 ${u.name} 的筆記…`)}</div></div>`; }).join('')}</section>`}</div>`;
  }
  main.querySelectorAll('textarea').forEach(grow);
}
function grow(ta) { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 2 + 'px'; }
function go(kind, id, opts = {}) {
  if (!(cur.kind === kind && cur.id === id)) {
    cur = { kind, id };
    history.pushState(cur, '', `#${kind}=${encodeURIComponent(id)}`);
    render(); scrollTo({ top: 0, behavior: 'smooth' });
  }
  if (opts.write) focusMain();
}
function focusMain() { const ta = main.querySelector('textarea[data-main]'); if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); } }
addEventListener('popstate', () => { const h = fromHash(); if (h) { cur = h; render(); } });

/* ---------- @ 補全用的名單（英雄＋羈絆） ---------- */
const ENTITIES = [...UNITS.map(u => ({ kind: 'unit', id: u.id, name: u.name, img: u.img })), ...TRAITS.map(t => ({ kind: 'trait', id: t.id, name: t.name, img: t.icon }))];
