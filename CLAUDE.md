# 陣容筆記本（TFT Set 19）

這個資料夾是獨立的專案（跟上層資料夾的對局紀錄工具無關）——**收到任何跟這個
陣容筆記本工具有關的請求時，先讀 [README.md](README.md) 的「去哪讀」找到相關文件，
再讀 [LESSONS.md](LESSONS.md) 看踩過的坑和做過的決定，然後才動作。上一輪改了什麼看 `git log`。**

## 快速提醒

- 頁面由幾個檔案組成：`index.html`（只有結構）、`style.css`（樣式，最前面一段是共用外觀，
  正本在 `Z:\tft\theme`，用 `apply_theme.py` 更新）、`js/*.js`（依功能分檔，載入順序寫在
  `index.html` 最下面：mode-config → mode → data → state → board → augments → palette → comps → links → render →
  versions → events → row2 → save → header → comp-sidebar → core-roles → share-boot → boot）。沒有建置流程，改完存檔就能直接用瀏覽器開來測試。
  JS 檔共用同一個全域範圍（沒有 IIFE），新增檔案要放進 `index.html` 的 script 清單，順序要對。
- **本機、雲端版、分享頁是同一份頁面和程式，只差模式**（2026-11-29，設計與理由見 [介面三處共用.md](介面三處共用.md)）：
  `js/mode.js` 的 `NB_MODES` 是三種模式的開關表（能不能編輯、有沒有戰績／選單／選擇器／分頁／資訊卡、資料從存檔或網址來），
  模式寫在 `js/mode-config.js`（本機＝local；`export_friend.py` 換成 cloud、`share_site/deploy.py` 換成 share，`tools/release.py` write_mode）。
  HTML 上 `data-feat="X"`＝開關 X 關掉時藏起來，`data-hold`＝藏但留位置，`data-only="share"`＝只有分享頁有；JS 裡改資料的事件看 `NB_FEAT.edit`。
  分享頁另有一道放行名單（mode.js `RO_OK`）：唯讀時所有點擊／拖放預設擋掉，新加的按鈕要能在分享頁按，就加進 RO_OK。
  **改了版面跑 `node tools/compare_modes.mjs`**（三處用同一個陣容量寬高、羈絆清單、滾輪停點，分享頁再亂點一輪確認唯讀）；用法寫在檔案開頭，本機開 `?mode=cloud`／`?mode=share` 就能比。
- 測試時用 `mcp__Claude_Browser__preview_start` 開一個本地 http server（不要用
  `file://` 直接測，這個工具對外部檔案只會顯示靜態快照，JS 不會執行）；每次測完
  記得把臨時建立的 `.claude/launch.json` 刪掉。
- 拖曳/雙擊這類原生手勢，瀏覽器自動化工具沒辦法完全模擬真實使用者操作，測試
  商業邏輯時改用「直接呼叫 `element.ondragstart`/`.ondrop` 搭配假造的
  `dataTransfer` 物件」，不要只靠 `dispatchEvent` 發合成事件就斷定沒問題。
- **現況寫在離程式最近的地方**：功能細節寫在程式檔開頭的說明或這份 CLAUDE.md，不要寫進 README（README 只寫不常變的事和「去哪讀」）。
  改了存檔、評分、資料更新流程，改的是 `js/state.js` 開頭、`評分標準.md`、`data/README.md`。
- GitHub Pages 已於 2026-10-13 關閉，改完不用推上去發布；git 只當紀錄和備份。
- **名稱**：2026-11-27 起叫「雲端版」（之前叫朋友版，使用者覺得怪）。程式裡的名字沿用不改：資料夾 `../筆記本朋友版/`、`tools/friend_cloud/`、git 標記 `friend-release`、skill `tft-friend-update`。使用者說「更新雲端版」（或舊說法「更新朋友版」）才推介面。
- **雲端版**：`python tools/export_friend.py` 產生 `../筆記本朋友版/`（當季頁面、遊戲資料、圖片＋範本 `tools/friend_template/` 的小伺服器和 Dockerfile），不帶任何存檔和舊季資料。頂端列連結用字串替換改掉（2026-11-27 起「新增版本」不打規則 API 了，那條替換拿掉）；原始檔改到那裡，匯出會報錯停下，要回來更新腳本。雲端版不要手改，改原始檔再匯出。
- **雲端版（`tools/friend_cloud/`，2026-11-23 設計）**：Cloudflare Worker＋靜態資源＋D1，網址只放行白名單 email。
  - 登入：Cloudflare Access 擋在前面；Worker 自己再驗 `Cf-Access-Jwt-Assertion`（簽章、aud、iss、期限）和白名單。**設定缺任何一項就全部拒絕（fail closed）**，連靜態頁也一樣（`run_worker_first`）。不信任任何 email 標頭。
  - 存檔：D1 表 `stores(email, name, rev, data, updated_at)`，主鍵 `(email, name)`，email 只取自驗過的 JWT，所以每人一份、互相讀不到。API 跟 `server.py` 相同（GET／POST `/api/store/<notebook|strategy|unitnotes>`、rev 對不上回 409），寫入用條件式 SQL 防同時覆蓋；另留快照表（每人每份最多 30 筆、至少隔 10 分鐘）。單筆上限 1.5MB。
  - 前端：部署時在每頁最前面插入 `cloud-guard.js`。雲端版**不把存檔留在 localStorage**（換成記憶體），否則同瀏覽器換帳號時，404「用瀏覽器內容建檔」會把 A 的資料寫進 B。存檔讀寫失敗（登入過期、斷線、伺服器錯誤）會蓋住畫面要求重新整理，不默默丟資料。
  - 跨站：POST 必須帶同網域的 `Origin`，否則拒絕。
  - 更新：`python tools/friend_cloud/deploy.py` 先跑匯出，再只把網頁白名單檔案傳上去；更新只換網頁和遊戲資料，不碰 D1 的存檔（會順便跑一次 `schema.sql`，全是 IF NOT EXISTS）。Worker 程式和 cloud-guard／ai-key 也算骨架，`--content-only` 時從 `friend-release` 那版拿。上傳設定是從 `wrangler.local.jsonc` 產生的 `.build/wrangler.deploy.jsonc`。
  - 這個 repo 是公開的：**email、帳號 id、資料庫 id 不進 git**。白名單放 Worker secret，實際的 wrangler 設定放被 gitignore 的 `wrangler.local.jsonc`。
  - 管理者（有 Cloudflare 帳號的人）技術上看得到 D1 內容，這是已知限制，要跟使用的人講清楚。
  - **部署現況（2026-11-23 上線）**：Worker 名稱、網址、資料庫 id 都在 `wrangler.local.jsonc`。Zero Trust 是 Free 方案（team `techoncc-tft`），登入方式是 One-time PIN（email 收驗證碼）。不要按後台的升級。Access 應用程式的工作階段時間 2026-11-28 從預設 24 小時改成 1 個月（朋友反映每天收驗證碼很煩，使用者拍板）；安全靠 Worker 每次請求重驗白名單，移除人立即生效。同日決定加 Google 登入（使用者在 Google Cloud 建 OAuth 用戶端後，貼到 Zero Trust 的登入方式）。
  - **放行名單正本在 `tools/friend_cloud/allowed_emails.local.txt`**（不進 git）。加減使用者：先改這個檔，再改兩個地方，兩邊不一致就進不去：Worker secret `ALLOWED_EMAILS`（跑 `python tools/friend_cloud/sync_allowlist.py`，整份覆蓋；secret 讀不回來，所以一定要從檔案推），以及 Zero Trust 的原則「tft-notebook allow list」（後台手動，條件用「電子郵件」）。
  - 驗收：改 `worker.js` 後跑 `node tools/friend_cloud/test_worker.mjs`（登入繞過、兩人隔離、防覆蓋、跨站、大小），全過才部署。
  - **Riot 規定**（2026-11-26）：匯出時在三頁頂端列最右邊加 Legal Jibber Jabber 免責聲明（`export_friend.py` 的 `RIOT_NOTE`，只有雲端版有；分享頁 2026-11-29 使用者決定照舊不加）；匯出後掃程式和遊戲資料，出現勝率／平均名次類欄位（`tools/release.py` 的 `FORBIDDEN`，雲端版和分享頁部署都掃）就停，Riot TFT 政策不准給別人看這些。增幅記錄器的數字不要接進筆記本。
  - 雲端版的版面差異：沒有資料庫，第二排的戰績和對應陣容不會出現，所以筆記拉成整排寬（2026-11-29 起是 style.css 的 `html:not(.feat-stats)` 規則，不再由匯出另外加 CSS）。頂端列的巴豆龍頭像從 `tft-comp-db/web/logo.png` 複製進去。
