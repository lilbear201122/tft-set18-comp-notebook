# 改版時怎麼更新資料

所有玩法資料來自 [Community Dragon](https://www.communitydragon.org/)（Riot 官方
資料的社群鏡像），美術資源找不到的部分則補抓自 MetaTFT / DataTFT。大致流程：

1. 重新下載最新的 cdragon 資料轉存（`en_us.json`/`zh_tw.json`，檔案很大，用完
   記得刪掉，不要進 git）：
   ```bash
   curl -s -o data/cdragon_en_us.json "https://raw.communitydragon.org/latest/cdragon/tft/en_us.json" -A "Mozilla/5.0"
   curl -s -o data/cdragon_zh_tw.json "https://raw.communitydragon.org/latest/cdragon/tft/zh_tw.json" -A "Mozilla/5.0"
   ```
2. 依序跑這個資料夾裡對應的腳本重新產生 `*.final.json`（champions/items/augments/traits）。
3. 用 `data/update_all_data_in_index.py`（或個別的 `update_augments_in_index.py`）
   把新的 `*.final.json` 灌回 `js/data.js` 裡的 `const CHAMPIONS/ITEMS/AUGMENTS/TRAITS = [...]`。
4. 少數強化 Riot 官方美術還沒釋出（`icon` 欄位是 `missing-tX`），要找的話去
   DataTFT 的 `https://static.datatft.com/images/hex2/<ApiName>_<tier>_.png`
   碰運氣，通常會有比較能用的示意圖；真的找不到就留給程式的文字色塊 fallback。

這個資料夾另外放筆記本的資料檔（`notebook-state.json`、`strategy-state.json`、`comp-links.json`），怎麼存、怎麼載入看 `../js/state.js` 開頭的說明。
