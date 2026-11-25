"use strict";
/* ---------------- 存檔（共用）----------------
   網頁透過總入口伺服器的 /api/store/<名字> 讀寫 data/ 裡的 json（名字 → 檔案的對照在 tft-comp-db/tft/serve.py 的 STORES）。
   存檔時附上「載入時的版本號」：檔案在載入之後被別處改過（直接改 json、另一個分頁），伺服器會擋下（409），這裡跳提示請重新整理，
   不會拿舊內容蓋掉新內容。打不到伺服器（雙擊 file:// 開、伺服器沒開）時 ok 一直是 false，由呼叫的頁面自己退回 localStorage。

   用法：const st = makeStore('unitnotes', () => 要存的物件, '英雄筆記');
         const r = await st.load();   // null＝沒有伺服器；{missing:true}＝伺服器有、檔案還沒有；{data}＝讀到了
         st.push();                    // 改了東西就呼叫，400ms 內連續修改只存一次；關分頁時沒送出的會立刻送
   目前只有英雄筆記頁用；js/state.js（陣容）、js/strategy/core.js（策略紀錄）各有一份舊抄本，下次動到時換成這個。 */
function makeStore(name, getData, label) {
  const url = '/api/store/' + name;
  let rev = null, ok = false, timer = null, conflict = false;
  async function load() {
    if (!/^https?:$/.test(location.protocol)) return null;
    try {
      const r = await fetch(url, { cache: 'no-store' });
      if (r.status === 404) { ok = true; return { missing: true }; }
      if (!r.ok) return null;
      const j = await r.json();
      ok = true; rev = j.rev;
      return { data: j.data };
    } catch (e) { return null; }
  }
  /* 排隊：上一次還沒存完就不送下一次（雲端版較慢，重疊時第二次會帶舊版本號、被當成別處改過而 409）。排著的那次送的是輪到它時最新的內容和版本號。 */
  let chain = Promise.resolve(), queued = null;
  function send(keepalive) {
    if (!ok || conflict) return Promise.resolve();
    if (queued) return queued;
    const p = chain.then(() => { queued = null; return sendNow(keepalive); });
    queued = p; chain = p.catch(() => {});
    return p;
  }
  async function sendNow(keepalive) {
    if (!ok || conflict) return;
    try {
      const r = await fetch(url, { method: 'POST', keepalive: !!keepalive, body: JSON.stringify({ rev, data: getData() }) });
      if (r.status === 409) {
        conflict = true;
        alert(`${label}的資料檔在別處被改過，這個分頁後來的修改沒有存進檔案。\n請重新整理頁面，會載入檔案裡的版本。`);
      } else if (r.ok) { rev = (await r.json()).rev; }
    } catch (e) {}
  }
  function push() {
    if (!ok || conflict) return;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; send(false); }, 400);
  }
  addEventListener('pagehide', () => { if (timer) { clearTimeout(timer); timer = null; send(true); } });
  return { load, push, get ok() { return ok; } };
}