- **雲端版／分享頁：內容和骨架分開出貨（2026-11-26 設計，使用者拍板）**：改版自動部署只推「內容」，介面程式（骨架）只在使用者說「更新雲端版」時才推。
  起因：自動部署原本整包匯出筆記本當下的樣子，使用者本機還在試的介面跟著遊戲資料一起推給朋友（11-26 發生）。
  - 骨架＝git 標記指的那個 commit（頁面、js、css；雲端版 `friend-release`、分享頁 `share-release` 各一個）。內容＝HEAD 的（`git show`，不拿工作目錄沒提交的）：`js/data-generated.js`（從 `js/data.js` 拆出來的產生資料，2026-11-26 架構師建議，整份是內容）、`js/notes/data.js`、`js/collab-data.js`、`data/augments.final.json`、`assets/`。
  - 組裝在 `tools/release.py`：標記那版解到 `.build/release-src-<friend|share>`，再把 HEAD 的內容蓋上去；`export_friend.py --src <資料夾>`、`share_site/deploy.py` 用這份來源。找不到標記就停（不退回用 HEAD）。
  - 指令：`python tools/friend_cloud/deploy.py`（預設＝發布：骨架用目前 HEAD，骨架檔有沒提交的改動就停下；部署成功後把 `friend-release` 移到 HEAD）；`--content-only`（改版自動部署用，登記在 `../遊戲資料/下游.json`）。分享頁 `tools/share_site/deploy.py` 同樣有 `--content-only`。
  - 格式檢查（release.py check_format）：只推內容時跟標記那版的內容比，資料表少欄位、固定選項出新值（裝備 cat、增幅 rarity、羈絆 type）、英雄 traits_en 對不到 TRAITS → 停下不部署、印「要找 Claude」讓 check_patch 跳通知。多出欄位不擋。
  - 標記只在本機（`git tag -f`），不推到 GitHub。
- **AI 連接器（MCP，2026-11-27 上線）**：Access 後台多一個應用程式「tft-notebook AI (mcp)」（目的地 `<雲端版網址>/mcp`，原則「略過／所有人」），上線後用暫時金鑰實測讀取通過、已刪掉那把金鑰；還沒用真的 Cursor 連過。：讓朋友自己的 AI（先以 Cursor 為準）邊聊邊直接讀寫他的雲端版筆記本。起因：朋友有 Word 筆記（Tactics.tools 陣容圖＋自己的筆記＋一組合作），貼上匯入不夠方便（使用者 11-27）。看圖認英雄和站位交給朋友的 AI，這邊只收「名字＋格子」。
  - 入口：同一個 Worker，只有 `pathname === "/mcp"` 完全相同才走金鑰驗證（`Authorization: Bearer <金鑰>`），其他路徑（含 `/mcp/xxx`）照舊只認 Access JWT，fail closed 不變。Access 對 `/mcp` 設 Bypass（後台手動）。MCP 自己手寫（無狀態 Streamable HTTP：POST JSON-RPC、回 JSON），不用 SDK。
  - 金鑰：朋友登入後在頁面按「產生 AI 金鑰」（產生／作廢的 API 在要登入的 `/api/` 底下），`tftnb_` 開頭＋32 位元組亂數，只顯示一次並附 Cursor 設定（教他放使用者層的 `~/.cursor/mcp.json`，不放專案裡）。D1 只存 SHA-256（新表 `ai_keys(email, hash, created_at, last_used, revoked_at)`），每人一把（重產＝舊的作廢），頁面顯示最後使用時間。每次用都再查 email 還在白名單；email 一律從金鑰查，不收 AI 傳來的。不記 Authorization 標頭。
  - 能做的事（工具）：讀＝版本／陣容清單、單一陣容（盤面用英雄名和「第幾排第幾格」表示）、英雄／羈絆筆記、合作組合清單、名字查詢。寫＝新增陣容或組法（盤面、裝備、合作組合、筆記）、改組法的盤面／筆記、英雄／羈絆筆記（**只能接在後面**，第一版沒有取代）。**沒有刪除工具**。
  - 格子：第 1 排＝最上排（前排，跟 Tactics.tools 圖一樣），1～4 排 × 1～7 格，對到存檔 `cells["<格-1>-<排-1>"]`。名字、裝備、合作組合全部在伺服器端驗：有一個對不到（或對到兩個）就整筆不寫，回傳候選讓 AI 重問。名字比對跟網頁共用 `js/aliases.js` 的同一套邏輯，不另寫一份。
  - 遊戲資料：**不打包進 Worker**。匯出時用同一份內容產生名字表 json 放進靜態資源，Worker 執行時從 ASSETS 讀，改版只推內容也會跟上。
  - 骨架：`worker.js`、`mcp-tools.js` 算骨架，部署時從 `friend-release` 標記那版拿，不拿工作目錄（不然改版自動部署會把本機試到一半的程式推出去，同 11-26 那次）。
  - 寫入：照網頁同一套規則（讀最新 rev → 改 → 條件式寫回，被搶先就重試一次）；寫前把舊內容存進 `ai_log`（每份留最近 20 筆），「復原上一次 AI 修改」工具**只有現在的 rev 還等於那次 AI 寫入後的 rev 才准**（不蓋掉朋友後來在網頁改的）。另外每天留一份不會被 AI 寫入擠掉的快照（防被注入的 AI 連改 21 次把原樣洗掉）。朋友網頁開著時 AI 寫入，網頁下次存檔會撞 409 跳「請重新整理」（現有行為，要跟朋友講）。
  - 上限：每次請求 256KB，每把金鑰每分鐘最多寫 30 次（數 `ai_log`），每個 IP 每分鐘最多 60 次請求（Workers 限流綁定 `MCP_LIMIT`，deploy.py 自動加進上傳設定；workers.dev 不能設 WAF 限流）。金鑰 256 位元，用猜的不可能。
  - 程式：`mcp-tools.js`＝工具（只吃存檔物件和名字表，不碰 D1，能在 node 直接測，名字比對也在這）；`mcp-route.js`＝/mcp 和 /api/aikey（金鑰、D1 讀寫、復原、限流）；`worker.js` 只多兩行分流；`ai-key.js`＝頁面上的「AI 連接」（部署時插在每頁最後）；`build_names.mjs`＝名字表 `ai/names.json`；`package.json` 只為了讓 node 把這些 .js 當 ES module。
  - 後台要手動設的（只做一次）：[tools/friend_cloud/AI連接器-後台設定.md](tools/friend_cloud/AI連接器-後台設定.md)。
  - 驗收：`test_worker.mjs` 加「沒金鑰／作廢金鑰／移出白名單都進不來、`/mcp/xxx` 和沒 JWT 的 `/api/*` 照樣擋、A 的金鑰碰不到 B、名字對不到整筆不寫、rev 變了不准復原」；另外用 Cursor 實際連一次。
  - 提示注入：最壞只碰得到他自己的資料（金鑰綁 email）。來源不只朋友貼的，分享連結、TFT Academy 匯入的別人文字也算。
  - 先只做朋友雲端版；使用者本機版不做（本機的 Claude 直接改 json 就好）。Claude.ai／ChatGPT 的自訂連接器要 OAuth 登入，第一版不做，有人要用再加。
