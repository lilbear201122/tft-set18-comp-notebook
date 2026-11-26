"use strict";
/* ---------- 回到英雄筆記時，回到離開前的樣子 ----------
   例：在合作羈絆頁篩好、展開一組寫完 → 去陣容頁 → 再回英雄筆記，停在同一頁，篩選、展開的組、捲動位置、角色列（英雄／羈絆）都還在。
   離開（pagehide）時記在 sessionStorage（只在這個分頁，關掉就沒了）。什麼時候還原：
     - 上一頁／下一頁回來，而且是同一頁（網址 # 相同）；
     - 從頂端列「英雄筆記」點進來（網址沒有 #，2026-11-26 使用者要求）：連「看到哪一頁」一起還原。
   網址有指定要看誰（#unit=、#trait=、#combo=，例如從陣容頁的合作連結過來）就照網址，不還原。
   瀏覽器自己從快取整頁還原（bfcache）時本來就不會掉，不用處理。
   載入順序：boot.js 之前（包住 render，第一次畫完套回去）。 */
const VIEW_KEY = 'tft-notes-view';
addEventListener('pagehide', () => {
  const cq = $('#cq');
  const v = { hash: location.hash, y: scrollY, rq: rq.value, rCost, film: filmMode,
    cq: cq ? cq.value : '', noted: typeof collabOnlyNoted !== 'undefined' && collabOnlyNoted,
    open: [...main.querySelectorAll('.combo[open]')].map(d => d.dataset.combo) };
  try { sessionStorage.setItem(VIEW_KEY, JSON.stringify(v)); } catch (e) {}
});
let viewPending = null;
try {
  const nav = performance.getEntriesByType('navigation')[0];
  const saved = JSON.parse(sessionStorage.getItem(VIEW_KEY) || 'null');
  if (saved && nav && nav.type === 'back_forward') viewPending = saved;
  else if (saved && !location.hash && nav && nav.type !== 'reload') {   // 從頂端列點進來：回到上次看的那一頁
    history.replaceState(null, '', location.pathname + location.search + saved.hash);
    const h = fromHash(); if (h) { cur = h; viewPending = saved; }
  }
} catch (e) {}
{
  const baseRender = render;
  render = function () {
    baseRender();
    const v = viewPending; if (!v) return;
    viewPending = null;
    if (v.hash !== location.hash) return;   // 回到的不是同一頁就不套
    if (v.film && v.film !== filmMode) { filmMode = v.film; filmModeFor = cur.kind; renderFilm(); }
    rq.value = v.rq || ''; rCost = v.rCost || 0; applyRoster();
    const cq = $('#cq');
    if (cq) {
      collabOnlyNoted = !!v.noted; const b = $('#cnoted'); if (b) b.classList.toggle('on', collabOnlyNoted);
      cq.value = v.cq || ''; applyCollabFilter();
      (v.open || []).forEach(k => { const d = main.querySelector(`.combo[data-combo="${CSS.escape(k)}"]`); if (d) d.open = true; });
    }
    // 等展開的筆記框長好高度、焦點跳完再捲回去
    setTimeout(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); scrollTo(0, v.y || 0); }, 80);
  };
}
