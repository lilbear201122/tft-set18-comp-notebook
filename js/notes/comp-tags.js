"use strict";
/* ---------------- 英雄筆記：合作組合的 tag（連到陣容頁的某個組法） ----------------
   使用者手動加的，不從筆記文字反推（2026-11-18 規則）。每組合作展開後，筆記框下面一排 tag ＋「＋ 連結組法」。
   存在 NOTES.collab[組合 key].comps = [{comp, var}]：存 id 不存名字（改名不會掉，名字每次從陣容存檔現讀）。
   筆記本「新增版本」會原樣複製陣容和組法的 id，所以 tag 在新版本也對得到；對不到（刪了）的變灰，可以按 ✕ 移除，不自動刪。
   陣容存檔只讀：GET /api/store/notebook（朋友雲端同一個 API），沒伺服器就讀瀏覽器裡的；切回這個分頁時重讀。
   點 tag 開 index.html#comp=<陣容>&var=<組法>（js/boot.js 處理）。
   挑組法時，站位版本的合作（v.collab）正好是這組的排最前面，標「選了這組」，只是建議，要點才會加。 */
let NB = null;   // 陣容頁的存檔（唯讀）
async function loadNotebookState() {
  let s = null;
  try { const r = await fetch('/api/store/notebook', { cache: 'no-store' }); if (r.ok) s = (await r.json()).data; } catch (e) {}
  if (!s) { try { s = JSON.parse(localStorage.getItem('tftCompNotebookV3') || 'null'); } catch (e) {} }
  NB = s && Array.isArray(s.versions) ? s : null;
}
const nbActiveVersion = () => NB && (NB.versions.find(v => v.id === NB.activeVersionId) || NB.versions[NB.versions.length - 1]);
/* 找 tag 指的組法：先找陣容頁目前的版本，找不到再從最新的版本往回找 */
function findTag(t) {
  if (!NB) return null;
  const act = nbActiveVersion();
  for (const ver of [act, ...NB.versions.slice().reverse()]) {
    const c = ver && ver.compositions.find(x => x.id === t.comp); if (!c) continue;
    const v = (c.variations || []).find(x => x.id === t.var); if (v) return { ver, c, v };
  }
  return null;
}
/* 陣容頁的英雄 id（英文名轉小寫底線），規則同 data/gamedata.py 的 champ_id */
const NB_ID_EXCEPTION = { DA_Akali_TrueDamage19: 'akali_true_damage' };
const nbId = api => NB_ID_EXCEPTION[api] || String((U[api] || {}).name_en || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
const tagsOf = key => ((NOTES.collab[key] || {}).comps) || [];
function setTags(key, list) {
  const e = NOTES.collab[key] || {};
  if (list.length) NOTES.collab[key] = { ...e, comps: list, at: Date.now() };
  else { delete e.comps; if ((e.text || '').trim()) NOTES.collab[key] = e; else delete NOTES.collab[key]; }
  saveNotes();
}
function compTagsHtml(key) {
  const chips = tagsOf(key).map((t, i) => {
    const f = findTag(t);
    const label = f ? `${f.c.name || '未命名陣容'}／${f.v.name || '組法'}` : (NB ? '已刪除的組法' : '讀不到陣容存檔');
    const href = `index.html#comp=${encodeURIComponent(t.comp)}&var=${encodeURIComponent(t.var)}`;
    return `<span class="ctag ${f ? '' : 'gone'}">${f ? `<a href="${href}" title="到陣容頁打開">${esc(label)}</a>` : `<span>${esc(label)}</span>`}<button type="button" class="ctag-x" data-tag-del="${i}" title="移除這個連結">✕</button></span>`;
  }).join('');
  return `<div class="ctags" data-tags="${key}">${chips}${NB ? `<button type="button" class="ctag-add" data-tag-add>＋ 連結組法</button>` : ''}</div>`;
}
function pickerHtml(key) {
  const ver = nbActiveVersion(); if (!ver) return '';
  const want = key.split('+').map(nbId).sort().join('+');
  const have = new Set(tagsOf(key).map(t => t.comp + '|' + t.var));
  const rows = [];
  ver.compositions.forEach(c => (c.variations || []).forEach(v => {
    const hit = Array.isArray(v.collab) && [...v.collab].sort().join('+') === want;
    rows.push({ c, v, hit, on: have.has(c.id + '|' + v.id) });
  }));
  rows.sort((a, b) => (b.hit - a.hit));
  return `<div class="tagpick"><input type="text" placeholder="打陣容或組法名…" data-tag-q autocomplete="off"><div class="tp-list">${rows.map(r =>
    `<button type="button" class="tp-row ${r.on ? 'on' : ''}" data-tag-pick="${esc(r.c.id)}|${esc(r.v.id)}" data-q="${esc(((r.c.name || '') + ' ' + (r.v.name || '')).toLowerCase())}" ${r.on ? 'disabled' : ''}>
      <b>${esc(r.c.name || '未命名陣容')}</b><span>${esc(r.v.name || '組法')}</span>${r.hit ? '<em>選了這組</em>' : ''}${r.on ? '<em>已連結</em>' : ''}</button>`).join('') || '<span class="none">這個版本還沒有陣容</span>'}</div>
    <small>陣容頁目前的版本：${esc(ver.name || '')}</small></div>`;
}
/* 合作羈絆頁畫好之後，把 tag 列放進每一組（collab.js 的 HTML 不用改） */
function mountCompTags() {
  main.querySelectorAll('.combo').forEach(d => {
    const key = d.dataset.combo, old = d.querySelector('.ctags'); if (old) old.remove();
    d.querySelector('.field').insertAdjacentHTML('afterend', compTagsHtml(key));
    d.classList.toggle('tagged', tagsOf(key).length > 0);
  });
}
function refreshTags(key) {
  const d = main.querySelector(`.combo[data-combo="${CSS.escape(key)}"]`); if (!d) return;
  d.querySelector('.ctags').outerHTML = compTagsHtml(key);
  d.classList.toggle('tagged', tagsOf(key).length > 0);
}
main.addEventListener('click', e => {
  const box = e.target.closest('.ctags, .tagpick'); if (!box) return;
  const d = e.target.closest('.combo'), key = d && d.dataset.combo; if (!key) return;
  if (e.target.closest('[data-tag-add]')) {
    const open = d.querySelector('.tagpick'); if (open) { open.remove(); return; }
    d.querySelector('.ctags').insertAdjacentHTML('afterend', pickerHtml(key));
    d.querySelector('[data-tag-q]').focus(); return;
  }
  const del = e.target.closest('[data-tag-del]');
  if (del) { const l = tagsOf(key).slice(); l.splice(+del.dataset.tagDel, 1); setTags(key, l); refreshTags(key); return; }
  const pick = e.target.closest('[data-tag-pick]');
  if (pick && !pick.disabled) {
    const [comp, v] = pick.dataset.tagPick.split('|');
    setTags(key, [...tagsOf(key), { comp, var: v }]);
    d.querySelector('.tagpick').remove(); refreshTags(key);
  }
});
main.addEventListener('input', e => {
  if (!e.target.matches('[data-tag-q]')) return;
  const q = e.target.value.trim().toLowerCase();
  e.target.closest('.tagpick').querySelectorAll('.tp-row').forEach(r => { r.hidden = !!q && !r.dataset.q.includes(q); });
});
main.addEventListener('keydown', e => {
  if (!e.target.matches('[data-tag-q]')) return;
  if (e.key === 'Escape') { e.stopPropagation(); e.target.closest('.tagpick').remove(); }
  if (e.key === 'Enter') { const r = [...e.target.closest('.tagpick').querySelectorAll('.tp-row:not([hidden]):not([disabled])')][0]; if (r) r.click(); }
});
/* 合作羈絆頁每次重畫（換頁、切回來）都要重放 tag 列 */
new MutationObserver(() => { if (main.querySelector('.combo:not(:has(.ctags))')) mountCompTags(); }).observe(main, { childList: true, subtree: true });
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return;
  await loadNotebookState(); if (main.querySelector('.combo')) mountCompTags();
});
loadNotebookState().then(() => { if (main.querySelector('.combo')) mountCompTags(); });
