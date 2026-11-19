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
    const ids = [...c.ids].sort((a, b) => U[a].cost - U[b].cost), has = !!note('collab', c.key);
    // 收合：點開才出現筆記欄（summary 裡的頭像點了是展開，不是跳去英雄頁；boot.js 的點擊會略過 summary）
    return `<details class="combo ${has ? 'noted' : ''}" data-combo="${c.key}" data-names="${esc(ids.map(id => U[id].name).join(' ').toLowerCase())}">
      <summary class="cfaces">${ids.map(id => mate(id)).join('')}<span class="csum"><span class="cdot"></span>${comboCost(ids)} 費${c.old ? ' · 舊組合' : ''}</span></summary>
      ${area('collab', c.key, '這組怎麼湊、跟什麼搭…')}</details>`;
  }).join('');
  return `<section class="lane card glass collab-lane"><div class="cbar"><input type="text" id="cq" placeholder="搜尋：英雄名或筆記" autocomplete="off">
    <button type="button" class="cnoted ${collabOnlyNoted ? 'on' : ''}" id="cnoted">有筆記</button></div>
    <div class="clist">${rows}</div><span class="none" id="cnone" hidden>沒有符合的組合</span></section>`;
}
function applyCollabFilter() {
  // 逗號分隔多個關鍵字（半形、全形都行），每一個都要對到（英雄名或筆記）才留：「sett, jinx」＝同時有這兩隻的組合
  const terms = ($('#cq') || { value: '' }).value.toLowerCase().split(/[,，、]/).map(s => s.trim()).filter(Boolean);
  let n = 0;
  main.querySelectorAll('.combo').forEach(r => {
    const text = note('collab', r.dataset.combo), low = text.toLowerCase();
    const ok = (!collabOnlyNoted || text) && terms.every(q => r.dataset.names.includes(q) || low.includes(q));
    r.hidden = !ok; if (ok) n++;
  });
  const none = $('#cnone'); if (none) none.hidden = n > 0;
}
main.addEventListener('input', e => {
  if (e.target.id === 'cq') return applyCollabFilter();
  const ta = e.target.closest('textarea[data-kind="collab"]'); if (!ta) return;
  ta.closest('.combo').classList.toggle('noted', !!ta.value.trim());   // 有筆記的標記（這個比 boot.js 存檔早跑，看框裡的字）
});
main.addEventListener('click', e => {
  if (e.target.id !== 'cnoted') return;
  collabOnlyNoted = !collabOnlyNoted; e.target.classList.toggle('on', collabOnlyNoted); applyCollabFilter();
});
main.addEventListener('toggle', e => {
  const d = e.target; if (!d.matches || !d.matches('.combo') || !d.open) return;
  const ta = d.querySelector('textarea'); grow(ta); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
}, true);