- **陣容分享連結（2026-11-23 上線）**：更新分享頁跑 `python tools/share_site/deploy.py`（會重寫 `js/share-config.js`；改版時由 `../遊戲資料/下游.json` 自動跑，2026-11-26 起），雲端版要拿到新按鈕再跑 `python tools/friend_cloud/deploy.py`。羈絆計算在 `js/board-rules.js`（筆記本和分享頁共用）。一次分享一個陣容，資料壓縮後放在網址 `#` 後面（瀏覽器不會把 `#` 後面送給伺服器），沒有資料庫、沒有寫入 API。
  - **短網址＋預覽圖（2026-11-30 使用者選方案 A，2026-11-30 上線）**：設計、方案比較、上線步驟見 [短網址與預覽圖.md](短網址與預覽圖.md)。
    連結變成 `分享站/<8 碼>`，分享碼存在獨立的 D1「tft-share」；分享站從純靜態改成「靜態檔＋一小段 Worker」（`tools/share_site/worker.js`），短網址頁插 Open Graph 預覽標籤，分享碼放 `<meta name="share-code">`。
    寫入只在雲端版 Worker（`tools/friend_cloud/share-route.js`、`short-store.js`）：雲端版登入後 `/api/share`；本機帶「分享金鑰」打分享站 `/api/short`，經服務綁定轉到雲端版 `/short` 驗金鑰和白名單。
    分享站只綁 tft-share（只讀）和服務綁定，不綁有 email 的筆記本資料庫；tft-share 不存 email（owner 是雜湊，只拿來限流每天 200 個）。換不到短碼就照舊給長連結，舊的 `#` 連結永遠能開。
    改了這幾支跑 `node tools/share_site/test_short.mjs`（也要跑 `tools/friend_cloud/test_worker.mjs`）。
  - 誰能看：有連結的人都能看，不用登入。連結是快照，發出去收不回來，之後改陣容也不會更新。
  - 內容：站位、裝備、備戰席、增幅分級、合作組合、**陣容評分**（2026-11-28 使用者加的；欄位和上限在 `share-codec.js` 的 `SHARE_RATING_MAX`，`comps.js` 加維度時兩邊都要加）。筆記要在分享視窗勾「附上筆記」才帶，預設不勾；英雄／羈絆筆記不分享。超過 2,000 字（Discord 一則上限）時提示太長。
  - **版面＝雲端版，因為跑的就是同一份頁面**（2026-11-29 起，見 [介面三處共用.md](介面三處共用.md)）：分享頁部署時帶 `index.html`、`style.css`、整個 `js/`，模式設成 share，
    資料由 `js/share-boot.js` 從網址解開後交給同一個 `renderAll()`。之前分享頁自己抄一份（`tools/share_site/index.html`、`share-view.js`、`share.css`），11-27～11-29 連續對不齊四次，已刪掉。
    分享模式顯示什麼（使用者：「現在的分享頁的內容就是對的」）：頂端只有陣容名、評級色塊、「存到我的筆記本」；組法列只能切換；羈絆＋翻頁、合作頭像（沒選就不顯示）；棋盤、備戰席、人口、複製陣容代碼（使用者：可以留）；兩格筆記、評分（唯讀）；海克斯分級 S～C（2026-11-29 起沒有 D）全部稀有度一起列、沒有未分級列。
    沒有：資訊卡、清空棋盤、筆記／英雄裝備切換、頂端分頁、版本／陣容選單、匯入分享複製、銀金彩切換、搜尋。基準一律是**雲端版**（2026-11-29 使用者：「就說了要跟著線上版的」）。
  - 分享頁放在獨立的公開 Cloudflare Worker（`tools/share_site/`，純靜態：筆記本的頁面和程式＋圖片，自己的只有 `_headers`、`privacy.html`），跟雲端版分開，不在 Access 門禁上開洞。CSP 不准 inline script，所以模式用檔案（mode-config.js）。
  - 第一次上線新介面（2026-11-29 合併後）兩邊都要完整發布（不帶 `--content-only`），先分享頁再雲端版。發布前改版自動部署照樣能跑：骨架還是舊標記那版時，`release.has_modes` 為假，deploy.py／export_friend.py 走舊做法（`build_legacy`、`LEGACY_EXTRA_CSS`）；兩邊都發布過後把這兩段刪掉。
  - 分享站另有 `privacy.html`（2026-11-29）：雲端版 Google 登入的 OAuth 同意畫面要首頁和隱私權政策網址才能發布，就指向分享站首頁和這頁。改了登入或存資料的方式要回來更新這頁。Google Cloud 專案 `tft-login`，用戶端密鑰備份在 `tools/friend_cloud/google_oauth_client.local.json`（不進 git）。
  - 存到自己的筆記本（2026-11-29 改）：分享頁「存到我的雲端筆記本」直接開**看的人自己的**雲端版（同一個網址，登入的 email 決定是誰的筆記本；分享者的筆記本別人寫不進去，也不該寫），網址帶 `?import=<分享碼>`；雲端版載完存檔後自動打開匯入視窗並填好（`js/share.js` shareImportFromUrl，boot.js 呼叫），先選「版本」再選「陣容」（另開成新陣容，或加進現有陣容當組法），按加入才存。一律新增不覆蓋、id 重產，伺服器確認存好才算成功。
    - 用 `?` 不用 `#`：沒登入時 Cloudflare Access 轉去登入頁再轉回來，`#` 後面在這一圈會掉。分享碼本來就是公開連結的內容，送到自己的 Worker 沒差；讀完立刻從網址拿掉，重新整理不會再跳。
    - 雲端版網址放在分享站的 `js/share-config.js`（`notebook` 欄位），`share_site/deploy.py` 的 `notebook_url()` 用 `friend_cloud/wrangler.local.jsonc` 的 Worker 名＋分享站同一個 workers.dev 子網域組出來，並先確認沒登入會轉到 `*.cloudflareaccess.com` 且 `?import=` 有帶過去；確認不了就不放，按鈕退回舊的「複製連結」。**代價：雲端版網址公開**（之前刻意不公開）；路人點了只看到 Cloudflare 登入頁，放行名單在 Access 和 Worker 各擋一次。沒有雲端版的人用旁邊的「複製連結」，到自己的筆記本按「匯入」貼上。
    - 本機筆記本也認 `?import=`（測試用）；分享頁不連本機，因為它不知道看的人有沒有本機版。
  - 連結內容不可信：編碼／解碼／清洗放 `js/share-codec.js`（筆記本和分享頁共用），限制解壓後大小，物件重建（擋 `__proto__`），只留認得的英雄、裝備、增幅、合法格子；畫面一律用 textContent，不插 HTML。連結開頭明文帶「賽季.格式版本」，賽季不同顯示已過季、不匯入。
  - 網址設定：`js/share-config.js`（被 gitignore，只放分享站網址，`window.SHARE_CONFIG`），缺檔就藏分享按鈕；雲端版由 `friend_cloud/deploy.py` 放進去，`export_friend.py` 不帶。
- **匯入 TFT Academy（2026-11-25）**：頂端列「↓ 匯入」選單的「從 TFT Academy 匯入陣容」（2026-11-27 前是獨立按鈕）（`js/academy.js`，給雲端版一開始空空的用）。瀏覽器直接抓 `tftacademy.com/api/tierlist/comps?set=<季>`（對方允許跨站讀取；那是對方網站自用的網址、沒公開保證，抓不到只顯示訊息）。
  勾選陣容（預設 S、A）→ 加進沒有規則版本號的「TFT Academy」版本；每個陣容兩個組法「Academy 終局」（照對方格子編號 0～27＝7×4、前排在上）「Academy 前期」（對方沒給位置，照定位自動排），推薦增幅放分級 A，星級／打法提示／替代出裝／原網址寫在終局組法的筆記（英文原文）。
  `comp.source` 記對方 id 和更新時間：再匯入只換掉 Academy 那兩個組法，自己加的組法、陣容筆記、自己排的增幅分級都留著。代號直接對 `apiName`，對不到的（樂器、神像）略過。
- `strategy.html` 是獨立的「策略紀錄」頁（策略卡、陣容 tier、機制三個分頁），同樣拆成
  `strategy.html`（結構）、`strategy.css`、`js/strategy/*.js`（core → list → format → compose → cards → versions →
  tier → mech → boot，載入順序寫在 html 最下面）。策略卡（2026-11-26 改）是一句話字卡，只分三個大類（大方向／場地效果／特定海克斯，`js/strategy/core.js` 的 `CATS`），可選填關聯海克斯；細標籤和準備狀態拿掉了（舊卡欄位留著不顯示）。
  2026-12-14 版面改善：卡片欄位 `{id, head?(選填標題), title(內容，可多行), cat, augs, created?, updated}`；`format.js` 只在顯示時排版（「N 階段」一段一行、箭頭序列各一行、買賣刷經上色、數字加粗、中英數字間補空白、中文間半形標點換全形），存檔原文不動；`compose.js` 是新增（頁面上方）和編輯（對話框）共用的表單；`cards.js` 是卡片列表（一列一張、內容全部攤開不收合，琛 12/14 要的；滑過出現編輯／複製／刪除，刪除 6 秒內可復原）。`機制/` 資料夾放機制研究：問到開局／組件數／
  最後有幾件裝備這類問題，先讀 [機制/裝備數量.md](機制/裝備數量.md)，要重算跑
  `機制/loot_model.py`。
