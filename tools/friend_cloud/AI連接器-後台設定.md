# AI 連接器：Cloudflare 後台要手動設的（只做一次）

**2026-11-27 已設好**：應用程式「tft-notebook AI (mcp)」。新後台的做法：建立新應用程式 → 自我裝載 → 目的地刪掉 Workers 那列、改「新增公用主機名稱」→「切換至自訂輸入」填 `<網址>/mcp` → 建立新原則（動作「略過」、包含「所有人」）。下面是原本的步驟說明，留著給換帳號或重設時參考。

為什麼要手動：朋友版整個網址都被 Cloudflare Access 擋著（要 email 驗證碼才進得來）。AI（Cursor）不會收 email，
所以要讓 `/mcp` 這一個網址跳過 Access，改由 Worker 自己驗個人金鑰。只放這一條，其他網址照舊要登入。

## 1. 讓 /mcp 跳過登入

1. 打開 Cloudflare 後台 → Zero Trust → Access → Applications → Add an application → Self-hosted。
2. Application name：`tft-notebook AI`（隨便取，看得懂就好）。
3. Application domain：跟現在朋友版那個 Access 應用程式的網域**一模一樣**（`wrangler.local.jsonc` 的 Worker 網址），Path 填 `mcp`。
4. Policy：新增一條，Action 選 **Bypass**，Include 選 **Everyone**。
5. 存檔。不要改原本那個朋友版的應用程式。

Access 會先比對比較精確的路徑，所以只有 `/mcp` 會被放行。Worker 也只認「網址完全等於 `/mcp`」，
`/mcp/xxx` 這種一樣要登入（兩層都擋）。

## 2. 確認設對了

在 PowerShell 跑（網址換成朋友版的）：

```powershell
curl.exe -s -o NUL -w "%{http_code}" -X POST https://<朋友版網址>/mcp
```
要看到 `401`（Worker 說「沒有金鑰」）。如果是 `302` 或 `403`，表示 Access 還沒放行。

```powershell
curl.exe -s -o NUL -w "%{http_code}" https://<朋友版網址>/index.html
```
還是要看到 `302` 或 `403`（其他頁面照舊要登入）。

## 不用設的

- 限流：Worker 自己有（每個 IP 每分鐘 60 次、每把金鑰每分鐘寫 30 次）。朋友版用的是 workers.dev 網址，後台的 WAF 限流規則設不了，也不需要。
- D1 新表：`deploy.py` 每次部署會跑 `schema.sql`（只建沒有的表，不動資料）。

## 出事時

- 某人的金鑰外流：請他到朋友版頂端列「AI 連接」按「作廢金鑰」或「產生新金鑰」。管理者也可以直接把他從白名單拿掉（金鑰會一起失效）。
- 要整個關掉 AI 連接器：把第 1 步那個應用程式刪掉（或 Policy 改成 Block），`/mcp` 就又被 Access 擋住了。
- AI 改壞了又復原不了：D1 的 `daily_snapshots` 有每天第一次 AI 寫入前的原樣（留 14 天），請 Claude 用 `wrangler d1 execute` 幫忙還原。
