"use strict";
/* ---------- 寫筆記：只更新有變的地方 ---------- */
main.addEventListener('input', e => {
  const ta = e.target.closest('textarea'); if (!ta) return;
  const { kind, id } = ta.dataset, had = !!note(kind, id);
  setNote(kind, id, ta.value); grow(ta);
  mentionCheck(ta);
  const s = ta.parentElement.querySelector('.saved'); if (s) { s.classList.add('on'); clearTimeout(s._t); s._t = setTimeout(() => s.classList.remove('on'), 1000); }
  if (had !== !!note(kind, id)) { progress(); if (kind === 'unit') document.querySelectorAll(`[data-dot="${id}"]`).forEach(d => d.classList.toggle('dot', !had)); }
});
main.addEventListener('focusout', e => {
  if (!e.target.matches('textarea')) return;
  setTimeout(() => {   // 等焦點落定，避免剛點進另一個框就被重畫掉
    if (main.contains(document.activeElement) && document.activeElement.matches('.peek textarea')) return;
    main.querySelectorAll('[data-peek]').forEach(p => p.innerHTML = peek(MEMBERS[p.dataset.peek] || []));
  }, 0);
});
/* 隊友筆記：點摘要原地改，不用跳頁 */
main.addEventListener('click', e => {
  const row = e.target.closest('[data-peek-edit]'); if (!row || e.target.closest('b')) return;
  const id = row.dataset.peekEdit;
  row.outerHTML = `<div class="edit"><b>${esc(U[id].name)}</b>${area('unit', id, '')}</div>`;
  const ta = main.querySelector(`.peek textarea[data-id="${id}"]`); grow(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
});

/* ---------- 拖曳角色列 ---------- */
let fd = null, justDragged = false;
film.addEventListener('pointerdown', e => { fd = { x: e.clientX, left: film.scrollLeft, v: 0, t: performance.now(), moved: false }; });
addEventListener('pointermove', e => { if (!fd) return; const dx = e.clientX - fd.x;
  if (!fd.moved && Math.abs(dx) > 5) { fd.moved = true; film.classList.add('dragging'); hideCard(); }
  if (fd.moved) { const now = performance.now(); fd.v = (film.scrollLeft - (fd.left - dx)) / Math.max(1, now - fd.t); fd.t = now; film.scrollLeft = fd.left - dx; } });
addEventListener('pointerup', () => { if (!fd) return; film.classList.remove('dragging');
  if (fd.moved) { justDragged = true; setTimeout(() => justDragged = false, 50); let v = -fd.v * 16;
    const glide = () => { if (Math.abs(v) < .5) return; film.scrollLeft += v; v *= .92; requestAnimationFrame(glide); }; glide(); }
  fd = null; });
film.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { e.preventDefault(); film.scrollLeft += e.deltaY; } }, { passive: false });

/* ---------- 點擊 ---------- */
document.addEventListener('click', e => {
  if (justDragged || e.target.closest('textarea, .pal, summary, #openPal')) return;
  const j = e.target.closest('[data-jump]');
  if (j) { const g = film.querySelector(`[data-cost="${j.dataset.jump}"]`); film.scrollTo({ left: g.offsetLeft - 20, behavior: 'smooth' }); return; }
  if (e.target.closest('[data-peek-edit]') && !e.target.closest('b')) return;
  const h = e.target.closest('[data-unit],[data-trait]'); if (!h) return;
  e.preventDefault(); h.dataset.unit ? go('unit', h.dataset.unit) : go('trait', h.dataset.trait);
});

/* ---------- 鍵盤：/ 搜尋、Enter 開始寫、Esc 跳出、N 下一個沒寫的、←→ 上下一個 ---------- */
const listOf = kind => kind === 'unit' ? UNITS.map(u => u.id) : TRAITS.map(t => t.id);
function step(d) { const l = listOf(cur.kind), i = l.indexOf(cur.id); go(cur.kind, l[(i + d + l.length) % l.length]); }
function nextTodo(write) { const l = listOf(cur.kind), i = l.indexOf(cur.id);
  for (let k = 1; k <= l.length; k++) { const id = l[(i + k) % l.length]; if (!note(cur.kind, id)) return go(cur.kind, id, { write }); } }
addEventListener('keydown', e => {
  const typing = e.target.matches && e.target.matches('textarea, input');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPal(); return; }
  if (pal.classList.contains('open')) return;
  if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === '/') { e.preventDefault(); openPal(); }
  else if (e.key === 'Enter') { e.preventDefault(); focusMain(); }
  else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  else if (e.key.toLowerCase() === 'n') nextTodo(false);
  else if (e.key === 'Escape') hideCard();
});

/* ---------- 載入、存檔 ----------
   有伺服器（從總入口開）：存 data/unit-notes.json（js/store.js，版本號防覆蓋、伺服器自動留歷史快照）。
   沒有伺服器（雙擊開）：存這個瀏覽器的 localStorage。兩種都會在 localStorage 留一份，當備份。
   檔案還不存在時，用這個瀏覽器裡的筆記建立它（prototype 時期存的 set19-notes-proto 也一起搬過來）；
   一定要先讀檔成功才會存（store.ok），不會拿空的內容蓋掉檔案。 */
const LOCAL_KEY = 'tft-unit-notes';
const notesStore = makeStore('unitnotes', () => NOTES, '英雄筆記');
function saveNotes() {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(NOTES)); } catch (e) {}
  notesStore.push();
}
(async () => {
  const st = await notesStore.load();
  let local = null;
  try { local = JSON.parse(localStorage.getItem(LOCAL_KEY) || localStorage.getItem('set19-notes-proto') || 'null'); } catch (e) {}
  if (st && st.data) NOTES = st.data;
  else if (local) { NOTES = local; if (st && st.missing) notesStore.push(); }
  NOTES.set = NOTES.set || NOTES_SET; NOTES.unit = NOTES.unit || {}; NOTES.trait = NOTES.trait || {}; NOTES.collab = NOTES.collab || {};
  if (migrateNoteKeys(NOTES)) saveNotes();   // 舊 key（DA_19_X）換成遊戲檔 apiName，見 js/note-keys.js
  history.replaceState(cur, '', `#${cur.kind}=${encodeURIComponent(cur.id)}`);
  render();
})();

/* 頂端列、角色列、左邊卡片固定不動，只有右邊捲（2026-11-26 使用者要求）：角色列和左卡的 sticky 位置照實際高度算（頂端列會換行，高度不固定） */
function stickOffsets() {
  const bar = document.querySelector('.tft-bar'), roster = document.querySelector('.roster');
  const b = bar ? bar.offsetHeight : 0, r = roster ? roster.offsetHeight : 0;
  document.documentElement.style.setProperty('--bar-h', b + 'px');
  document.documentElement.style.setProperty('--stick-h', (b + r) + 'px');
}
stickOffsets(); addEventListener('resize', stickOffsets);
