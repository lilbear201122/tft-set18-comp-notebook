"use strict";
/* ---------------- 英雄筆記：合作羈絆 ----------------
   合作每局從一份組合清單（js/collab-data.js）隨機選一組英雄獲得，本身就有的只有 COLLAB_INNATE（索娜）。
   英雄資料把合作寫死在某幾隻身上是錯的：載入時拿掉，合作的成員只剩 COLLAB_INNATE。
   合作羈絆頁的右邊改成「每一組一則筆記」，存在 NOTES.collab：{組合 key: {text, at}}，
   key＝成員內部名稱排序後用 + 串（存成員不存編號）。清單用最新版本，再加上有寫筆記但新清單沒有的舊組合。
   筆記本頁的同一套規則在 js/collab.js；組合 key 只由 collabKey() 產生。
   依組合費用加總排；上方搜尋框（英雄名或筆記內容）＋「有筆記」篩選，只藏不符合的列、不重畫（打字中不會掉焦點）。 */
const COLLAB_ID = TRAITS.some(t => t.id === `DA_${NOTES_SET}_Collab`) ? `DA_${NOTES_SET}_Collab` : null;
const COLLAB_LATEST = (() => {
  const keys = Object.keys(typeof COLLAB_COMBOS_BY_VERSION === 'object' ? COLLAB_COMBOS_BY_VERSION : {});
  keys.sort((a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return (x[0] - y[0]) || ((x[1] || 0) - (y[1] || 0)); });
  return keys.length ? COLLAB_COMBOS_BY_VERSION[keys[keys.length - 1]].combos : [];
})();
if (COLLAB_ID) {
  const innate = new Set(typeof COLLAB_INNATE === 'undefined' ? [] : COLLAB_INNATE);
  UNITS.forEach(u => { if (!innate.has(u.id)) u.traits = u.traits.filter(t => t !== COLLAB_ID); });
  MEMBERS[COLLAB_ID] = UNITS.filter(u => innate.has(u.id)).map(u => u.id);
}
const collabKey = ids => [...ids].sort().join('+');
const comboCost = ids => ids.reduce((s, id) => s + (U[id] ? U[id].cost : 0), 0);
let collabOnlyNoted = false;

function collabCombos() {
  const seen = new Set(), list = [];
  COLLAB_LATEST.forEach(ids => { const k = collabKey(ids); if (!seen.has(k)) { seen.add(k); list.push({ key: k, ids, old: false }); } });
  Object.keys(NOTES.collab || {}).forEach(k => { if (!seen.has(k)) { seen.add(k); list.push({ key: k, ids: k.split('+'), old: true }); } });
  return list.filter(c => c.ids.every(id => U[id]))
    .sort((a, b) => comboCost(a.ids) - comboCost(b.ids));
}
function collabLaneHtml() {
  const rows = collabCombos().map(c => {
    const ids = [...c.ids].sort((a, b) => U[a].cost - U[b].cost);
    return `<div class="combo" data-combo="${c.key}" data-names="${esc(ids.map(id => U[id].name).join(' ').toLowerCase())}">
      <div class="cfaces">${ids.map(id => mate(id)).join('')}<span class="csum">${comboCost(ids)} 費${c.old ? ' · 舊組合' : ''}</span></div>
      ${area('collab', c.key, '這組怎麼湊、跟什麼搭…')}</div>`;
  }).join('');
  return `<section class="lane card glass collab-lane"><div class="cbar"><input type="text" id="cq" placeholder="搜尋：英雄名或筆記" autocomplete="off">
    <button type="button" class="cnoted ${collabOnlyNoted ? 'on' : ''}" id="cnoted">有筆記</button></div>
    <div class="clist">${rows}</div><span class="none" id="cnone" hidden>沒有符合的組合</span></section>`;
}
function applyCollabFilter() {
  const q = ($('#cq') || { value: '' }).value.trim().toLowerCase();
  let n = 0;
  main.querySelectorAll('.combo').forEach(r => {
    const text = note('collab', r.dataset.combo);
    const ok = (!collabOnlyNoted || text) && (!q || r.dataset.names.includes(q) || text.toLowerCase().includes(q));
    r.hidden = !ok; if (ok) n++;
  });
  const none = $('#cnone'); if (none) none.hidden = n > 0;
}
main.addEventListener('input', e => { if (e.target.id === 'cq') applyCollabFilter(); });
main.addEventListener('click', e => {
  if (e.target.id !== 'cnoted') return;
  collabOnlyNoted = !collabOnlyNoted; e.target.classList.toggle('on', collabOnlyNoted); applyCollabFilter();
});
/* 第一次畫的時候清單還沒排好版，量到的寬度太窄、高度會爆高：排好後再量；空的交給 CSS（虛線 40px） */
function fitCollabAreas() { main.querySelectorAll('.combo textarea').forEach(ta => { if (ta.value) grow(ta); else ta.style.height = ''; }); }