- **遊戲資料（英雄、羈絆、增幅、裝備、技能說明）全部讀根目錄 `../遊戲資料/`**（2026-11-25 接完）：官方繁中名稱、說明數字都從那裡來。
  - 陣容頁：`python data/build_from_gamedata.py --set 19` 產生 `champions|traits|augments.final.json`，`build_items.py` 產生裝備，`update_all_data_in_index.py` 灌回 `js/data-generated.js`。
    id 不變（英文小寫，存檔用的就是它，規則在 `data/gamedata.py`）；`name` 是官方繁中，`name_en`／`traits_en` 留英文（盤面羈絆計算、隊伍代碼、tft-comp-db 的 links.py 用英文對）；`apiName` 是遊戲檔的（`DA_Elise19`）。
  - 改版不用手動跑：遊戲資料抓到新版本會叫 `data/sync_gamedata.py`（登記在 `../遊戲資料/下游.json`），全部重產並自動提交產生檔（訊息「遊戲資料自動同步 <版本>」）；產生檔本來就有沒提交的改動就不提交、跳通知。**雲端版也自動部署**（2026-11-25 使用者拍板；11-26 起只推內容，見上面「內容和骨架分開出貨」）：`tools/friend_cloud/deploy.py --content-only` 登記在 `../遊戲資料/下游.json`，排在 `sync_gamedata.py` 之後，只有「擋下游」0 筆才跑，失敗由 check_patch 補跑。
  - 增幅圖只用遊戲圖示：已有的沿用 `assets/augments/`；新的由 `build_from_gamedata.py` 從 TFT Academy 圖庫補（2026-11-26，見 LESSONS），對不到就留空（畫面是圓圖示裡寫名字前兩字），**絕不用 MetaTFT 的霓虹圖**（使用者明講很噁心）。
  - 退場不再用：`build_from_metatft.py`、`scrape_metatft.py`、`scrape_tftips.py`、`translate_draft.py`、`zh_draft_*.json`、`scrape_tactics_tools.py`。`data/metatft_set19/` 還被 tft-comp-db 的 `static.py` 讀，遊戲資料第 4 步接完才能刪。
- **裝備（Set 19 起）來自根目錄的小資料庫 `../遊戲資料/`**：`python data/build_items.py --set 19` 產生 `items.final.json`（官方繁中名、分類含輔助裝、屬性、說明數字、合成），再灌回 `js/data-generated.js`。不要再用 Community Dragon 或 build_from_metatft.py 產生裝備。
- 筆記本頁（index.html）滑鼠停在英雄、羈絆、增幅、裝備圖示上會跳資訊卡（`js/hovercard.js`，樣子比照英雄筆記）。英雄／羈絆資料直接載入英雄筆記的 `js/notes/data.js`（包成 `NOTES_DATA`，避免跟筆記本自己的 `TRAITS` 撞名），增幅說明是 `data.js` AUGMENTS 的 `desc`（遊戲資料的官方繁中，數字已填好）。「我的筆記」唯讀，讀 `/api/store/unitnotes`。元素要加什麼標記才會跳卡片，寫在 `js/hovercard.js` 開頭。
- `notes.html` 是「英雄筆記」頁（頂端列分頁「英雄筆記」）：每隻英雄、每個羈絆各一段筆記，選英雄時一起列出它的羈絆筆記。
  設計定案過程在 `../design-prototypes/set19-notes/`（prototype、Gemini／GPT 審查紀錄）。拆成 `notes.html`（結構）、`notes.css`、
  `js/notes/*.js`（data → store → render → roster → hover → mention → search → boot，順序以 notes.html 最下面為準）。
    頂端角色列：頭像下有名字，左上「英雄｜羈絆」切換（羈絆列照種類分組、點了進羈絆頁；換頁時跟著頁面種類，手動切的維持到下次換種類），左邊篩選框（`roster.js`：打英雄或羈絆中英文名、點費用）只藏不符合的頭像；跟「/」搜尋（直接跳過去）分工。羈絆列的合作永遠排第一個（使用者指定）。「只看沒寫」、頂端的進度數字和「下一個沒寫的」按鈕 2026-11-26 都拿掉了（使用者想到才寫，綠點看得出寫過沒；N 鍵還在）。
  - 資料：`js/notes/data.js` 由 `data/build_notes_data.py` 產生，只讀 `../遊戲資料/set<N>/`（英雄、羈絆各階效果、技能說明 1/2/3 星數字、解鎖條件、基礎數值，官方繁中；PBE 還沒翻的照原文）。不要手改。
    技能圖示下載到 `assets/notes/ability/<apiName 小寫>.png`；原畫沿用之前下載的 `assets/notes/splash/<舊 key 小寫>.webp`（遊戲資料沒有原畫），沒有的用方形頭像。
  - 筆記框只是純文字：打英雄名字不會變標籤、也沒有「其他筆記提到」（使用者 2026-11-18 拿掉，見 LESSONS）；`@` 補全還在，只插入名字。
  - 筆記存檔案 `data/unit-notes.json`（伺服器 `/api/store/unitnotes`，跟陣容存檔同一套：版本號防覆蓋、自動留歷史快照）。
    key 用遊戲檔的 apiName（`DA_Elise19`、`DA_KDA19`），換中文名也不會掉。沒開伺服器時退回存在瀏覽器。
    2026-11-25 前的 key 是 MetaTFT 網頁的寫法（`DA_19_Elise`）：對照凍結在 `data/notes-id-map.set19.json`，`js/note-keys.js` 在讀到存檔時換成新 key 再存回
    （本機和朋友雲端都在下次打開時轉好；新 key 已有內容就不蓋，舊的留在 `_舊key`）。
  - 外觀是例外：這頁用「立體＋圓體」（使用者 2026-11-18 選定），其他頁還是設計標準 v1 的平面＋系統字；登記在 `theme/DESIGN.md`「已知的例外」。
  - 換季：`unit-notes.json` 跟其他存檔一樣另存 `*.set<N>.json` 再清空（換季清單）。
