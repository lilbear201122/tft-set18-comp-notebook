# 陣容筆記本（TFT Set 18: Enchanted Wilds）

本地單檔案的 TFT 陣容規劃工具，把 MetaTFT 的拖曳棋盤、DataTFT 的海克斯強化分級表、
陣容組法變化、還有自訂的陣容評分系統合在一起，全繁體中文。**不需要伺服器**，
`index.html` 雙擊直接用瀏覽器打開就能用；也有一份部署在 GitHub Pages 上：

**線上版：https://lilbear201122.github.io/tft-set18-comp-notebook/**
**Repo：https://github.com/lilbear201122/tft-set18-comp-notebook**

---

## 這是什麼

`index.html` + `style.css` + `js/*.js`（vanilla JS/HTML/CSS，無框架、無建置流程），資料存在瀏覽器
`localStorage`，每個動作都會自動存檔。核心功能：

- **棋盤 + 備戰席**：7×4 蜂巢棋盤、9 格備戰席。拖曳英雄上場，或直接點單位清單
  裡的頭像讓他自動照 MetaTFT 那種「左下→右上」的順序上場（滿了會排到備戰席）。
  棋盤/備戰席互相拖曳會交換位置並帶走身上的裝備；拖出棋盤外放開＝移除；右鍵／
  再點一次已放置的棋子也是移除。道具可以拖或點選附加，棋盤跟備戰席都支援
  （最多 3 個）。
- **人口計數**：棋盤上方即時顯示目前人口數，遠古巨龍算 2 人口。
- **羈絆面板**：即時統計棋盤上的羈絆，會照目前進度變色、只亮起目前達到的那一階
  （不是全部點亮）。點一個羈絆可以把單位清單裡對應的英雄反白，方便找人。紋章
  類裝備（例如處刑者徽章）會讓裝備者額外算進對應羈絆；遠古巨龍在算「峽谷巨獸」
  羈絆時算 2 個成員（他自己另一個羈絆「頂尖掠食者」還是算 1 個）。
- **海克斯強化分級表**：S/A/B/C/D 五個分級 + 未分級池，拖曳調整分級、右鍵移出
  分級。搜尋框只篩選「未分級」池子，已經分級的強化不會因為搜尋而消失；稀有度
  篩選（銀/金/彩）則兩邊都會套用。未分級池子會自動照銀→金→彩排序。
- **陣容管理**：可以建立多個陣容，每個陣容底下可以有多種「組法變化」（同一套
  核心羈絆的不同站位）。新增組法會直接複製第一個組法的站位當起點。改名都是
  就地輸入（點編輯圖示），沒有跳出視窗那種舊式對話框。
- **版本控制**：標題旁的小版本標籤，點開可以切換/新增/改名/刪除版本，每個版本各自有一整套陣容。遊戲改版時按
  「＋ 新版本」會把目前版本的所有陣容（組法、評分、筆記、強化分級）整份複製成
  新版本，舊版本原封不動留著當對照；下拉選單可以隨時切回舊版本查看。舊格式的
  存檔載入時會自動包成「初始版本」。
- **陣容評分（SABC + X）**：每個陣容打 5 個維度的分數，系統自動算出建議評級，
  陣容下拉選單會照評級排序。詳細公式見下方「評分系統」。
- **筆記**：每個組法各自一塊筆記區，切換組法會跟著換。新增組法時會連筆記
  一起複製第一個組法的內容當起點。舊存檔載入時，原本掛在陣容底下的筆記會
  自動複製到該陣容的每個組法。
- **複製陣容代碼**：棋盤上方「複製陣容代碼」按鈕，把目前棋盤上的英雄（不看
  站位、裝備、星級，最多10隻）轉成跟 MetaTFT「複製陣容代碼」同一種格式的
  字串，複製到剪貼簿，貼進遊戲內「隊伍規劃器」的匯入欄就能用。這代碼格式是
  Riot 沒公開文件、社群反查出來的：`02` + 10組英雄代碼（每組3碼16進位，不足
  補`000`）+ 賽季ID（目前`TFTSet18`）；每隻英雄的代碼寫死在 `js/data.js` 的
  `TEAM_CODE_HEX`，來源是 `../陣容代碼工具/` 的 `team_code.py`/`champion_teamplanner.json`
  （改版換代之後去那邊跑 `python team_code.py refresh`，會自動改寫這份對照表，不要手動貼）。瀏覽器不給自動寫剪貼簿
  權限時會退回彈出視窗顯示代碼，自己全選複製即可。
