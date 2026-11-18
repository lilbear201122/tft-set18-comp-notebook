"use strict";
/* ---------------- 英雄筆記：查表、筆記內容、畫面（角色列、主角卡、羈絆卡、數值） ----------------
   資料在 js/notes/data.js（產生的）；筆記存哪裡、什麼時候存由 boot.js 決定，這裡只呼叫 saveNotes()。 */
const U = Object.fromEntries(UNITS.map(u => [u.id, u]));
const T = Object.fromEntries(TRAITS.map(t => [t.id, t]));
const MEMBERS = {};   // 每個羈絆有哪些英雄（依費用排）
UNITS.forEach(u => u.traits.forEach(t => (MEMBERS[t] = MEMBERS[t] || []).push(u.id)));
/* 筆記：{set, unit: {apiName: {text, at}}, trait: {...}}；key 用遊戲內部名稱，換中文名不會掉 */
let NOTES = { set: NOTES_SET, unit: {}, trait: {} };
function note(kind, id) { return (NOTES[kind][id] && NOTES[kind][id].text) || ''; }
function setNote(kind, id, text) {
  if (text.trim()) NOTES[kind][id] = { text, at: Date.now() };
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
function fromHash() { const m = /^#(unit|trait)=(.+)$/.exec(decodeURIComponent(location.hash)); return m && (m[1] === 'unit' ? U[m[2]] : T[m[2]]) ? { kind: m[1], id: m[2] } : null; }
let cur = fromHash() || { kind: 'unit', id: UNITS[0].id };

/* ---------- 小元件 ---------- */
const pips = t => `<span class="pips">${t.bps.map((b, i) => `<span class="pip" style="--tc:${TIER[t.styles[i]] || TIER.bronze}">${b}</span>`).join('')}</span>`;
const area = (kind, id, ph, extra = '') => `<div class="field"><span class="saved" data-saved="${kind}:${id}">已存 ✓</span><textarea data-kind="${kind}" data-id="${id}" placeholder="${esc(ph)}" ${extra}>${esc(note(kind, id))}</textarea><div class="refs">${refs(note(kind, id), kind, id)}</div></div>`;
function mate(uid, extra = '') {
  const u = U[uid];
  return `<div class="m ${uid === cur.id ? 'me' : ''} ${extra}" data-unit="${uid}"><div class="pic ${note('unit', uid) ? 'dot' : ''}" data-dot="${uid}"><img src="${u.img}" loading="lazy" style="border-color:${COST_VAR(u.cost)}">${u.unlock ? `<span class="lockb">${LOCK}</span>` : ''}</div><div class="nm">${esc(u.name)}</div></div>`;
}
const firstLine = s => s.split('\n').find(x => x.trim()) || '';
const peek = ids => ids.filter(id => id !== cur.id && note('unit', id)).map(id => `<div class="row" data-peek-edit="${id}"><b data-unit="${id}">${esc(U[id].name)}</b><span>${esc(firstLine(note('unit', id)))}</span></div>`).join('');
function backHtml() {
  const name = cur.kind === 'unit' ? U[cur.id].name : T[cur.id].name;
  const re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), rows = [];
  for (const kind of ['unit', 'trait']) for (const id in NOTES[kind]) {
    if (kind === cur.kind && id === cur.id) continue;
    const text = NOTES[kind][id].text, m = text.match(re); if (!m) continue;
    const i = m.index, s = Math.max(0, i - 30);
    rows.push(`<div class="row" data-${kind}="${id}"><b>${esc(kind === 'unit' ? U[id].name : T[id].name)}</b>：${s ? '…' : ''}${esc(text.slice(s, i))}<mark>${esc(m[0])}</mark>${esc(text.slice(i + m[0].length, i + m[0].length + 40))}…</div>`);
  }
  return rows.length ? `<section class="back card glass"><h4>其他筆記提到「${esc(name)}」（${rows.length}）</h4>${rows.join('')}</section>` : '';
}

/* ---------- 基礎數值 ---------- */
// 使用者 2026-11-18：生命、雙防（護甲／魔抗合一格）、攻速、攻擊距離、魔力；爆擊每隻一樣、攻擊力先不放
const STATS = [['hp', '生命', v => Math.round(v)], ['def', '雙防', null],
  ['as', '攻速', v => v.toFixed(2)], ['range', '攻擊距離', v => v + ' 格'], ['mana', '魔力', null]];
// 93 隻全部同一個值的欄位是來源還沒填的預設值，當成沒有（顯示「?」）
const PLACEHOLDER = new Set(['hp', 'armor', 'mr', 'as', 'range'].filter(k => new Set(UNITS.map(u => u.stats[k])).size === 1));
const statOf = (u, k) => PLACEHOLDER.has(k) ? null : u.stats[k];
const RULES = '1 星數值。升星：攻擊力 ×1.5、生命 ×1.8（有例外）；4 費 3 星 +1000 生命、5 費 3 星 +5000。\n攻速上限 5.0。普攻回魔；只有坦克挨打也回魔。\n爆擊基礎 25%、爆擊傷害 140%。\n▲▼＝比同費用中位數高／低 10% 以上。（tftips.app）';
const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
function statsHtml(u) {
  const peers = UNITS.filter(x => x.cost === u.cost);
  const tiles = STATS.map(([k, label, fmt]) => {
    const na = `<div class="st na" title="還沒公開，PBE 數值出來後會自動補上"><div class="k">${label}</div><div class="v">?</div></div>`;
    if (k === 'mana') return { ok: !!u.stats.mana, html: `<div class="st"><div class="k">${label}</div><div class="v">${u.stats.mana ? `${u.stats.mana0 || 0}/${u.stats.mana}` : '無'}</div></div>` };
    if (k === 'def') { const a = statOf(u, 'armor'), m = statOf(u, 'mr');
      return a == null && m == null ? { ok: false, html: na } : { ok: true, html: `<div class="st" title="護甲／魔抗"><div class="k">${label}</div><div class="v">${a == null ? '?' : Math.round(a)}/${m == null ? '?' : Math.round(m)}</div></div>` }; }
    const v = statOf(u, k);
    if (v == null) return { ok: false, html: na };
    const vals = peers.map(x => statOf(x, k)).filter(x => x != null), med = median(vals), d = med ? (v - med) / med : 0;
    const cmp = Math.abs(d) >= .1 && vals.length > 2 ? `<span class="cmp ${d > 0 ? 'hi' : 'lo'}">${d > 0 ? '▲' : '▼'}</span>` : '';
    return { ok: true, html: `<div class="st" ${cmp ? `title="同 ${u.cost} 費中位數 ${fmt(med)}"` : ''}><div class="k">${label}</div><div class="v">${fmt(v)}${cmp}</div></div>` };
  });
  return `<div class="stats">${tiles.map(t => t.html).join('')}</div>
    <div class="stmeta"><span class="info" title="${RULES}">1 星數值 ⓘ</span></div>`;
}

/* ---------- 角色列 ---------- */
function renderFilm() {
  const mates = new Set(cur.kind === 'unit' ? U[cur.id].traits.flatMap(t => MEMBERS[t] || []) : (MEMBERS[cur.id] || []));
  const keep = film.scrollLeft;
  film.innerHTML = [...new Set(UNITS.map(u => u.cost))].map(c => `<div class="grp" data-cost="${c}"><span class="cl" data-jump="${c}" style="color:${COST_VAR(c)}">${c} 費</span>${UNITS.filter(u => u.cost === c).map(u =>
    `<div class="f ${u.id === cur.id ? 'cur' : ''} ${mates.has(u.id) && u.id !== cur.id ? 'mate' : ''} ${note('unit', u.id) ? 'dot' : ''}" data-unit="${u.id}" data-dot="${u.id}" style="border-color:${COST_VAR(u.cost)}"><img src="${u.img}" draggable="false">${u.unlock ? `<span class="lockb">${LOCK}</span>` : ''}</div>`).join('')}</div>`).join('');
  film.scrollLeft = keep;
  const c = film.querySelector('.cur') || film.querySelector('.mate');
  if (c && (c.offsetLeft < film.scrollLeft || c.offsetLeft + c.offsetWidth > film.scrollLeft + film.clientWidth)) film.scrollTo({ left: c.offsetLeft - film.clientWidth / 2, behavior: 'smooth' });
}
function progress() {
  const nu = Object.keys(NOTES.unit).length, nt = Object.keys(NOTES.trait).length;
  $('#pu').textContent = `${nu}/${UNITS.length}`; $('#pt').textContent = `${nt}/${TRAITS.length}`;
  $('#next').hidden = nu >= UNITS.length && nt >= TRAITS.length;   // 全部寫完就收起來
}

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
        <div class="portrait"><img src="${u.splash}" onerror="this.onerror=null;this.src='${u.img}'"><span class="costchip" style="background:${COST_VAR(u.cost)}">${u.cost} 費</span></div>
        <h1>${esc(u.name)}</h1><div class="sub">${esc(u.role)}</div>
        <div class="tchips">${u.traits.map(t => `<span class="tchip" data-trait="${t}">${T[t].icon ? `<img src="${T[t].icon}">` : ''}${esc(T[t].name)}</span>`).join('')}</div>
        ${area('unit', u.id, '出裝、站位、追三時機、搭檔…', 'data-main')}
        ${statsHtml(u)}
        ${u.unlock ? `<div class="unlock"><b>解鎖</b>　${esc(u.unlock)}</div>` : ''}
        <details><summary>技能　<b>${esc(u.ability)}</b></summary>${esc(u.abilityDesc)}</details></section>
      <div class="lanes">${u.traits.map((tid, i) => { const t = T[tid], ms = MEMBERS[tid] || [];
        return `<section class="lane card glass" style="animation-delay:${i * 50}ms"><div class="lh">${t.icon ? `<img class="ti" src="${t.icon}">` : ''}<span class="tn" data-trait="${tid}">${esc(t.name)}</span>${pips(t)}<span class="meta">${TYPE_LABEL[t.type] || t.type} · ${ms.length} 隻</span></div>
          ${area('trait', tid, '幾人口開、強在哪個階段、跟什麼搭…')}
          <div class="mates">${ms.map(m => mate(m, m !== u.id && count[m] > 1 ? 'twice' : '')).join('')}</div>
          <div class="peek" data-peek="${tid}">${peek(ms)}</div></section>`; }).join('')}
        <div id="backs">${backHtml()}</div></div>`;
  } else {
    const t = T[cur.id];
    main.innerHTML = `<section class="hero card glass"><div class="thead"><div class="ticon">${t.icon ? `<img src="${t.icon}">` : ''}</div>
        <div><h1>${esc(t.name)}</h1><div class="sub">${TYPE_LABEL[t.type] || t.type} · ${mem.length} 隻 ${pips(t)}</div></div></div>
        ${area('trait', t.id, '幾人口開、搭什麼、強在哪個階段…', 'data-main')}
        <details open><summary>羈絆效果</summary>${esc(t.desc)}</details></section>
      <div class="lanes"><section class="lane card glass">${mem.map(uid => { const u = U[uid];
        return `<div class="member">${mate(uid)}<div><div class="who"><b data-unit="${uid}">${esc(u.name)}</b>${u.cost} 費 · ${esc(u.role)}${u.unlock ? ' · 需解鎖' : ''}
          ${u.traits.filter(x => x !== t.id).map(x => `<span class="pill" data-trait="${x}">${esc(T[x].name)}</span>`).join('')}</div>
          ${area('unit', uid, `寫 ${u.name} 的筆記…`)}</div></div>`; }).join('')}</section>
        <div id="backs">${backHtml()}</div></div>`;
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

/* ---------- 筆記裡提到的英雄／羈絆：找出來變成可點的標籤 ---------- */
const ENTITIES = [...UNITS.map(u => ({ kind: 'unit', id: u.id, name: u.name, img: u.img })), ...TRAITS.map(t => ({ kind: 'trait', id: t.id, name: t.name, img: t.icon }))];
const BY_NAME = new Map(ENTITIES.map(e => [e.name.toLowerCase(), e]));
const NAME_RE = new RegExp('(?<![A-Za-z])(' + ENTITIES.map(e => e.name).sort((a, b) => b.length - a.length)
  .map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z])', 'gi');
function refs(text, selfKind, selfId) {
  const seen = new Set(), out = [];
  for (const m of (text || '').matchAll(NAME_RE)) {
    const e = BY_NAME.get(m[1].toLowerCase()); if (!e || (e.kind === selfKind && e.id === selfId)) continue;
    const key = e.kind + e.id; if (seen.has(key)) continue; seen.add(key);
    out.push(`<span class="ref" data-${e.kind}="${e.id}">${e.img ? `<img src="${e.img}">` : ''}${esc(e.name)}</span>`);
  }
  return out.join('');
}
