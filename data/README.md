# 改版時怎麼更新資料

**2026-11-25 起：英雄、羈絆、增幅、裝備、英雄筆記全部來自根目錄 `../遊戲資料/`，改版不用手動做事。**
遊戲資料抓到新版本會自動跑 `python data/sync_gamedata.py --set 19`（build_items → build_from_gamedata → update_all_data_in_index → build_notes_data，
重產完自動提交產生檔）。要手動重產就跑這一支。換季：改 `data/season.py` 的 `DEFAULT_SET`，先讓遊戲資料有新季，再跑它。
唯一還從外面抓的是合作組合（`scrape_collab.py`，tftips）和增幅圖（`augment_icons_cdragon.py`，Community Dragon 遊戲原圖；**不用 MetaTFT 霓虹圖**）。

**以下是舊流程（MetaTFT／tftips／Community Dragon 爬蟲），2026-11-25 起不用，留著備查；腳本在遊戲資料第 4 步接完後刪。**

0. **先決定抓第幾季**：改 `data/season.py` 的 `DEFAULT_SET`，或每支腳本後面加 `--set 19`。
   新季剛開 PBE、Community Dragon 還沒更新時，先爬網站：
   - `python data/scrape_metatft.py --set 19`（主要）：MetaTFT「New Set」頁，英雄（含解鎖條件、技能）、羈絆、增幅
     全都有，存到 `data/metatft_set19/`，不動流程用的檔案。
   - `python data/build_from_metatft.py --set 19` → `tint_trait_icons.py` → `update_all_data_in_index.py`：直接用 MetaTFT 資料讓筆記本換成新季（名稱先英文，紋章圖先用羈絆圖示）。Set 19 目前就是這樣產生的，Community Dragon 有中文後改走下面的正規流程重產。
   - `python data/scrape_tftips.py --set 19`：羈絆各門檻、技能（1/2/3 星）、解鎖條件的實際數字（tftips.app，MetaTFT 的說明數字是空的）→ `data/tftips_set19/`。改版數值變了先跑這支。
   - `python data/translate_draft.py --set 19`：把 build_notes_data.py 列出的待翻說明（`zh_draft_todo.json`）用免費 GPT 暫譯成中文，存 `zh_draft_set19.json`；翻完再跑一次 build_notes_data.py。
   - `python data/build_notes_data.py --set 19`：英雄筆記頁（notes.html）的資料和圖片（原畫、技能圖示 → `assets/notes/`）。順便檢查筆記裡有沒有對不到新資料的 key（只警告不刪）。
   - `python data/scrape_tactics_tools.py --set 19`（補充）：英雄方形頭像只有這裡有；直接寫成 `champions_raw.json`。
     兩邊的差別：Akali 有兩個版本，tactics.tools 分成兩筆、MetaTFT 只有一筆；哪幾隻要解鎖，以 MetaTFT 的 `unlockable` 為準（有條件文字不代表要解鎖）。
   Community Dragon 會把要解鎖的 7 費標成 5 費，費用以 tactics.tools 為準。
1. 重新下載最新的 cdragon 資料轉存（`en_us.json`/`zh_tw.json`，檔案很大，用完
   記得刪掉，不要進 git）：
   ```bash
   curl -s -o data/cdragon_en_us.json "https://raw.communitydragon.org/latest/cdragon/tft/en_us.json" -A "Mozilla/5.0"
   curl -s -o data/cdragon_zh_tw.json "https://raw.communitydragon.org/latest/cdragon/tft/zh_tw.json" -A "Mozilla/5.0"
   ```
   新季只在 PBE 時，網址的 `latest` 改成 `pbe`。腳本找不到該季會直接停下來，列出現有哪幾季。
2. 依序跑這個資料夾裡對應的腳本重新產生 `*.final.json`（champions/items/augments/traits）。
   **裝備例外（Set 19 起）**：`items.final.json` 由 `data/build_items.py` 從根目錄 `../遊戲資料/` 產生（先在 Z:	ft 跑 `python 遊戲資料/update.py --set <N> --line pbe`）。
3. 用 `data/update_all_data_in_index.py`（或個別的 `update_augments_in_index.py`）
   把新的 `*.final.json` 灌回 `js/data-generated.js` 裡的 `const CHAMPIONS/ITEMS/AUGMENTS/TRAITS = [...]`。
4. 少數強化 Riot 官方美術還沒釋出（`icon` 欄位是 `missing-tX`），要找的話去
   DataTFT 的 `https://static.datatft.com/images/hex2/<ApiName>_<tier>_.png`
   碰運氣，通常會有比較能用的示意圖；真的找不到就留給程式的文字色塊 fallback。

這個資料夾另外放筆記本的資料檔（`notebook-state.json`、`strategy-state.json`、`comp-links.json`），怎麼存、怎麼載入看 `../js/state.js` 開頭的說明。
