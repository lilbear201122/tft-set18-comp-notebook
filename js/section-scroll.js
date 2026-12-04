// 滾輪分段：滾一下走一段（頁首 → 陣容區 → 海克斯區），小螢幕不啟用。
// 不用 CSS scroll-snap：頁首和陣容區只差約 50px，滾輪一格就越過陣容區，直接掉到海克斯。
// 海克斯區比畫面高時，區內照常捲；捲回區頂才會再往上一段。
(function(){
  const WIDE = matchMedia('(min-width:1000px) and (min-height:700px)');
  const STEP_MS = 380;      // 一段動畫的時間，這段期間的滾輪不算新的一下
  const STREAM_GAP = 50;    // 觸控板慣性的事件間隔很短，連續事件算同一下
  const AIM_MS = 1200;      // 動畫最久算這麼長，超過就改看實際位置
  const EPS = 2;
  const MIN_STEP = 30;      // 比這個近的停點不停（停了也像沒動）
  let lockUntil = 0, lastWheel = 0, inStream = false, aimY = 0, aimUntil = 0;

  function stops(){
    const max = document.documentElement.scrollHeight - innerHeight;
    const top = el => el.getBoundingClientRect().top + scrollY;
    // 三段（2026-11-27 使用者講清楚）：頁首 → 「陣容名稱到英雄／裝備那塊底部」（陣容名稱貼著畫面上緣）→ 海克斯區
    const work = top(document.querySelector('.topbar')) - 6;
    const augments = top(document.querySelector('.tabbed')) - 12;   // 停在海克斯區上緣再往上一點，看得到框線
    // 頂端列收起時（js/bar-toggle.js）只分兩段（2026-11-29 使用者）：最上面＝工作區（頁首跟陣容區只差一條細把手，第二排高度也照這樣算，row2.js fitRow2）
    // → 海克斯區（區頂上面留 12px，「海克斯」標題才不會貼著畫面上緣；區塊剛好一個畫面高，底下也不留黑邊，style.css 的 .tabbed）
    const list = document.documentElement.classList.contains('bar-folded') ? [0, augments] : [0, work, augments];
    return list.map(y => Math.round(Math.max(0, Math.min(max, y))));
  }

  // 滑鼠底下有能往這個方向捲的小框（道具清單、筆記框、選單）就讓它自己捲
  function innerCanScroll(node, dir){
    for(let el = node; el && el !== document.body && el !== document.documentElement && el.nodeType === 1; el = el.parentElement){
      if(!/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      const room = dir > 0 ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop;
      if(room > 1) return true;
    }
    return false;
  }

  function go(y, behavior, now){
    scrollTo({top: y, behavior});
    aimY = y; aimUntil = now + AIM_MS;
    lockUntil = now + STEP_MS;
    inStream = true;
  }

  addEventListener('wheel', e => {
    if(!WIDE.matches || e.ctrlKey || !e.deltaY) return;
    if(e.target.closest && e.target.closest('.modal-backdrop')) return;
    const dir = Math.sign(e.deltaY);
    if(innerCanScroll(e.target, dir)) return;
    // 滑鼠在下拉選單上（陣容、版本、複製、匯入、合作）：選單捲到底／頂就停在那裡，不要換成整頁往下跳一段（2026-12-03 使用者回報；合作選單 12-04 補）
    if(e.target.closest && e.target.closest('.version-menu, .more-menu, .collab-pop')){ e.preventDefault(); return; }

    const now = performance.now();
    const continuing = now - lastWheel < STREAM_GAP;
    lastWheel = now;
    if(!continuing) inStream = false;
    if(now < lockUntil || inStream){ e.preventDefault(); return; }

    // 動畫還沒到位時，從「要去的那段」算下一段，不然連滾兩下會停在同一段
    if(Math.abs(scrollY - aimY) <= EPS) aimUntil = 0;
    const y = now < aimUntil ? aimY : scrollY, list = stops(), augments = list[list.length-1];
    if(y > augments + EPS){               // 在海克斯區裡面
      if(dir > 0) return;
      if(y + e.deltaY > augments) return;
      e.preventDefault();                 // 這一下會超過區頂：先停在區頂
      go(augments, 'auto', now);
      return;
    }
    // 太近的段落（< MIN_STEP）跳過，停了也像沒動。
    const target = dir > 0 ? list.find(s => s > y + MIN_STEP)
                           : list.slice().reverse().find(s => s < y - MIN_STEP);
    if(target === undefined) return;
    e.preventDefault();
    go(target, 'smooth', now);
  }, {passive: false});
})();
