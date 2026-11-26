"use strict";
/* ---------------- 英雄筆記：合作羈絆 ----------------
   合作每局從一份組合清單（js/collab-data.js）隨機選一組英雄獲得，本身就有的只有 COLLAB_INNATE（索娜）。
   英雄資料把合作寫死在某幾隻身上是錯的：載入時拿掉，合作的成員只剩 COLLAB_INNATE。
   合作羈絆頁的右邊改成「每一組一則筆記」，存在 NOTES.collab：{組合 key: {text, at}}，
   key＝成員內部名稱排序後用 + 串（存成員不存編號）。清單用最新版本，再加上有寫筆記但新清單沒有的舊組合。
   筆記本頁的同一套規則在 js/collab.js；組合 key 只由 collabKey() 產生。
   依組合費用加總排；上方搜尋框（英雄中英文名或筆記內容）＋「有筆記」篩選，只藏不符合的列、不重畫（打字中不會掉焦點）。 */
const COLLAB_ID = (TRAITS.find(t => t.name_en === 'Collab') || {}).id || null;   // 遊戲檔是 DA_Collab19，用英文名找不綁寫法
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
/* 合作寶珠：每累積幾次鼓舞開一顆，依階段機率開出合作英雄（資料：遊戲資料 traits.json 的 cashouts，build_notes_data.py 帶進來）。
   第一張表＝這階段及以前、最後一張＝這階段及以後；平均價值＝機率 × 開出英雄費用加總。 */
function collabOrbsHtml(t) {
  const st = t.cashouts || []; if (!st.length) return '';
  const pct = c => Math.round(c * 100) + '%';
  const label = (s, i) => `階段 ${s.stage}${i === 0 ? ' 及以前' : i === st.length - 1 ? ' 及以後' : ''}`;
  const pick = o => o.units.map(u => `<b style="color:${COST_VAR(u.cost)}">${u.cost} 費${u.count > 1 ? ` ×${u.count}` : ''}</b>`).join('＋');
  return `<div class="effect orbs"><h4>寶珠開出機率</h4><div class="ostages">${st.map((s, i) => {
    const ev = s.options.reduce((a, o) => a + o.chance * o.units.reduce((b, u) => b + u.cost * u.count, 0), 0);
    return `<div class="ostage"><div class="oh"><span>${label(s, i)}</span><small>平均 ${ev.toFixed(1)} 金</small></div>${s.options.map(o =>
      `<div class="orow" style="--p:${o.chance * 100}%"><span>${pick(o)}</span><span class="op">${pct(o.chance)}</span></div>`).join('')}</div>`;
  }).join('')}</div></div>`;
}
function collabLaneHtml() {
  const rows = collabCombos().map(c => {
    const ids = [...c.ids].sort((a, b) => U[a].cost - U[b].cost);
    // 2026-11-26 使用者改：一律展開、不在這裡寫組合筆記；下面列出選了這組的組法和它們在陣容頁寫的筆記（collab-comps.js 放進來）
    return `<div class="combo" data-combo="${c.key}" data-names="${esc(ids.map(id => U[id].name + ' ' + (U[id].name_en || '') + ' ' + ((typeof ALIASES === 'object' && ALIASES[id]) || []).join(' ')).join(' ').toLowerCase())}">
      <div class="cfaces">${ids.map(id => mate(id)).join('')}<span class="csum"><span class="cdot"></span>${comboCost(ids)} 費${c.old ? ' · 舊組合' : ''}</span></div></div>`;
  }).join('');
  return `<section class="lane card glass collab-lane"><div class="cbar"><input type="text" id="cq" placeholder="搜尋：英雄名或組法筆記" autocomplete="off">
    <button type="button" class="cnoted ${collabOnlyNoted ? 'on' : ''}" id="cnoted" title="只看有組法選了的組合">有組法</button></div>
    <div class="clist">${rows}</div><span class="none" id="cnone" hidden>沒有符合的組合</span></section>`;
}
function applyCollabFilter() {
  // 逗號分隔多個關鍵字（半形、全形都行），每一個都要對到（英雄名或筆記）才留：「sett, jinx」＝同時有這兩隻的組合
  const terms = ($('#cq') || { value: '' }).value.toLowerCase().split(/[,，、]/).map(s => s.trim()).filter(Boolean);
  let n = 0;
  main.querySelectorAll('.combo').forEach(r => {
    const low = (r.dataset.notes || '').toLowerCase();   // 選了這組的組法在陣容頁寫的筆記（collab-comps.js 填）
    const ok = (!collabOnlyNoted || r.classList.contains('tagged')) && terms.every(q => r.dataset.names.includes(q) || low.includes(q));
    r.hidden = !ok; if (ok) n++;
  });
  const none = $('#cnone'); if (none) none.hidden = n > 0;
}
main.addEventListener('input', e => { if (e.target.id === 'cq') applyCollabFilter(); });
main.addEventListener('click', e => {
  if (e.target.id !== 'cnoted') return;
  collabOnlyNoted = !collabOnlyNoted; e.target.classList.toggle('on', collabOnlyNoted); applyCollabFilter();
});

/* 寶珠開出機率：羈絆卡上一顆按鈕，點了跳小視窗（2026-11-26 使用者要求，不再直接攤在羈絆效果下面）。點外面、按 Esc、按 ✕ 關。 */
function openOrbs() {
  const t = T[COLLAB_ID]; if (!t) return;
  let pop = document.getElementById('orbPop');
  if (!pop) { pop = document.createElement('div'); pop.id = 'orbPop'; pop.className = 'orb-pop'; document.body.appendChild(pop); }
  pop.innerHTML = `<div class="orb-box glass card" role="dialog" aria-label="寶珠開出機率"><button type="button" class="orb-x" data-orb-close title="關閉">✕</button>${collabOrbsHtml(t)}</div>`;
  pop.hidden = false;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-orbs]')) { openOrbs(); return; }
  const pop = document.getElementById('orbPop');
  if (pop && !pop.hidden && (e.target.closest('[data-orb-close]') || !e.target.closest('.orb-box'))) pop.hidden = true;
});
document.addEventListener('keydown', e => { const pop = document.getElementById('orbPop'); if (e.key === 'Escape' && pop && !pop.hidden) { e.stopPropagation(); pop.hidden = true; } }, true);
