# Clamuger’s FFXIV Tools

## 宇宙探索預報

開啟 `/cosmic` 預設顯示行星法恩娜烹調師。時間軸、任務庫與提醒只包含高難＋任務鏈。接取時間及提醒以首關為準，金牌才會開啟後續階段。法恩娜票據依銅、銀、金分列，整鏈排序依全金牌票據比較。渴望灣不發法恩娜票據。

「宇宙工具升級」獨立列出 A、EX、EX+（亦可選較低等級），以相同固定繁中資料計算各評價研究點數。另校驗 WKSCosmoToolDataAmount 的累計需求與階段上限。設定目前已取得工具階段與累計資料後，依 I 至 V 可補足下一階段缺口的點數總和排序，排除無缺口貢獻任務；可切換本關或包含前置金牌、手動填入總耗時及成功率估算每分鐘收益。未填耗時不估算，未填成功率按 100% 試算。基本任務為遊戲隨機候選，前置及時段仍需實際確認；工具階段不等同 A 級角色解鎖。研究設定依瀏覽器伺服器及職業保存，依完成工具數估算研究加成。

首次讀取固定版五張 WKS 表並驗證 SHA-256，原始表不隨網站散布。審核資料用的 WeatherRate 為 169、171。緊急天氣可手動登錄，對應伺服器與星球的天氣限定預報扣除 20 分鐘。提醒只涵蓋目前星球，不受畫面職業篩選影響，音效與桌面通知需瀏覽器允許並保持工具箱開啟。

建置後以 `node scripts/check-cosmic.mjs` 使用 Chrome 驗證。設 `COSMIC_CSV` 指向含原始 CSV 的目錄可離線測試。