- **存檔 / 讀取**：右上角「存檔」按鈕第一次點擊會請你選一個存檔位置（建議選
  `backups/` 資料夾），之後每次點擊都會直接覆蓋存到同一個檔案，不會再跳視窗
  （用的是 File System Access API，只有 Chrome/Edge 支援；Firefox/Safari 會
  自動退回成一般瀏覽器下載，存到預設下載資料夾）。「匯入 JSON」可以貼文字或
  直接選檔案。
- **公開存檔自動載入**：`backups/tft-comp-notebook-存檔.json` 有進 git、會
  被公開發布。任何人第一次打開 GitHub Pages 網址、瀏覽器裡還沒有這個網站的
  localStorage 資料時，會自動 fetch 這份存檔當初始狀態，不用手動匯入。想更新
  朋友看到的內容，本機存檔後把 `backups/tft-comp-notebook-存檔.json` 一起
  `git add -A && git commit && git push` 上去即可。

## 評分系統

五個維度，每項先打分（分數方向見下表），系統會自動處理换算跟加權，不用自己
心算：

| 維度 | 範圍 | 怎麼打 |
|---|---|---|
| 上限 | 1–5 | 分數越高＝拼滿後天花板越高 |
| 下限 | 1–5 | 分數越高＝沒拼好也不會太爛 |
| 熱門度 | 1–3 | 照字面意思，分數越高＝核心棋子越熱門／越常被搶 |
| 經濟要求 | 1–3 | 照字面意思，分數越高＝越貴（要三星5費/頂裝才堪用） |
| 強化裝備依賴度 | 1–3 或 **X** | 照字面意思，分數越高＝越挑海克斯/裝備；選 **X**
  代表要特定稀有強化才成立，太看運氣，直接跳過 S–C，歸類到 X 級 |

公式：每個維度先各自換算成自己範圍內的「有利程度」（經濟要求/依賴度/熱門度會
自動反轉，因為對這三項來說分數低才是好事），再各自正規化成 0–1 的比例，依權重
加權平均後換算回 1–5 分：

```
上限、下限權重各 4.5；熱門度/經濟要求/強化裝備依賴度權重共 1（比例 5:6:5）
→ 整體大約 90% 看實力（上限/下限）、10% 看好不好打（其餘三項）
```

再依平均分數切級距：S ≥ 4.0、A ≥ 3.0、B ≥ 2.0、其餘為 C。這個門檻是為了避免
「一個陣容唯一優點只是便宜／冷門」就衝到高分——上限下限太差的話，其他三項打
再滿也頂多墊到 C/B，救不了本身實力不夠的陣容。

五個分數只要有一個沒打，該陣容顯示「未評分」，不進排序（排在 X 後面）。

## 檔案結構

```
tft-comp-notebook/
├── index.html              # 要打開的檔案（只有頁面結構，載入下面的 style.css 與 js/）
├── style.css               # 樣式（最前面一段是共用外觀）
├── js/                     # 程式，依功能分檔，載入順序見 index.html 最下面
│   ├── data.js             #   英雄／裝備／海克斯／羈絆資料、TEAM_CODE_HEX（改版時由 data/ 的腳本灌入）
│   ├── state.js            #   狀態、存檔、選取
│   ├── board.js            #   棋盤與羈絆
│   ├── augments.js         #   海克斯分級表
│   ├── palette.js          #   英雄／裝備面板、備註
│   ├── comps.js            #   陣容與組法列
│   ├── render.js           #   整體重繪
│   ├── versions.js         #   版本選單
│   ├── events.js           #   按鈕、分頁、鍵盤事件
│   ├── save.js             #   匯出匯入、直存檔案
│   └── boot.js             #   啟動
├── assets/
│   ├── champions/           # 英雄頭像
│   ├── items/                # 裝備圖示
│   ├── augments/             # 海克斯強化圖示
│   └── traits/                # 羈絆圖示（每個羈絆都有 bronze/silver/gold/prism/unique/gray 六種預先上色版本）
├── data/                     # 資料處理用的 Python 腳本，改版/重新爬資料才需要動
│   ├── *.final.json          # 實際被 js/data.js 讀取／注入的最終資料（champions/items/augments/traits）
│   └── *.py                  # 爬取、比對中英文、下載圖片、上色的腳本，見下方「資料怎麼更新」
└── backups/                   # 「存檔」按鈕的預設存檔位置，內容會進 git、對外公開（GitHub Pages 靠這份資料自動載入陣容）
```

