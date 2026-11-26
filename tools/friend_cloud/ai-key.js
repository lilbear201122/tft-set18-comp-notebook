"use strict";
/* 朋友版雲端專用（deploy.py 插在每頁最後）：頂端列加「AI 連接」，產生／作廢給自己 AI（Cursor）用的個人金鑰。
   金鑰只在產生當下顯示一次（伺服器只存雜湊）；重產＝舊的作廢。API：GET／POST /api/aikey（要登入），見 mcp-route.js。
   畫面一律 textContent，不插 HTML。 */
(function () {
  const nav = document.querySelector(".tft-bar nav");
  if (!nav) return;
  const link = document.createElement("a");
  link.href = "#"; link.textContent = "AI 連接"; link.title = "讓你自己的 AI（Cursor）直接讀寫這本筆記本";
  nav.appendChild(link);

  const el = (tag, css, text) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; };
  const BTN = "padding:6px 12px;border-radius:10px;border:1px solid var(--border,#444);background:var(--card,#1c2030);color:var(--ink,#eee);font:600 13px system-ui,sans-serif;cursor:pointer";
  const when = t => t ? new Date(t).toLocaleString("zh-TW", { hour12: false }) : "還沒用過";
  let pop = null;

  function close() { if (pop) { pop.remove(); pop = null; } }
  function frame() {
    close();
    pop = el("div", "position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(0,0,0,.5)");
    const box = el("div", "position:relative;width:min(620px,calc(100vw - 40px));max-height:calc(100vh - 60px);overflow:auto;box-sizing:border-box;padding:18px 20px;border-radius:16px;background:var(--card,#1c2030);color:var(--ink,#eee);border:1px solid var(--border,#444);font:14px/1.6 system-ui,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.5)");
    box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "AI 連接");
    const x = el("button", "position:absolute;top:10px;right:12px;border:0;background:none;color:inherit;font-size:16px;cursor:pointer", "✕");
    x.onclick = close;
    box.append(x, el("h3", "margin:0 0 8px;font-size:17px", "AI 連接"));
    pop.appendChild(box);
    pop.addEventListener("click", e => { if (e.target === pop) close(); });
    document.body.appendChild(pop);
    return box;
  }
  async function api(body) {
    const r = await fetch("/api/aikey", body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    return r.json();
  }
  async function show() {
    const box = frame();
    box.appendChild(el("p", "margin:0 0 10px;color:var(--ink2,#bbb)", "讓你自己的 AI（目前支援 Cursor）直接讀寫這本筆記本：陣容、站位、合作、筆記。AI 不能刪東西，筆記只會接在後面，寫錯可以叫它復原。"));
    const status = el("p", "margin:0 0 12px", "讀取中…");
    box.appendChild(status);
    let s;
    try { s = await api(); } catch { status.textContent = "讀不到金鑰狀態，請重新整理再試。"; return; }
    status.textContent = s.active ? `目前有一把金鑰：${when(s.created_at)} 產生，最後使用 ${when(s.last_used)}。` : "目前沒有金鑰。";
    const row = el("div", "display:flex;gap:8px;flex-wrap:wrap");
    const make = el("button", BTN + ";background:var(--accent,#6b6ff5);border-color:var(--accent,#6b6ff5);color:#fff", s.active ? "產生新金鑰（舊的會作廢）" : "產生金鑰");
    make.onclick = async () => {
      if (s.active && !confirm("舊的金鑰會立刻失效，確定？")) return;
      try { showKey((await api({ action: "create" })).key); } catch { alert("產生失敗，請重新整理再試。"); }
    };
    row.appendChild(make);
    if (s.active) {
      const rv = el("button", BTN, "作廢金鑰");
      rv.onclick = async () => {
        if (!confirm("作廢後 AI 就不能再讀寫，確定？")) return;
        try { await api({ action: "revoke" }); show(); } catch { alert("作廢失敗，請重新整理再試。"); }
      };
      row.appendChild(rv);
    }
    box.appendChild(row);
  }
  function showKey(key) {
    const box = frame();
    const config = JSON.stringify({ mcpServers: { "tft-notebook": { url: location.origin + "/mcp", headers: { Authorization: "Bearer " + key } } } }, null, 2);
    box.appendChild(el("p", "margin:0 0 8px", "金鑰只會顯示這一次。把下面整段貼進 Cursor 的設定檔："));
    box.appendChild(el("p", "margin:0 0 8px;font-family:ui-monospace,Consolas,monospace;font-size:13px", "C:\\Users\\<你的使用者名稱>\\.cursor\\mcp.json"));
    box.appendChild(el("p", "margin:0 0 10px;color:var(--ink2,#bbb);font-size:13px", "要放在使用者資料夾的這個檔，不要放進專案資料夾（會跟著專案被傳出去）。檔案裡已經有別的設定的話，把 \"tft-notebook\" 那一段加進 mcpServers 裡。金鑰跟密碼一樣，不要貼到聊天或 Discord；外流了就回來按「產生新金鑰」。"));
    const ta = el("textarea", "width:100%;box-sizing:border-box;height:170px;padding:10px;border-radius:10px;border:1px solid var(--border,#444);background:var(--well,#111);color:inherit;font:12px/1.5 ui-monospace,Consolas,monospace");
    ta.readOnly = true; ta.value = config;
    box.appendChild(ta);
    const row = el("div", "display:flex;gap:8px;justify-content:flex-end;margin-top:10px");
    const msg = el("span", "flex:1;font-size:12px;color:var(--ink2,#bbb)");
    const copy = el("button", BTN + ";background:var(--accent,#6b6ff5);border-color:var(--accent,#6b6ff5);color:#fff", "複製");
    copy.onclick = async () => { try { await navigator.clipboard.writeText(config); msg.textContent = "已複製 ✓"; } catch { ta.select(); msg.textContent = "請手動全選複製"; } };
    const done = el("button", BTN, "我貼好了");
    done.onclick = close;
    row.append(msg, copy, done);
    box.appendChild(row);
    box.appendChild(el("p", "margin:12px 0 0;color:var(--ink2,#bbb);font-size:13px", "貼好後重開 Cursor，在設定的 MCP 看到 tft-notebook 亮綠燈就能用。試試跟它說：「列出我筆記本的陣容」。"));
  }
  link.addEventListener("click", e => { e.preventDefault(); show(); });
  addEventListener("keydown", e => { if (e.key === "Escape" && pop) close(); });
})();
