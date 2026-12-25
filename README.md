# Clamuger’s FFXIV Tools

[雇員最佳解](https://clamuger.github.io/#/retainer) 預設以繁中服全區 NQ 最近成交價乘上單次最大取得量，亦可改用最低在售價。不計稅與時間成本。表頭以金色標記計價基準。價差篩選預設留空，填入後只顯示最低在售價與最近成交價的絕對差額小於或等於指定 Gil 數的物品，任一價格缺失時排除。碎晶與水晶預設顯示，僅採礦和園藝可切換顯示，晶簇不受影響。日均銷量下限預設為 500，可設為 0 或清空。日均銷量採 Universalis 的件數，缺值顯示「—」，不補零。

## 資料與使用範圍

- 進入雇員頁、切換職業或按「搜尋」時，瀏覽器讀取 [繁中資料固定版本](https://github.com/thewakingsands/ffxiv-datamining-tc/tree/8adc04cbe4eb469017025a80d9a439451805523d) 的 Item、RetainerTask 和 RetainerTaskNormal。首次約 18 MB，以 SHA-256 檢查後才解析，僅快取必要欄位。上游未列明再散布授權，本專案沒有取得額外授權，不打包或鏡像遊戲資料。遊戲權利歸 SQUARE ENIX 所有。
- 排除隨機、空任務與空物品，取五階數量最大值。戰鬥 168、採礦 267、園藝 406、捕魚 130。以 [國際版](https://github.com/xivapi/ffxiv-datamining/tree/5d45773d35a859bf2ea25c20616554cb508bc5ae/csv/en) 核對時以繁中服版本為準。更新版本須重驗欄位、雜湊、數量和使用條款。
- [Universalis 原始碼](https://github.com/Universalis-FFXIV/Universalis/tree/4f0c08cf4517f9b649cc2762dad56d10893f4643/src) 的 TraditionalChineseServers、WorldDcRegion 及 AggregatedMarketBoardDataController 定義區域與聚合欄位。每次先確認陸行鳥所屬繁中服，再每批最多 50 筆讀取 aggregated 的 nq 下各 region 欄位。各行情頁僅保留日均銷量、最低在售價與最近成交價，略過 API 附帶的均價。時間戳記是本站查詢時間，行情取決於社群上傳，超過一小時標示過期。
- [Universalis](https://universalis.app/) 提供行情。[FFXIV Market](https://beherw.github.io/FFXIV_Market/) 提供靈感。本站獨立實作。

## 開發與發布

使用 Node.js 22 以上。執行 `npm ci`、`npm run dev`。修改 src 下原始碼，執行 `npm test` 和 `npm run build`。另以 `node scripts/verify.mjs` 實測完整任務資料與四項市場樣本，需要連線 GitHub 和 Universalis。

GitHub Pages 從 main 根目錄發布。將建置產生的 index.html 和 site/ 一起提交。GitHub Actions 會重新建置、驗證市場串接，並在 main 比對公開網站 HTML、JS 與 CSS。

## [藏寶圖](https://clamuger.github.io/#/maps)

每次進入或重整時先顯示快取，再自動查詢繁中服全區 NQ 行情。查詢中切回會沿用同一請求。按「更新」可重新查價，並保留目前排序。預設按原始日均銷量降冪排列，同值依 G 編號升冪，缺值置底，保留零銷量和缺值，沒有雇員銷量門檻。手機可左右滑動表格。

物品 ID 見 [src/maps.js](src/maps.js)。CI 逐級核對固定版 Item.csv 的名稱及 ID，並檢查 Universalis 聚合回應。部署後以瀏覽器比對 18 列實際回應及顯示值。行情由社群上傳，查詢時間不代表各伺服器最後更新時間。

## [製作巨集](https://clamuger.github.io/#/craft)

一般配方搜尋、手動輸入和限時求解。開發前請讀 [公式、資料來源、授權及驗證案例](CRAFTING.md)。
