# 陣容筆記本（TFT Set 18）

這個資料夾是獨立的專案（跟上層資料夾的對局紀錄工具無關）——**收到任何跟這個
陣容筆記本工具有關的請求時，先讀 [README.md](README.md) 了解架構跟已知限制，
再讀 [CHANGELOG.md](CHANGELOG.md) 看目前做到哪、上一輪改了什麼，然後才動作。**

## 快速提醒

- 頁面由幾個檔案組成：`index.html`（只有結構）、`style.css`（樣式，最前面一段是共用外觀，
  正本在 `Z:	ft	heme`，用 `apply_theme.py` 更新）、`js/*.js`（依功能分檔，載入順序寫在
  `index.html` 最下面：data → state → board → augments → palette → comps → links → render →
  versions → events → save → boot）。沒有建置流程，改完存檔就能直接用瀏覽器開來測試。
  JS 檔共用同一個全域範圍（沒有 IIFE），新增檔案要放進 `index.html` 的 script 清單，順序要對。
- 測試時用 `mcp__Claude_Browser__preview_start` 開一個本地 http server（不要用
  `file://` 直接測，這個工具對外部檔案只會顯示靜態快照，JS 不會執行）；每次測完
  記得把臨時建立的 `.claude/launch.json` 刪掉。
- 拖曳/雙擊這類原生手勢，瀏覽器自動化工具沒辦法完全模擬真實使用者操作，測試
  商業邏輯時改用「直接呼叫 `element.ondragstart`/`.ondrop` 搭配假造的
  `dataTransfer` 物件」，不要只靠 `dispatchEvent` 發合成事件就斷定沒問題。
- 改完功能後，如果使用者要求要更新到 GitHub Pages 上的版本，記得 `git add -A
  && git commit && git push`（repo 只包含這個資料夾本身）。
- `strategy.html` 是獨立的「策略紀錄」頁（策略卡、陣容 tier、機制三個分頁），同樣拆成
  `strategy.html`（結構）、`strategy.css`、`js/strategy/*.js`（core → list → cards → versions →
  tier → mech → boot，載入順序寫在 html 最下面）。維度選項寫在 `js/strategy/core.js` 的 `DIMS`。`機制/` 資料夾放機制研究：問到開局／組件數／
  最後有幾件裝備這類問題，先讀 [機制/裝備數量.md](機制/裝備數量.md)，要重算跑
  `機制/loot_model.py`。
- 做完一輪有意義的功能調整後，順手在 [CHANGELOG.md](CHANGELOG.md) 最上面補一筆
  記錄（做了什麼、為什麼），保持這份文件跟實際進度同步。
