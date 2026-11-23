"use strict";
/* 雲端版專用，必須是每頁第一支 script（由 deploy.py 插入）。
   1. 存檔不留在瀏覽器：localStorage 換成記憶體，同瀏覽器換帳號時才不會把 A 的資料寫進 B。
   2. 存檔讀寫失敗（登入過期、斷線、伺服器錯誤）就蓋住畫面，不讓人繼續改一份存不進去的內容。 */
(function () {
  const mem = new Map();
  const memoryStorage = {
    get length() { return mem.size; },
    key: i => [...mem.keys()][i] ?? null,
    getItem: k => (mem.has(String(k)) ? mem.get(String(k)) : null),
    setItem: (k, v) => { mem.set(String(k), String(v)); },
    removeItem: k => { mem.delete(String(k)); },
    clear: () => mem.clear(),
  };
  Object.defineProperty(window, "localStorage", { configurable: true, get: () => memoryStorage });

  let blocked = false;
  function block(message) {
    if (blocked) return;
    blocked = true;
    const show = () => {
      const box = document.createElement("div");
      box.setAttribute("role", "alertdialog");
      box.style.cssText = "position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;background:rgba(8,10,18,.88);color:#fff;font:16px/1.6 system-ui,sans-serif;text-align:center;padding:24px";
      const inner = document.createElement("div");
      const text = document.createElement("p");
      text.textContent = message;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "重新整理";
      btn.style.cssText = "margin-top:12px;padding:8px 20px;font:inherit;cursor:pointer";
      btn.onclick = () => location.reload();
      inner.append(text, btn);
      box.append(inner);
      document.body.append(box);
    };
    if (document.body) show(); else addEventListener("DOMContentLoaded", show, { once: true });
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const raw = typeof input === "string" ? input : input.url;
    const url = new URL(raw, location.href);
    if (url.origin !== location.origin || !/^\/api\/store\/(notebook|strategy|unitnotes)$/.test(url.pathname)) {
      return realFetch(input, init);
    }
    const method = ((init && init.method) || (typeof input === "string" ? "GET" : input.method) || "GET").toUpperCase();
    const failed = method === "GET"
      ? "讀不到你的存檔（可能是登入過期或網路斷了）。請重新整理。"
      : "這次修改沒有存到（可能是登入過期或網路斷了）。請重新整理。";
    let response;
    try {
      response = await realFetch(input, init);
    } catch (error) {
      block(failed);
      throw error;
    }
    const okMissing = method === "GET" && response.status === 404;
    if (!response.ok && !okMissing && response.status !== 409) block(failed);
    return response;
  };
})();
