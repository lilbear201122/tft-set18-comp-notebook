# 陣容筆記本（TFT Set 19）

這個資料夾是獨立的專案（跟上層資料夾的對局紀錄工具無關）——**收到任何跟這個
陣容筆記本工具有關的請求時，先讀 [README.md](README.md) 的「去哪讀」找到相關文件，
再讀 [LESSONS.md](LESSONS.md) 看踩過的坑和做過的決定，然後才動作。上一輪改了什麼看 `git log`。**

## 快速提醒

- 頁面由幾個檔案組成：`index.html`（只有結構）、`style.css`（樣式，最前面一段是共用外觀，
  正本在 `Z:\tft\theme`，用 `apply_theme.py` 更新）、`js/*.js`（依功能分檔，載入順序寫在
  `index.html` 最下面：data → state → board → augments → palette → comps → links → render →
  versions → events → row2 → save → boot）。沒有建置流程，改完存檔就能直接用瀏覽器開來測試。
  JS 檔共用同一個全域範圍（沒有 IIFE），新增檔案要放進 `index.html` 的 script 清單，順序要對。
- 測試時用 `mcp__Claude_Browser__preview_start` 開一個本地 http server（不要用
  `file://` 直接測，這個工具對外部檔案只會顯示靜態快照，JS 不會執行）；每次測完
  記得把臨時建立的 `.claude/launch.json` 刪掉。
- 拖曳/雙擊這類原生手勢，瀏覽器自動化工具沒辦法完全模擬真實使用者操作，測試
  商業邏輯時改用「直接呼叫 `element.ondragstart`/`.ondrop` 搭配假造的
  `dataTransfer` 物件」，不要只靠 `dispatchEvent` 發合成事件就斷定沒問題。
- **現況寫在離程式最近的地方**：功能細節寫在程式檔開頭的說明或這份 CLAUDE.md，不要寫進 README（README 只寫不常變的事和「去哪讀」）。
  改了存檔、評分、資料更新流程，改的是 `js/state.js` 開頭、`評分標準.md`、`data/README.md`。
- GitHub Pages 已於 2026-10-13 關閉，改完不用推上去發布；git 只當紀錄和備份。
- `strategy.html` 是獨立的「策略紀錄」頁（策略卡、陣容 tier、機制三個分頁），同樣拆成
  `strategy.html`（結構）、`strategy.css`、`js/strategy/*.js`（core → list → cards → versions →
  tier → mech → boot，載入順序寫在 html 最下面）。維度選項寫在 `js/strategy/core.js` 的 `DIMS`。`機制/` 資料夾放機制研究：問到開局／組件數／
  最後有幾件裝備這類問題，先讀 [機制/裝備數量.md](機制/裝備數量.md)，要重算跑
  `機制/loot_model.py`。
- **裝備（Set 19 起）來自根目錄的小資料庫 `../遊戲資料/`**：`python data/build_items.py --set 19` 產生 `items.final.json`（官方繁中名、分類含輔助裝、屬性、說明數字、合成），再灌回 `js/data.js`。不要再用 Community Dragon 或 build_from_metatft.py 產生裝備。
- 筆記本頁（index.html）滑鼠停在英雄、羈絆、增幅、裝備圖示上會跳資訊卡（`js/hovercard.js`，樣子比照英雄筆記）。英雄／羈絆資料直接載入英雄筆記的 `js/notes/data.js`（包成 `NOTES_DATA`，避免跟筆記本自己的 `TRAITS` 撞名），增幅說明是 `data.js` AUGMENTS 的 `desc`（MetaTFT 英文、沒數字）。「我的筆記」唯讀，讀 `/api/store/unitnotes`。要顯示卡片的元素加 `data-unit`（apiName）／`data-trait-name`（英文名）／`data-aug`（增幅 id）／`data-item`（裝備 id）。
- `notes.html` 是「英雄筆記」頁（頂端列分頁「英雄筆記」）：每隻英雄、每個羈絆各一段筆記，選英雄時一起列出它的羈絆筆記。
  設計定案過程在 `../design-prototypes/set19-notes/`（prototype、Gemini／GPT 審查紀錄）。拆成 `notes.html`（結構）、`notes.css`、
  `js/notes/*.js`（data → store → film → stats → render → hover → mention → search → keys → boot）。
  - 資料：`js/notes/data.js` 由 `data/build_notes_data.py` 產生（英雄、羈絆、技能、基礎數值、原畫、技能圖示；圖片下載到 `assets/notes/`），不要手改。
    羈絆各門檻效果、技能說明（1/2/3 星數字）、解鎖條件來自 `data/scrape_tftips.py`（MetaTFT 的說明沒數字）；改版要更新：先跑它、再跑 build_notes_data.py。
    中文是暫譯：說明文字查 `data/zh_draft_set19.json`（英文原文 → 譯文，`data/translate_draft.py` 用免費 GPT 翻），
    查不到的照英文顯示並列進待翻清單；名稱（英雄、羈絆、技能）保留英文。有官方繁中後整套換掉。
  - 筆記框只是純文字：打英雄名字不會變標籤、也沒有「其他筆記提到」（使用者 2026-11-18 拿掉，見 LESSONS）；`@` 補全還在，只插入名字。
  - 筆記存檔案 `data/unit-notes.json`（伺服器 `/api/store/unitnotes`，跟陣容存檔同一套：版本號防覆蓋、自動留歷史快照）。
    key 用遊戲內部名稱（`DA_19_Ahri`、`DA_19_KDA`），換中文名也不會掉。沒開伺服器時退回存在瀏覽器。
  - 外觀是例外：這頁用「立體＋圓體」（使用者 2026-11-18 選定），其他頁還是設計標準 v1 的平面＋系統字；登記在 `theme/DESIGN.md`「已知的例外」。
  - 換季：`unit-notes.json` 跟其他存檔一樣另存 `*.set<N>.json` 再清空（換季清單）。
- 踩到坑、做了決定，在 [LESSONS.md](LESSONS.md) 補一條（四行：日期、發生什麼、原因、現在的規則），只記「為什麼」。
  改了什麼交給 git。