- **合作羈絆（Collab）**：每局從 40 組英雄裡隨機選一組獲得合作，索娜本身就有。英雄資料（MetaTFT）把合作寫死在某幾隻身上，
  是錯的，筆記本計算時一律忽略英雄資料裡的 Collab，只認「索娜＋這個站位版本設定的組合」。
  - 組合清單：`js/collab-data.js`（`COLLAB_COMBOS_BY_VERSION`，照規則版本號分開存，例如 `19.1`；每組是遊戲檔 apiName 陣列 `DA_Sett19`；
    本身就有合作的英雄寫在同檔 `COLLAB_INNATE`），筆記本頁和英雄筆記頁共用這一份，由
    `python data/scrape_collab.py --set 19 --version 19.1` 從 tftips 產生（合作組合不在遊戲檔裡，是唯一還從外面抓的；英雄對照讀遊戲資料），不要手改；改版用新版本號重跑，舊版本留著。
    筆記本版本用它自己的規則版本號找清單，沒有那一版就用不超過它的最新一版。
  - 存法：站位版本上的 `v.collab`＝那組英雄 id 陣列（筆記本自己的 id，跟盤面一樣；從清單的內部名稱對 CHAMPIONS 的 apiName 換過來）（存成員不存編號，改版重排也不會指錯組）；沒有這個欄位＝只算索娜。
    存的組合不在目前版本的清單裡時照存的成員照算，選單上標「舊組合」。不用新的 migrate。
  - 介面與判斷在 `js/collab.js`（載入順序：board.js 之後是 collab-data.js → collab.js）：羈絆欄標題下面一條「合作列」（2026-11-26 取代原本的「合作」按鈕）：列出這組合作的英雄（不含索娜），盤面有的亮＋橘框、沒上場的變暗且點了直接放上棋盤；沒選組合時顯示虛線「選擇合作組合」，高度固定不縮；點這條其他地方 →
    從清單裡選一組，可打英雄名篩選、可只看跟盤面有重疊的，依重疊隻數排序。
    「這隻英雄在這個站位版本有沒有合作」全專案只問 `championTraits(champ, v)`（一定要傳 v，不偷讀目前畫面）；
    羈絆計數（board.js effectiveTraitsFor）和單位面板高亮（palette.js）都走它。清單是空的或 TRAITS 沒有 Collab（新季）時按鈕自己藏起來。
  - 英雄筆記頁（`js/notes/collab.js`，render.js 之後載入）：載入時把英雄資料裡寫死的 Collab 拿掉（只留 COLLAB_INNATE），
    所以合作只列索娜；合作羈絆頁的右邊列出所有組合（最新清單，加上舊存檔裡有但新清單沒有的舊組合），**一律展開、沒有自己的筆記框**（2026-11-26 使用者改）：每組下面是「選了這組的組法」小卡，卡片右邊顯示那個組法在陣容頁寫的組法筆記（唯讀，沒寫就提示到陣容頁寫）。
    依組合費用加總排（低的在前），上方搜尋框（英雄名或組法筆記，逗號分隔多個關鍵字＝全部都要對到）和「有組法」篩選、右邊綠點＝有組法選了這組。
    舊的組合筆記還留在 `unit-notes.json` 的 `collab`（`{組合 key: {text, at}}`），畫面不再顯示。
  - 合作羈絆頁左邊「羈絆效果」下面一顆「寶珠開出機率」按鈕，點了跳小視窗（2026-11-26 起，不再直接攤開）（每累積 7 次鼓舞開一顆，依階段開出幾費合作英雄＋平均價值）：資料是 `../遊戲資料/set19/traits.json` 的 `cashouts`，
    由 build_notes_data.py 帶進 `js/notes/data.js` 的羈絆，畫面在 `js/notes/collab.js` 的 `collabOrbsHtml`。數字跟 MaomiTFT「合奏組合」頁同源（遊戲規則表）。
  - 筆記本頁的資訊卡（hovercard.js）英雄卡的羈絆列、合作羈絆卡的成員也走 `championTraits(champ, activeVariation())`。
  - 已知落差：資料庫的 `tft-comp-db/tft/links.py`（盤面羈絆比對）不認 `v.collab`，仍照英雄資料顯示合作。
- **搜尋一律中英文都認**（使用者 2026-11-26 定的通用規則）：英雄、羈絆、裝備、增幅的搜尋都要同時比對 `name`（官方繁中）和 `name_en`，英雄再加羈絆名（中英）。俗稱也認（EZ、TF、大劍、殺五…）：`js/aliases.js` 的 `ALIASES`（apiName → 別名，可手改），搜尋一律呼叫 `aliasHit(apiName, q)`；來源是專案檔「tft-譯名對照/set19_譯名對照.json」的玩家叫法，換季重整。新加的搜尋框照做。目前有：選角器（`js/palette.js` unitMatches）、裝備／增幅（`js/data.js` matchesSearch）、合作選單（`js/collab.js`）、英雄筆記的 / 搜尋、角色列篩選、@ 補全、合作組合搜尋（`js/notes/`）。
- **羈絆給的召喚物：樂器、煉獄偶像（2026-11-27）**：海灘流行樂 3 人給 1 個樂器、5 人給 2 個（樂器 6 種：邦哥鼓、沙鈴、排笛、雨笙、鋼鐵鼓、烏克麗麗，放在格子上強化相鄰友軍）；搖滾樂 3 人以上給 1 隻煉獄偶像。使用者要它們能放上棋盤一起規劃，但不進隊伍代碼。
  - 資料：名稱、圖、哪個羈絆給、幾人給幾個，都從 `../遊戲資料/set19/summons.json` 來（見遊戲資料 CLAUDE.md），`build_from_gamedata.py` 寫進 `js/data-generated.js` 的 `SUMMONS`。圖存 `assets/summons/<apiName 小寫>.webp`：TFT Academy 有的用它（沙鈴、烏克麗麗、偶像），沒有的用 MetaTFT 英雄圖庫的同一張遊戲貼圖（不是增幅那種霓虹佔位圖）。
  - 存法：組法上另一個欄位 `v.summons = {"<格子 key>": "<apiName>"}`，**不放進 `v.cells`**。理由：cells 的每一格都被當成英雄（羈絆計數、人口、隊伍代碼、分享連結、資料庫 links.py、AI 連接器），放進去每處都要加例外；分開放，這些地方完全不用改，隊伍代碼自然不含。一格只能有英雄或召喚物其中一個：英雄放到召喚物的格子上，召喚物換到別的空格。
  - 畫面：跟遊戲一樣自己彈上棋盤（2026-11-27 使用者改，原本做了待放區、他說太麻煩）：每次重畫前 `syncSummons` 對數量，少了放到空格（最後排往前找），多了收掉後放的。樂器沒差別（遊戲隨機給），照 SUMMONS 順序拿。只能在棋盤上拖來拖去換位置（拖到英雄或另一個召喚物上就互換），不能拿掉、不能放備戰席。英雄從棋盤拖到召喚物上也是互換；從備戰席或選角器放上去，召喚物換到別的空格。召喚物不算人口、不算羈絆。
  - 程式：新檔 `js/summons.js`（board.js 之後載入）：判斷幾個、自動放、拖放；board.js 畫格子時沒英雄就交給 `renderSummonInHex`，找空格（`nextEmptyBoardKey*`）跳過有召喚物的格子；盤面羈絆計數抽成 `board-rules.js` 的 `traitCounts(v)`。
  - 匯入 TFT Academy：對方陣容裡的樂器／偶像改成放進 `v.summons`（原本略過）。分享連結和 AI 連接器第一版不帶召喚物，之後要再加。
  - 架構師審（2026-11-27）補的：「＋新增組法」（comps.js）要連 summons（和本來就漏的 collab）一起複製；清盤（events.js）也清 summons；「一格只放一個」畫格子時再擋一次（同格有英雄就不畫召喚物，syncSummons 也會把它挪走，因為 AI 連接器會整盤換 cells、不管 summons）；`tools/release.py` check_format 的 tables 加 `SUMMONS`；第一次上線要完整發布（骨架＋內容）。
- **棋子沒有 ✕、點評級不捲動（2026-11-28 使用者）**：棋盤和備戰席的棋子拿掉右上角的 ✕（浮在格子外面點不到），拿掉棋子＝點它本身（備戰席另外可以右鍵；棋盤的右鍵 2026-12-25 起是標記選單）；陣容名旁的評級色塊點了只讓右邊「陣容評分」亮一下邊框，不再 scrollIntoView（會把滾動停點弄亂）。
- **裝備（2026-11-28）**：同一隻身上可以放兩件一樣的裝（遊戲本來就允許），只有紋章和神器擋重複（`js/board.js` 的 `ITEM_NO_DUPLICATE`）；分享連結也不再去重（`share-codec.js` shareUnits）。
  六角格改成底色和外框兩層自己切形狀（`style.css` `.hex::before/::after`），`.hex` 本身不再 clip-path，否則格子裡的裝備小圖和 ✕ 會被斜邊切掉。
