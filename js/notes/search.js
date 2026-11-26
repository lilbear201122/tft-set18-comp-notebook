"use strict";
/* ---------- 搜尋：名稱（中英文）、「4費」、羈絆連成員 ---------- */
const pal = $('#pal'), palq = $('#palq'), pall = $('#pall'), palTodo = $('#palTodo');
let hits = [], act = 0;
function openPal() { hideCard(); pal.classList.add('open'); palq.value = ''; filterPal(); palq.focus(); }
const uHit = (u, sub) => ({ kind: 'unit', id: u.id, name: u.name, img: u.img, sub: `${u.cost} 費`, child: sub });
function filterPal() {
  const norm = x => x.toLowerCase().replace(/[^a-z0-9一-鿿]/g, '');   // 比對時忽略符號、空白、大小寫（K|DA、Dr. Mundo）
  const raw = palq.value.trim().toLowerCase(), s = norm(raw), todo = h => !palTodo.checked || !note(h.kind, h.id);
  const cost = /^([1-7])\s*費?$/.exec(raw);
  let out = [];
  if (cost) out = UNITS.filter(u => u.cost === +cost[1]).map(u => uHit(u));
  else {
    // 中文名、英文名都比對（「Ahri」「K/DA」也找得到）
    const hit = x => !s || norm(x.name).includes(s) || norm(x.name_en || '').includes(s) || aliasHit(x.id, raw);   // 俗稱（js/aliases.js）
    const us = UNITS.filter(hit), ts = TRAITS.filter(hit);
    const starts = x => (norm(x.name).startsWith(s) || norm(x.name_en || '').startsWith(s)) ? 0 : 1;
    us.sort((a, b) => starts(a) - starts(b)); ts.sort((a, b) => starts(a) - starts(b));
    out = us.map(u => uHit(u));
    ts.forEach(t => { out.push({ kind: 'trait', id: t.id, name: t.name, img: t.icon, sub: TYPE_LABEL[t.type] || t.type });
      if (s) (MEMBERS[t.id] || []).forEach(m => out.push(uHit(U[m], true))); });
  }
  hits = out.filter(todo).slice(0, 60); act = 0; drawPal();
}
function drawPal() { pall.innerHTML = hits.map((h, i) => `<li class="${i === act ? 'act' : ''} ${h.child ? 'sub' : ''}" data-i="${i}">${h.img ? `<img src="${h.img}">` : ''}${esc(h.name)}${note(h.kind, h.id) ? ' <span class="ok">●</span>' : ''}<small>${h.sub}</small></li>`).join('');
  const a = pall.querySelector('.act'); if (a) a.scrollIntoView({ block: 'nearest' }); }
function pick(h, write) { pal.classList.remove('open'); go(h.kind, h.id, { write }); }
palq.addEventListener('input', filterPal); palTodo.addEventListener('change', () => { filterPal(); palq.focus(); });
palq.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { act = Math.min(hits.length - 1, act + 1); drawPal(); e.preventDefault(); }
  if (e.key === 'ArrowUp') { act = Math.max(0, act - 1); drawPal(); e.preventDefault(); }
  if (e.key === 'Enter' && hits[act]) { e.preventDefault(); pick(hits[act], e.shiftKey); }
  if (e.key === 'Escape') pal.classList.remove('open'); });
pall.addEventListener('click', e => { const li = e.target.closest('li'); if (li) pick(hits[+li.dataset.i]); });
pal.addEventListener('click', e => { if (e.target === pal) pal.classList.remove('open'); });
$('#openPal').onclick = openPal;
