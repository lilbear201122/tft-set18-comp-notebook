# TFT 陣容筆記本（Set 19）

記陣容、照遊戲版本管理、分級，附策略紀錄、機制、英雄筆記。純靜態網頁＋一支小伺服器存檔。

## 跑起來

```
python server.py            # 開 http://127.0.0.1:8000
```

只用 Python 標準函式庫，不用裝套件。存檔在 `data/`（`notebook-state.json` 陣容與分級、`strategy-state.json` 策略紀錄、`unit-notes.json` 英雄筆記），每次寫入前在 `data/history/` 留快照。

Docker：

```
docker build -t tft-notebook .
docker run -d -p 8000:8000 -v tft-notebook-data:/data tft-notebook
```

**`/data` 一定要掛持久磁碟**，很多免費容器重啟會清空硬碟，沒掛的話存檔會不見。

## 存檔 API

`GET /api/store/<notebook|strategy|unitnotes>` → `{"rev", "data"}`（還沒有檔案回 404）；
`POST` 同網址，body `{"rev": 載入時的 rev, "data": {...}}`，rev 對不上回 409（別處改過，不覆蓋）。
要換成資料庫存，只要照這兩支 API 做，網頁不用改。

沒開伺服器（直接雙擊 html）也能用，但只存在那個瀏覽器裡。頁面上有「匯出／匯入」可以備份。

## 注意

- 這是從原作者的筆記本匯出的副本（`tools/export_friend.py` 產生），程式會整份覆蓋更新；你的存檔在 `data/`，更新不會動到。
- 伺服器沒有登入。放上網就是任何知道網址的人都能讀寫，需要的話前面自己加一層驗證。
- 遊戲資料、中文說明是暫譯，改版時由原作者更新後再匯出一次。