- **上排高度固定**（2026-11-27，使用者反覆提）：上排高度＝棋盤那塊的自然高度（`js/row2.js` fitRow1，量的時候先把棋盤那塊設成 align-self:start，不然量到被羈絆撐高的值），羈絆欄和評分欄再高也只是自己捲，不會把整排和第二排擠掉。另外「2+」翻頁鈕一律存在（沒用到時看不見），羈絆剛好滿到要翻頁時也不會多一截。不用算「9 列的高度」去預留，那樣反而多出空白（試過，使用者打回）。
- **羈絆篩選 ⇄ 第二排分頁**（2026-11-27 使用者要求）：點羈絆篩選會跳到「單位／道具」的單位（`js/board.js` 羈絆列 onclick）；切回「筆記」（2026-11-29 前叫「資訊」）就清掉篩選（`js/row2.js` setRow2）。因為篩選只在選角器看得到。
- **第二排快捷鍵**（2026-11-30 使用者要求改）：**Alt+`**（` 是數字 1 左邊那顆）在筆記 ⇄ 英雄／裝備之間來回切（`js/row2.js` 最後）。打字中也會切；單按 ` 不再觸發，所以輸入框可以正常打出 `（使用者打標點會用到，11-29 版單按 ` 會把字吃掉）。認 `e.code`（注音輸入法下 e.key 會變）；同時按著 Ctrl／Meta／Shift、有彈出視窗時不觸發。演變：1／2 → 單按 `（11-29）→ Alt+`（11-30）。不用 Tab（是瀏覽器移動焦點的鍵）。新增快捷鍵前先查有沒有撞到：`/` 搜尋選角器、Enter／Esc、Ctrl+Z／Y 復原。
- **跨版本（2026-11-27，雲端版朋友想把 TFT Academy 的陣容放進自己的版本）**：陣容的 ⋯ →「複製到…」把目前陣容整份複製到另一個版本（id 重產、拿掉 `comp.source`，所以 Academy 再匯入不會蓋到複製出去的那份）；版本選單「＋ 新版本」先選「複製目前版本」或「空白版本」（空白＝一個空陣容）。程式在 `js/versions.js`。
- **分享／匯入／複製統一成三層（2026-11-27 使用者拍板、同日完成；分享頁和雲端版還沒部署）**：三層＝版本 ⊃ 陣容（含所有組法）⊃ 組法。三種動作＝分享（做成連結給別人）、匯入（把外面的東西收進來）、複製（自己筆記本裡搬一份）。
  - 設計前的盤點（留著說明為什麼要統一）：

    | | 版本 | 陣容 | 組法 |
    | --- | --- | --- | --- |
    | 分享連結 | 沒有 | 有（全部組法，筆記可選） | 沒有 |
    | 匯入連結 | 沒有 | 有，加進目前版本 | 沒有 |
    | 筆記本內複製 | 「＋ 新版本 → 複製目前版本」 | 「複製到…」只能到**別的**版本 | 「＋ 新增組法」只會複製**第一個**組法、只能在同一個陣容 |
    | TFT Academy | 整批進「TFT Academy」版本 | 每個陣容；再匯入＝更新同一份 | 只換掉 `academy:` 那兩個組法 |
    | AI 連接器 | 只讀清單 | `create_comp`（可指定版本） | `add_variation`／`update_variation` |

    另外：分享連結和 AI 連接器不帶召喚物（`v.summons`）；`＋ 新增組法` 曾漏複製 summons／collab（11-27 才補）。病根是每個功能各自寫一份「深拷貝＋換 id」，新欄位加一次就要記得改四、五處。
  - 共用核心（新檔 `js/clone.js`，只有筆記本會呼叫；分享頁 2026-11-29 起也會載入但唯讀、不會用到）：`cloneVariation(v)`、`cloneComp(c)`、`cloneVersion(ver)`。組法、陣容：整份深拷貝＋**id 全部重產**＋拿掉 `source`。版本：**只換版本 id，陣容和組法 id 刻意沿用**（架構師以為是 bug，其實資料庫連結 links.js 用組法 id、跨頁網址 `#comp=` 用陣容 id 接到新版本；匯入的版本由 shareBuildComp 重產 id）。同名加（2）在 `uniqueName`，放進去用 `addCompTo`／`addVariationTo`。複製、匯入、新版本全部走它。它只處理自己筆記本裡的可信資料，**不負責清洗**，外來資料一定先過 `shareBuildComp`。
  - 欄位清單測試：`share-codec.js` 的 `SHARE_FIELDS` 列出組法、陣容、版本的每個欄位分享帶不帶；`node tools/test_share_fields.mjs` 拿真的存檔比對，出現沒列的欄位就失敗。這樣以後加欄位（像這次的 summons）不用靠人記得改分享和複製。
  - 連結格式：陣容連結維持格式 1，只多一個選填的召喚物欄位（舊的解碼器只留認得的欄位，會直接丟掉，不會出錯）。組法連結用格式 2（資料多一個 `k:'var'`，附陣容名、增幅分級當參考）；解碼改成 1、2 都收。上限沿用現在的。**部署順序寫進 `tools/release.py`**：分享頁標記那版能解的格式比 HEAD 會產的舊，就不准發布雲端版（不靠人記）。
  - 版本層不用連結，用檔案：整個版本一定超過 Discord 2,000 字（Discord 會自動轉成文字檔，對方點不開連結），而且要放寬上限等於放大被塞爆的風險。改成「下載成檔案」（同一套編碼，存成 `.tftnb` 文字檔）＋匯入視窗可以選檔案；檔案的上限放寬到陣容 40 個、解壓後 256KB，只有讀檔案這條路用這個上限。分享頁不用看版本檔。
  - 分享：頂端列「分享」視窗多一排選「這個組法／這個陣容（預設）／整個版本」，選版本時按鈕變「下載檔案」。「附上筆記」照舊預設不勾。分享頁：組法連結標題是「陣容名｜組法名」；召喚物畫在格子上（`share_site/deploy.py` 的 ASSET_DIRS 加了 summons）；版本檔貼到分享頁會提示去筆記本匯入。程式 `js/share.js`。
  - 匯入：還是同一顆「匯入連結」（改叫「匯入」），貼連結或選檔案，自己認種類，視窗只多一個「放到哪」：版本檔→新增一個版本（不掛規則版本號，跟 TFT Academy 版本一樣）；陣容→選版本（預設目前）；組法→選陣容（預設目前），或「另開成新陣容」。
  - 衝突規則（三層同一條）：**一律新增，永遠不覆蓋**，id 全部重產；同一層已經有同名的就在名字後面加「（2）」，已經是「X（2）」再來一份就變「X（3）」，不疊成「X（2）（2）」。理由：連結是別人給的快照，蓋掉自己的東西收不回來；改名比找不到哪份是新的好懂。唯一例外是 TFT Academy：它記著 `comp.source`（對方的 id），再匯入是「同步同一份」不是新增，所以照舊只換 Academy 的組法；複製、分享出去的都拿掉 source，不會被同步蓋到。
  - 筆記本內複製：三層都叫「複製到…」，選單第一行一律是「這裡（複製一份）」：版本＝現在的「＋ 新版本 → 複製目前版本」不動；陣容＝「複製到…」選單加上目前版本；組法＝選中的組法標籤上加「複製到…」（這個陣容／同版本其他陣容／其他版本的陣容）。`＋ 新增組法` 改成複製**目前選的**組法（原本固定第一個，選第三個按新增卻拿到第一個的站位）。組法的「複製到…」在組法列右邊的 ⋯ 裡（`js/comps.js` variationMoreMenu，選單照版本分段；2026-11-27 頂部改版前是 ⧉ 圖示鈕）。選單的一行共用 `versions.js` 的 `copyMenuRow`。
  - AI 連接器：不加新工具（AI 用讀＋`create_comp`／`add_variation` 就能複製）；`get_comp`／寫入補上召喚物另案做。
  - 驗收（改 share-codec.js、clone.js 後跑 `node tools/test_share_fields.mjs`，全過才部署）：欄位清單；clone.js（每層複製後 id 全不同、原本那份不變、source 被拿掉、summons／collab 都在、名字加（2）（3））；codec 來回（陣容、組法、版本檔編了再解要一樣、舊連結解得開、超過上限擋下、亂改的資料被清掉）；舊的分享頁解得開帶召喚物的新陣容連結、碰到格式 2 會報錯。release.py 的格式順序由 `friend_cloud/deploy.py` 每次部署呼叫（`require_share_decodes`）。
  - 上線順序：先 `python tools/share_site/deploy.py`（發布分享頁），再 `python tools/friend_cloud/deploy.py`；順序反了 deploy.py 會擋。
