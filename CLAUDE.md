# 陣容筆記本（TFT Set 18）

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
- 踩到坑、做了決定，在 [LESSONS.md](LESSONS.md) 補一條（四行：日期、發生什麼、原因、現在的規則），只記「為什麼」。
  改了什麼交給 git。
