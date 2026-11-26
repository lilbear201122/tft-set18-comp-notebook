"use strict";
/* ---------- 按「上一頁」回來時，回到離開前的樣子 ----------
   例：在合作羈絆頁篩好、展開一組寫完 → 點組法卡跳去陣容頁 → 上一頁回來，篩選、展開的組、捲動位置都還在。
   離開（pagehide）時記在 sessionStorage（只在這個分頁，關掉就沒了）；只有「上一頁／下一頁」回來、而且是同一頁（網址 # 相同）才還原，
   一般點連結或重新整理進來還是乾淨的。瀏覽器自己從快取整頁還原（bfcache）時本來就不會掉，不用處理。
   載入順序：boot.js 之前（包住 render，第一次畫完套回去）。 */
const VIEW_KEY = 'tft-notes-view';
addEventListener('pagehide', () => {
  const cq = $('#cq');
  const v = { hash: location.hash, y: scrollY, rq: rq.value, rCost,
    cq: cq ? cq.value : '', noted: typeof collabOnlyNoted !== 'undefined' && collabOnlyNoted,
    open: [...main.querySelectorAll('.combo[open]')].map(d => d.dataset.combo) };
  try { sessionStorage.setItem(VIEW_KEY, JSON.stringify(v)); } catch (e) {}
});
let viewPending = null;
try {
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav && nav.type === 'back_forward') viewPending = JSON.parse(sessionStorage.getItem(VIEW_KEY) || 'null');
} catch (e) {}
{
  const baseRender = render;
  render = function () {
    baseRender();
    const v = viewPending; if (!v) return;
    viewPending = null;
    if (v.hash !== location.hash) return;   // 回到的不是同一頁就不套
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