- **頂部：版本 › 陣容 路徑＋三層 ⋯**（2026-11-27 使用者從三案選 A，再加優化）：起因是頂部按鈕長得都一樣、層級看不出來（清空棋盤跟匯入並排、刪除陣容一直亮紅字、「未評分」像按鈕、最少用的「＋新增陣容」最亮）。
  - 頂端列不放「◆ 陣容」標題和英文副標，換成大字路徑「版本 ▾ › 陣容 ▾」，路徑本身就是切換器；組法在下一排（分段按鈕）。三排變兩排。
  - 陣容選單（`js/header.js`）：最上面「切換陣容　共 N 個」＋有 🔍 的淡色篩選框（陣容名、盤面英雄中英文和俗稱），照評級分組，每列顯示幾個組法。原本的 `<select>` 拿掉了。版本選單的「＋ 新版本」還在選單最底下。版本選單的列可以拖曳排序（2026-12-16 使用者要求；`js/versions.js` wireVersionDrag，上半＝放前面、下半＝放後面），順序就是 `state.versions` 的陣列順序、照常存檔，策略紀錄的版本選單跟著筆記本的順序。
  - **2026-12-03 改（使用者回報三個問題、從方案選 C）**：①選單一打開就是亮藍框的搜尋框、位置在名字正下方，被當成改名欄 → 改成標題＋淡色篩選框；②雙擊改名看不出來 → 名字右邊加 ✎（版本、陣容；組法是選中那格的 ✎），版本和陣容名點兩下照樣能改（熟手捷徑），組法格的雙擊拿掉（單擊會重畫，見 LESSONS）；③「＋ 新增陣容」藏在選單最底 → 陣容名右邊的方形 ＋（主色淡底，`.crumb-add`），按了直接新增並進入命名。評級色塊從名字右邊搬到左邊。順序：`評級 陣容名 ▾ ✎ ＋`。分享頁靠 `data-feat="edit menus"` 藏起來。同日補：打開陣容選單會捲到目前這個陣容；滑鼠在任何下拉選單上（陣容、版本、複製、匯入，12-04 補合作選單 `.collab-pop`）滾輪不會帶著整頁跳段（`js/section-scroll.js` 擋，小螢幕靠 CSS `overscroll-behavior:contain`）。
  - 評級是陣容名左邊的小色塊（S 金、A 紫…），點了讓右邊「陣容評分」亮一下；沒評級就不顯示。
  - 同日第三輪（使用者：⋯ 裡只有複製有用；照「分享」的模式做）：**整頁沒有 ⋯**。規則四條（12-03 改過，見上面）：切換＝點名字開選單；新增＝陣容名旁的方形 ＋（版本在選單最底、組法在組法列）；改名＝名字旁的 ✎（版本、陣容也能點兩下）；刪除＝選單列上滑過出現的 ✕（版本、陣容；組法是選中那格的 ✕）；分享、複製＝右上一顆按鈕，先選層級再選放哪（「⧉ 複製」：這個組法 → 每個版本底下「＋ 開成新陣容」（只放這個組法，陣容層的評分／海克斯分級／筆記照帶，`clone.js` compFromVariation；開在目前版本就切過去改名）、這個陣容、其他陣容；這個陣容 → 這個版本／其他版本；`js/header.js` renderCopyMenu）。選單三層用顏色分（2026-11-28 使用者：分層太少）：版本＝綠底標題列、陣容＝藍紫（往內縮、左邊一條線）、組法＝橘，跟筆記兩格同一套色。路徑分隔用細斜線。`js/more-menu.js` 只剩 closeMoreMenus 還被叫，之後沒人用就刪。
  - 右上：「↓ 匯入」（選單：TFT Academy、貼上連結或選擇檔案）、「↑ 分享」、「⧉ 複製」。原本的 `btnAcademy`、`btnImportShare` 留在頁面但用 CSS 藏起來，academy.js、share.js 的流程不動，選單只是去按它們。
  - **刪陣容不跳確認**（2026-12-17 琛要求）：選單 ✕ 直接刪，誤刪按 Ctrl+Z 復原（`js/undo.js`，只在這個分頁、重新整理就清空）。刪版本、清空棋盤仍會確認（沒被要求改）。
  - 清空棋盤搬到棋盤上方「複製陣容代碼」旁邊，換成小圖示 ⌫（`btnClearBoard`，還是會先確認）。
  - 版面例外登記在 `theme/DESIGN.md`「已知的例外」。
- **主C／副C／主T／副T 標記＋MetaTFT Explorer（2026-12-25 琛，先做 prototype 改了六版才定案）**：程式在 `js/core-roles.js`（comp-sidebar.js 之後、share-boot.js 之前載入），樣式在 `style.css` 最後一段。
  - 存法：組法上的 `v.roles = {mc, sc, mt, st}`，值是英雄 id，四個都選填。放組法不放陣容：同一套換組法，主C 可能不同。不放進 `v.cells`：標記跟著英雄走，換格子不用搬。
  - 只認還在棋盤上的英雄（`rolesOf(v)`）：拿掉棋子，標籤、左側頭像、Explorer 條件一起消失，放回來就恢復；下次標記時順手清掉不在場的。一隻只有一個標記，選到別隻已有的就互換。
  - 操作：棋盤的棋子按右鍵，選單往下排，目前的打勾，再點一次取消。拿掉棋子改成只有左鍵點一下或拖出棋盤。
  - 畫面：標籤四個同一個樣式（金底黑字，只靠字分；不要用顏色分主副或 C／T，琛退回過兩次）；左側陣容欄只放主C、主T 兩個頭像（放四個太亂）。
  - 「Explorer ↗」在人口右邊，連到 `metatft.com/explorer?tab=units&unit=<apiName>-1…`（`-1` 是對方網址的寫法，不是一星；星級和道具都不限），一個都沒標就不能按。
  - 分享連結會帶標記（`share-codec.js` 組法欄位 `h`，選填，不升格式；舊分享頁不認得就丟掉）。TFT Academy 重新匯入時，同一個組法的標記留著。
- **左側陣容欄**（2026-12-23 琛：點開選單再切陣容不好用，要像 Notion、Google 文件、Claude 那樣左邊常駐、可收起；先做原型試過兩種排法才定案）：`js/comp-sidebar.js`（header.js 之後載入）、樣式在 `style.css` 最後一段（不另開 css 檔：雲端版匯出、分享頁部署的檔案清單是逐一列的，多一個檔、改版自動部署拿舊骨架時會找不到而停下）。
  - **分類夾跟評級分開**：評級回答「多強」，分類回答「我想怎麼找到它」。拖陣容只換位置，不改評級；評級是列上的小色塊，要改去評分欄或分級頁。夾名自己取（✎），可新增、拖曳排序、刪除（裡面的陣容移到「未分類」，不刪；不跳確認，Ctrl+Z 復原）。標題旁不顯示數量。
  - 資料：`version.folders＝[{id, name}]`（順序＝陣列順序）、`comp.folderId`（沒有、或指到這個版本沒有的夾＝未分類）；夾裡的先後＝`version.compositions` 的順序。版本沒有 `folders` 欄位時（舊存檔、匯入的版本）照目前評級先分好「S 級、A 級…」，只做一次，之後評級再變也不會搬。空白版本是 `folders:[]`。
  - 複製：同一個版本裡複製的陣容留在同一夾；複製到別的版本，對不到夾就在「未分類」。分享連結和版本檔不帶分類（那是自己的整理方式），匯入的陣容在「未分類」。
  - 三種狀態：釘住（版本切換器搬進欄裡、頂部陣容名點一下＝改名、頂部的 ＋ 藏起來，同一件事只留一個入口）／收起（頂部照舊，左上角 ☰）／收起時滑到 ☰ 或左邊緣暫時浮出。Ctrl+\ 收放。視窗 1480px 以下三欄加清單排不下，只能浮出。
  - 版面：內容照舊最寬 1400px，欄放在左邊本來就空著的地方；1920 寬時棋盤位置大小完全不變，不夠寬才往右讓（`body` 的 padding-left 用 clamp 算）。
  - 開關和收合記在瀏覽器（localStorage `tftCompSidebar`），不進存檔。雲端版的 localStorage 是記憶體（`cloud-guard.js`），重新整理會回到預設的展開。分享頁沒有這一欄（`NB_FEAT.menus` 關）。
