"use strict";
/* ---------------- 英雄筆記：合作組合 ⇄ 陣容頁的組法 ----------------
   連結的來源是陣容頁「合作」按鈕選的組合（站位版本的 v.collab）：那是使用者自己選的，不是從文字或盤面推的。
   - 這頁：每組合作展開後，筆記框下面列出「選了這組的組法」（陣容頁目前的版本），點了開 index.html#comp=&var=。
   - 每張組法卡右邊顯示那個組法在陣容頁寫的「組法筆記」（唯讀），沒寫就提示到陣容頁寫（2026-11-26 使用者改：合作頁不再有自己的筆記框）。
   - notes.html#combo=<key>（render.js 的 fromHash 認得）打開合作羈絆頁並捲到那一組。
   陣容存檔只讀：GET /api/store/notebook（朋友雲端同一個 API），沒伺服器就讀瀏覽器裡的；切回這個分頁時重讀。
   不存任何東西。v.collab 存的是陣容頁的英雄 id，換算規則同 data/gamedata.py 的 champ_id。 */
let NB = null;
async function loadNotebookState() {
  let s = null;
  try { const r = await fetch('/api/store/notebook', { cache: 'no-store' }); if (r.ok) s = (await r.json()).data; } catch (e) {}
  if (!s) { try { s = JSON.parse(localStorage.getItem('tftCompNotebookV3') || 'null'); } catch (e) {} }
  NB = s && Array.isArray(s.versions) ? s : null;
}
const NB_ID_EXCEPTION = { DA_Akali_TrueDamage19: 'akali_true_damage' };
const nbId = api => NB_ID_EXCEPTION[api] || String((U[api] || {}).name_en || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
function compsUsing(key) {
  if (!NB) return [];
  const ver = NB.versions.find(v => v.id === NB.activeVersionId) || NB.versions[NB.versions.length - 1];
  const want = key.split('+').map(nbId).sort().join('+'), out = [];
  (ver.compositions || []).forEach(c => (c.variations || []).forEach(v => {
    if (Array.isArray(v.collab) && [...v.collab].sort().join('+') === want) out.push({ c, v });
  }));
  return out;
}
/* 一個組法一張小卡：名稱＋盤面英雄頭像（照費用排、不含站位），這組合作的成員（和本身就有合作的索娜）加框＋右下角合作羈絆圖示。
   使用者 2026-11-26 從四個版本選的 C；標記從五種選了「遊戲的合作圖示當小角標」（不要「合」字）。 */
const MAX_FACES = 10;
let NB_TO_API = null;
const apiOf = id => { if (!NB_TO_API) NB_TO_API = Object.fromEntries(UNITS.map(u => [nbId(u.id), u.id])); return NB_TO_API[id]; };
function compsHtml(key) {
  const list = compsUsing(key);
  if (!list.length) return NB ? `<div class="ccomps"><a class="ccomp-empty" href="index.html" title="到陣容頁">還沒有組法選這組合作<em>到陣容頁新增 ›</em></a></div>` : '';   // 鼓勵去陣容頁建（2026-11-26 使用者要求）
  const members = new Set([...key.split('+'), ...(typeof COLLAB_INNATE === 'undefined' ? [] : COLLAB_INNATE)]);
  return `<div class="ccomps"><small>選了這組的組法</small>${list.map(({ c, v }) => {
    // 棋盤理論上有 28 格：最多秀 10 隻（使用者 2026-11-26），先留合作成員、再挑費用高的，剩下的收成「+N」；顯示時照費用排
    const all = Object.values(v.cells || {}).map(x => U[apiOf(x.champ)]).filter(Boolean);
    const picked = [...all].sort((a, b) => (members.has(b.id) - members.has(a.id)) || (b.cost - a.cost)).slice(0, MAX_FACES);
    const units = picked.sort((a, b) => a.cost - b.cost), more = all.length - picked.length;
    const text = (v.notes || '').trim();   // 陣容頁右邊那格「組法筆記」（隨組法）；這裡唯讀，鼓勵回陣容頁寫
    return `<a class="ccomp" href="index.html#comp=${encodeURIComponent(c.id)}&var=${encodeURIComponent(v.id)}" title="到陣容頁打開">
      <span class="cc-main"><span class="cc-head"><b>${esc(c.name || '未命名陣容')}</b><span>／${esc(v.name || '組法')}</span></span>
      <span class="cc-faces">${units.map(u => `<span class="cc-u ${members.has(u.id) ? 'on' : ''}" title="${esc(u.name)}${members.has(u.id) ? '（合作）' : ''}"><img src="${u.img}" alt="${esc(u.name)}" style="--cc:${COST_VAR(u.cost)}"></span>`).join('')}${more > 0 ? `<span class="cc-more" title="還有 ${more} 隻，到陣容頁看">+${more}</span>` : ''}</span></span>
      <span class="cc-note ${text ? '' : 'empty'}">${text ? esc(text) : '這個組法還沒寫筆記<em>到陣容頁寫 ›</em>'}</span></a>`;
  }).join('')}</div>`;
}
function mountCollabComps() {
  main.querySelectorAll('.combo').forEach(d => {
    const old = d.querySelector('.ccomps'); if (old) old.remove();
    d.insertAdjacentHTML('beforeend', compsHtml(d.dataset.combo));
    const list = compsUsing(d.dataset.combo);
    d.classList.toggle('tagged', list.length > 0);   // 「有組法」篩選、右邊綠點
    d.dataset.notes = list.map(({ v }) => v.notes || '').join(' ');
    d.dataset.mounted = '1';
  });
  if (typeof applyCollabFilter === 'function') applyCollabFilter();
  if (HASH_COMBO) {   // 從陣容頁連過來：展開那一組
    const d = main.querySelector(`.combo[data-combo="${CSS.escape(HASH_COMBO)}"]`);
    HASH_COMBO = null;
    if (d) { d.open = true; d.scrollIntoView({ block: 'center' }); d.classList.add('flash'); setTimeout(() => d.classList.remove('flash'), 1500); }
  }
}
/* 合作羈絆頁每次重畫（換頁、切回來）都要重放 */
new MutationObserver(() => { if (main.querySelector('.combo:not([data-mounted])')) mountCollabComps(); }).observe(main, { childList: true, subtree: true });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  await loadNotebookState(); if (main.querySelector('.combo')) mountCollabComps();
});
loadNotebookState().then(() => { if (main.querySelector('.combo')) mountCollabComps(); });