## 資料怎麼更新（TFT 改版/新增海克斯強化時）

所有玩法資料來自 [Community Dragon](https://www.communitydragon.org/)（Riot 官方
資料的社群鏡像），美術資源找不到的部分則補抓自 MetaTFT / DataTFT。大致流程：

1. 重新下載最新的 cdragon 資料轉存（`en_us.json`/`zh_tw.json`，檔案很大，用完
   記得刪掉，不要進 git）：
   ```bash
   curl -s -o data/cdragon_en_us.json "https://raw.communitydragon.org/latest/cdragon/tft/en_us.json" -A "Mozilla/5.0"
   curl -s -o data/cdragon_zh_tw.json "https://raw.communitydragon.org/latest/cdragon/tft/zh_tw.json" -A "Mozilla/5.0"
   ```
2. 依序跑 `data/` 裡對應的腳本重新產生 `*.final.json`（champions/items/augments/traits）。
3. 用 `data/update_all_data_in_index.py`（或個別的 `update_augments_in_index.py`）
   把新的 `*.final.json` 灌回 `js/data.js` 裡的 `const CHAMPIONS/ITEMS/AUGMENTS/TRAITS = [...]`。
4. 少數強化 Riot 官方美術還沒釋出（`icon` 欄位是 `missing-tX`），要找的話去
   DataTFT 的 `https://static.datatft.com/images/hex2/<ApiName>_<tier>_.png`
   碰運氣，通常會有比較能用的示意圖；真的找不到就留給程式的文字色塊 fallback。

## 已知限制

- **localStorage 是依網域/協定分開的**：`file://` 直接打開、`http://localhost:埠號`、
  還有 GitHub Pages 的網址，三者是三份完全獨立的儲存空間，資料不會互通。想搬
  資料只能靠「存檔」/「匯入 JSON」（GitHub Pages 這份例外：只要 localStorage
  是空的，就會自動 fetch 公開的 `backups/tft-comp-notebook-存檔.json`，見上面
  「公開存檔自動載入」）。
- **`backups/tft-comp-notebook-存檔.json` 是公開的**：這個資料夾原本被
  `.gitignore` 排除，現在為了讓 GitHub Pages 網址能直接讀到最新陣容資料，改成
  會進 git、對外公開。之後打「存檔」只會更新本機檔案，不會自動 push——要更新
  朋友看到的版本，記得自己 `git add -A && git commit && git push`。
- **「存檔」按鈕的一鍵直存只有 Chrome/Edge 支援**（File System Access API），
  Firefox/Safari 會自動退回成一般下載，存到瀏覽器預設下載資料夾，沒辦法用網頁
  的方式指定成 `backups/`（瀏覽器安全限制，任何網頁都不能未經同意寫入任意路徑）。
- 自動化瀏覽器測試工具沒辦法完全重現真實滑鼠拖曳/雙擊手勢，如果之後要用瀏覽器
  自動化驗證拖曳類功能，記得優先用「直接呼叫 element.ondragstart/.ondrop 搭配假
  dataTransfer」的方式測商業邏輯，而不是用 dispatchEvent 硬發合成事件。

## 更新已發布的網站

改完 `index.html`、`style.css` 或 `js/` 之後：

```bash
cd tft-comp-notebook
git add -A
git commit -m "說明這次改了什麼"
git push
```

GitHub Pages 會在推上去後自動重新部署（通常 30 秒內），重新整理
https://lilbear201122.github.io/tft-set18-comp-notebook/ 就會看到最新版本。

## 延伸閱讀

這個專案的完整迭代紀錄（每一輪做了什麼、為什麼這樣設計）看
[CHANGELOG.md](CHANGELOG.md)。