- **版本＝自己取名的一本筆記**（2026-11-27 使用者拍板）：不再預設遊戲版本號、不再跟資料庫規則版本自動同步（`versionsSync` 留空）、「＋ 新版本」不打規則 API、名字整個可以改（預設「新版本」）。起因：社群互相拿別人的筆記本時，同一個改版會有好幾本，名字不該被版本號綁住。舊版本身上的 `rulesVersion` 留著不顯示（合作組合清單、資料庫 links.py 還在用）；新版本存 `rulesVersion:null`（不是 undefined，state.js 的舊存檔轉換才不會把「19.3 xx」又拆成版本號）。合作組合清單：沒有 rulesVersion 的版本用最新一份。跟資料庫怎麼重新接起來之後再處理。
- **版面比例與捲動**（2026-11-27）：試過「一屏工作台」（撐滿螢幕寬、海克斯搬進第二排），使用者否決：原本 1400px 的比例才對，已退回（git revert）。
  現在只改兩件事：第二排（筆記／單位道具，當時叫資訊）高度 200 → 270px，單位、道具圖示自動放大到剛好填滿那一塊（`js/palette.js` fitUnitPalette 試 3～6 排取最大的 `--sw`、fitItemPalette 調 `--isw`；空間和圖示數沒變就不重算）；
  選擇器分三頁「英雄／一般裝備／其他」（2026-11-27 使用者：道具太小；其他＝神器、紋章、輔助裝，`paletteMode` 是 unit／item／other），第二排的分頁鈕改叫「英雄／裝備」。一般裝備照「坦→AD→AP」排序（只排序不分區；手寫清單在 `js/data.js` 的 `ITEM_ROLE`，換季沒列到的新裝備看合成材料多數決）。
  滾輪分三段（`js/section-scroll.js`，2026-11-27 使用者講清楚）：頁首 →「陣容名稱到英雄／裝備那塊底部」（陣容名稱貼著畫面上緣）→ 海克斯區。第二排高度（`js/row2.js` fitRow2，200～360）就是照第二段剛好塞滿畫面算的。頂端列收起時（`js/bar-toggle.js`）頁首和陣容區合成一段，只停「最上面 → 海克斯區」，第二排改照「頁面最上面到陣容區底部」塞滿算（2026-11-29 使用者要求）。海克斯的未分級池一頁最多 5 排（`js/augments.js` pageAugPool，一排幾個照實際排版量），右下角 ‹ 1/2 › 翻頁，每頁撐到滿頁高度，翻頁時版面不跳；海克斯區上面那行操作說明拿掉了（2026-11-29）。
- **組法列**（2026-11-27 使用者從三個版本選 C）：分段按鈕連成一條（像分頁標籤），每格一樣寬、選中的底下金線；一頁放幾格照寬度算（每格至少 130px、最多 7 格），不左右捲、不換行（換行會讓下面整塊跳位置，使用者明講不要）。超過一頁才有頁點和 › 翻頁，＋ 新增，都是圓形圖示鈕。點一下切換、選中那格的 ✎ 改名（12-03 起不用雙擊：切換會重畫，雙擊常跟丟）；✕ 只在選中的那格（免得按錯刪錯）；拖曳照樣能排順序。程式在 `js/comps.js` renderCompBar／varPerPage。
- **評級＝自訂優先，沒自訂用建議**（2026-12-03 琛定，設計與示意圖在專案共享資料夾 `陣容自訂評級/`）：
  - 資料：`comp.tierOverride`（`S|A|B|C|X`，沒有就是沒自訂）。五項分數照舊存在 `comp.rating`，算出來的叫「建議」。
  - 公式只有一份：`js/comp-tier.js`（陣容頁和分級頁都載入）。`suggestedCompTier`＝五項算的建議（沒評完回 null）；`computeCompTier`＝實際評級（自訂優先）；`setCompTier(comp, t)` 選到跟建議一樣就清掉自訂。
  - 規則：自訂跟建議一樣就等於沒自訂（不存）；五項分數改了、建議變了，自訂不動也不提醒；介面上不寫「自訂」兩個字，只在實際跟建議不同時標出建議（虛線框「建議 B」＋ ↺）。建議是未評分就不標。
  - 陣容頁：評分欄最上面「評級」S A B C X 一列（`js/render.js` renderCompGrade）。經濟要求高分端的說明是「要全力拿經濟」。
  - 分級頁（`strategy.html#tier`，`js/strategy/tier.js`）：卡片可以拖到別的等級列＝改評級，拖回建議那列或按 ↺＝回到建議；「未評分」列只收建議本來就是未評分的陣容。直接改筆記本存檔（`/api/store/notebook`，帶 rev，409 就重讀再改一次；沒伺服器時寫 localStorage）。放下時先記目標，等 dragend 才改資料、重畫（LESSONS 拖曳卡住那條）。
  - 陣容頁切回分頁時（visibilitychange），檔案在別處被改過、這邊又沒有還沒存的修改，就重新整理頁面，免得在分級頁拖過之後，陣容頁存檔撞 409。
  - 分享連結帶 `o`（自訂評級）；舊分享頁不認得會丟掉，只顯示建議，不會壞。**先發布分享頁再發布雲端版**。
- **網址直接打開某個陣容**：`index.html#comp=<陣容id>&var=<組法id>`（`js/boot.js`，只換畫面不存檔）。分級頁點陣容卡展開後的「到陣容頁打開」用它，之後跨頁連結也用它。
- **頂端列可以收起來**（2026-11-29）：`js/bar-toggle.js` 在頂端列最右邊加 ⌃，收起後只剩細把手＋視窗右邊的 ⌄ 拉片，三頁共用記錄（localStorage `tft-bar-folded`）。要緊接在 `</header>` 後載入（陣容頁在 `mode.js` 後），不然會先閃一下展開。分享頁不加（沒有頂端分頁、也不碰瀏覽器存放區）。雲端版收起時免責聲明會跟著藏起來，預設是展開的。樣式在共用外觀（`theme/tft-theme.css`），規格見 `theme/DESIGN.md`。
- **英雄筆記只捲右邊**：頂端列、角色列、左邊卡片都固定（sticky），位置照實際高度算（`js/notes/boot.js` 的 `stickOffsets`，設 `--bar-h`／`--stick-h`）。
- **回到英雄筆記會還原畫面**：`js/notes/view-memory.js`（boot.js 之前載入），離開時把看到哪一頁、篩選、合作搜尋、「有筆記」、展開的組合、捲動位置、角色列英雄／羈絆記在 sessionStorage。上一頁／下一頁回到同一頁，或從頂端列點「英雄筆記」進來（網址沒有 #，2026-11-26 起）都套回去；網址有指定 #unit／#trait／#combo 就照網址。
- **復原**：`js/undo.js`（Ctrl+Z／Ctrl+Y），包住 `save()` 記整份 state 快照，只在這個分頁、重新整理就清空；游標在輸入框時讓瀏覽器自己復原文字。
- **合作組合 ⇄ 組法（2026-11-26）**：連結的來源是陣容頁「合作」按鈕選的組合（`v.collab`），不另外存東西。
  - 英雄筆記頁：合作羈絆每組下面列「選了這組的組法」（陣容頁目前版本；每個組法一張小卡：盤面英雄頭像照費用排、不含站位、最多 10 隻（先留合作成員再挑高費，其餘收成「+N」），這組合作的成員和索娜加橘框＋右下角小顆的遊戲合作羈絆圖示 `assets/traits/collab_gold.png`；使用者從幾個版本選的，不要用「合」字），點了開 `index.html#comp=&var=`。程式 `js/notes/collab-comps.js`（collab.js 之後載入），陣容存檔只讀（GET `/api/store/notebook`，朋友雲端同一個 API），切回分頁時重讀。
  - 陣容頁：合作選單最上面一行「在英雄筆記看這組 ›」，開 `notes.html#combo=<key>`（`js/notes/render.js` 的 fromHash 打開合作羈絆頁，collab-comps.js 捲到那一組）。程式在 `js/collab.js` 的 `collabNoteBox`。
  - `v.collab` 存陣容頁英雄 id，英雄筆記頁換算規則同 `data/gamedata.py` 的 champ_id（`nbId`），那邊改了這邊要跟著改。
  - 只做這條。「英雄筆記列出用到這隻的陣容」「陣容頁看英雄筆記」這種自動清單使用者不要（見 LESSONS）。
- 踩到坑、做了決定，在 [LESSONS.md](LESSONS.md) 補一條（四行：日期、發生什麼、原因、現在的規則），只記「為什麼」。
  改了什麼交給 git。