[雇員最佳解](https://clamuger.github.io/retainer) 預設以繁中服全區 NQ 最近成交價乘上單次最大取得量，亦可改用最低在售價。不計稅與時間成本。表頭以金色標記計價基準。價差篩選預設留空，填入後只顯示最低在售價與最近成交價的絕對差額小於或等於指定 Gil 數的物品，任一價格缺失時排除。碎晶與水晶預設顯示，僅採礦和園藝可切換顯示，晶簇不受影響。日均銷量下限預設為 500，可設為 0 或清空。日均銷量採 Universalis 的件數，缺值顯示「—」，不補零。

## 資料與使用範圍

- 進入雇員頁、切換職業或按「搜尋」時，瀏覽器讀取 [繁中資料固定版本](https://github.com/thewakingsands/ffxiv-datamining-tc/tree/8adc04cbe4eb469017025a80d9a439451805523d) 的 Item、RetainerTask 和 RetainerTaskNormal。首次約 18 MB，以 SHA-256 檢查後才解析，僅快取必要欄位。上游未列明再散布授權，本專案沒有取得額外授權，不打包或鏡像遊戲資料。遊戲權利歸 SQUARE ENIX 所有。
- 排除隨機、空任務與空物品，取五階數量最大值。戰鬥 168、採礦 267、園藝 406、捕魚 130。以 [國際版](https://github.com/xivapi/ffxiv-datamining/tree/5d45773d35a859bf2ea25c20616554cb508bc5ae/csv/en) 核對時以繁中服版本為準。更新版本須重驗欄位、雜湊、數量和使用條款。
- [Universalis 原始碼](https://github.com/Universalis-FFXIV/Universalis/tree/4f0c08cf4517f9b649cc2762dad56d10893f4643/src) 的 TraditionalChineseServers、WorldDcRegion 及 AggregatedMarketBoardDataController 定義區域與聚合欄位。每次先確認陸行鳥所屬繁中服，再每批最多 50 筆讀取 aggregated 的 nq 下各 region 欄位。各行情頁僅保留日均銷量、最低在售價與最近成交價，略過 API 附帶的均價。時間戳記是本站查詢時間，行情取決於社群上傳，超過一小時標示過期。
- [Universalis](https://universalis.app/) 提供行情。[FFXIV Market](https://beherw.github.io/FFXIV_Market/) 提供靈感。本站獨立實作。

## 開發與發布

使用 Node.js 22 以上。執行 `npm ci`、`npm run dev`。修改 src 下原始碼，執行 `npm test` 和 `npm run build`。另以 `node scripts/verify.mjs` 實測完整任務資料與四項市場樣本，需要連線 GitHub 和 Universalis。

GitHub Pages 從 main 根目錄發布。推送前先同步 origin/main，將本次日期、版號與使用者可見的更新寫在 core/release-log.js 的 entries 最前面，再執行建置。請一起提交建置產生的 index.html、site/、各工具目錄的 index.html（含 cosmic/settings/ 和 eorzea-journal/） 和 version.json。GitHub Actions 會用推送前的 main 重新建置並核對版號。

網站從 v1.0.0 起算。建置以 origin/main 的 version.json 為基準，同一次推送前重建不會重複升版。一般推送 C 加一。在 src/tools.js 註冊新工具時，每個新 ID 讓 B 加一，C 歸零，改名時請保留原 ID。只有重大改版才手動將 major 加一，此時 B、C 都歸零。

工具箱和星曆手帳在開啟、回到分頁及前景每 5 分鐘檢查一次 version.json。偵測到較高版號時，使用者可以重新整理或選「稍後」關閉本次頁面的提醒。建置後可用 `node scripts/check-update.mjs` 在本機模擬新版發布。

## [藏寶圖](https://clamuger.github.io/maps)

每次進入或重整時先顯示快取，再自動查詢繁中服全區 NQ 行情。查詢中切回會沿用同一請求。按「更新」可重新查價，並保留目前排序。預設按原始日均銷量降冪排列，同值依 G 編號升冪，缺值置底，保留零銷量和缺值，沒有雇員銷量門檻。手機可左右滑動表格。

物品 ID 見 [src/maps.js](src/maps.js)。CI 逐級核對固定版 Item.csv 的名稱及 ID，並檢查 Universalis 聚合回應。部署後以瀏覽器比對 18 列實際回應及顯示值。行情由社群上傳，查詢時間不代表各伺服器最後更新時間。

## [製作巨集](https://clamuger.github.io/craft)

一般配方搜尋、手動輸入和限時求解。開發前請讀 [公式、資料來源、授權及驗證案例](CRAFTING.md)。

## [星曆手帳](https://clamuger.github.io/eorzea-journal/)

從倉庫根目錄執行 `python -m http.server 8797 --bind 127.0.0.1`，開啟 `http://127.0.0.1:8797/eorzea-journal/`。星曆與 core/ 使用原生 ES 模組，GitHub Pages 直接發布這些檔案。測試用瀏覽器與正式站的儲存空間各自獨立。

- 拖曳 ⠿ 或聚焦後按上下鍵，調整同清單、同優先度及同完成狀態的順序。陣列保留手動順序，畫面排序只作用於副本。完成的心願可手動封存，取消封存後仍為已完成。
- 任務庫只提供範本。加入時複製內容，個人項目使用獨立 UUID，source 僅記錄來源。不得在啟動時把新範本寫進既有清單。舊版清單由 migrateLegacy 一次轉換，首次讀取後使用 ffxiv.journal，舊鍵保留。
- 本機還原紀錄最多 10 份，與主資料共用瀏覽器網站儲存空間。清除網站資料前請匯出 JSON。

### 新工具如何共用儲存與時間

從 core/store.js 匯入 createStore，為每個工具指定固定且唯一的 key、initial、validate 和 migrations。migrations[0] 將無版本資料轉為第一版。新版本請在尾端追加轉換函式，保留舊轉換及測試。切勿因網站改版更換 key。讀取成功後才可寫入，遇到舊分頁衝突時保留編輯內容並提示使用者匯出。

```js
const store = createStore({
  key: 'ffxiv.favorites',
  initial: () => [],
  validate: data => Array.isArray(data) && data.every(Number.isInteger),
  migrations: [legacy => legacy]
})
const { data } = store.read()
store.write([...data, 123])
```

encode 與 decode 處理外部 JSON。snapshots 回傳可供使用者選擇的舊資料，還原時用 write 寫回。subscribe(window, listener) 監聽分頁與歷史導覽事件，有未存草稿時先暫停重讀。core/game-time.js 提供台灣時間預設值、週期編號與完成判斷。執行 npm test 檢查升級、排序與重置邊界。

## [軍票最佳變現](https://clamuger.github.io/seals)

從和雇員相同的固定繁中資料版本讀取 GCScripShopItem、GCScripShopCategory 與 Item，驗證 SHA-256 後解析軍團、最低軍銜、每個兌換成本、交易限制、NPC 收購價及圖示，不散布原始表。市場模式只查可在交易板出售的 104 種物品（排除探險幣等）。預設按最近成交價扣除估計 5% 市場稅後的 Gil／千軍票排序，可切換最低在售價與稅率；日均銷量、價差與搜尋均可篩選。預設 90,000 軍票、全部軍團與最高軍銜，請依實際情況設定。可換數量向下取整，預估收益以單一品項計算，不將剩餘軍票折現。不保證成交，區域行情也非單一伺服器價格。商店直售模式使用固定 NPC 收購價且無市場稅，包含不可在市場交易的冰河水晶等可出售物品，不受市場銷量／價差影響。

## 時尚品鑑（/fashion）

從第 465 週開始記錄 [Fashion Report XIV](https://fashionreportxiv.com/) 的提示與候選 ID。週二、五、六台灣時間 19:17 及週日 09:17 由 GitHub Actions 執行 `node scripts/fashion.mjs`，也可手動執行 Update fashion archive。只更新 fashion-data 分支的 fashion-weeks.json。首次執行前及無法連線時使用本機快取或內附歷史紀錄。主分支需允許工作流程寫入資料分支。來源是非官方介面，每次請求間隔 13 秒。時間戳、週次或完整性不符會保留舊紀錄。若無候選，沿用相同部位及提示的過去紀錄並標註來源週次。相同週次不重複累計。

物品以固定版英文表唯一名稱對照 ID，繁中名稱及職業取自繁中表 Item 與 ClassJobCategory。無法對照的名稱可能漏列。已收錄提示的中文暫譯有限。搭配以來源攻略為基礎，同部位替換、單件未染部位替換或兩件收藏金牌裝備推算，未驗證繁中服同步、特殊裝備占位、性別及種族。查價沿用全區 NQ 最低在售價，不含染色費或 NPC 價。勾選表示持有，染劑未記數量。衣櫃只保存在目前裝置的瀏覽器，不含 AI 或 Discord 整合。

建置後以 `FASHION_CSV=/path/to/tc CHROME_PATH=/path/to/chrome node scripts/check-fashion.mjs` 驗證，需固定版 Item.csv 和 ClassJobCategory.csv。


## 潛水艇開圖助手

`/submarine` 追蹤一份本機進度。預設 Lv.95、溺沒海 B、自動週期、緩衝 2 小時。首次請指定最遠主線點。以固定繁中版 SubmarineExploration、SubmarineMap、SubmarineRank、SubmarinePart 表核算等級、容量、速度、航程和基礎經驗。解鎖前置參考 [SubmarineTracker](https://github.com/Infiziert90/SubmarineTracker/blob/master/SubmarineTracker/Data/Unlocks.cs)，時間與距離參考 [SubExplPretty](https://github.com/Infiziert90/SubmarineTracker/blob/master/SubmarineTracker/SubExplPretty.cs) 和 Voyage。最後一張以南蒼茫洋 T 為終點，不預測下版海圖。

普通 1123 / 3123 可行單點優先決定 24 或 48 小時週期，再列舉同海域含必跑點的至多五站排列，經驗相同取耗時短者。耗時含固定 12 小時。改良試算只比較滿足單點時限的最少替換數，不估價格。以遊戲實際發現為準。
