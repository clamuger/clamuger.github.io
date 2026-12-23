# Clamuger’s FFXIV Tools

[雇員最佳解](https://clamuger.github.io/#/retainer) 預設以繁中服全區 NQ 最近成交價乘上單次最大取得量，亦可改用最低在售價或全服平均價格。不計稅與時間成本。日均銷量下限預設為 50，可設為 0 或清空。日均銷量採 Universalis 的件數，缺值顯示「—」，不補零。

## 資料與使用範圍

- 使用者按「搜尋」時，瀏覽器讀取 [繁中資料固定版本](https://github.com/thewakingsands/ffxiv-datamining-tc/tree/8adc04cbe4eb469017025a80d9a439451805523d) 的 Item、RetainerTask 和 RetainerTaskNormal。首次約 18 MB，以 SHA-256 檢查後才解析，僅快取必要欄位。上游未列明再散布授權，本專案沒有取得額外授權，不打包或鏡像遊戲資料。遊戲權利歸 SQUARE ENIX 所有。
- 排除隨機、空任務與空物品，取五階數量最大值。戰鬥 168、採礦 267、園藝 406、捕魚 130。以 [國際版](https://github.com/xivapi/ffxiv-datamining/tree/5d45773d35a859bf2ea25c20616554cb508bc5ae/csv/en) 核對時以繁中服版本為準。更新版本須重驗欄位、雜湊、數量和使用條款。
- [Universalis 原始碼](https://github.com/Universalis-FFXIV/Universalis/tree/4f0c08cf4517f9b649cc2762dad56d10893f4643/src) 的 TraditionalChineseServers、WorldDcRegion 及 AggregatedMarketBoardDataController 定義區域與聚合欄位。每次先確認陸行鳥所屬繁中服，再每批最多 50 筆讀取 aggregated 的 nq 下各 region 欄位。均價為成交總額除以件數。時間戳記是本站查詢時間，行情取決於社群上傳，超過一小時標示過期。
- [Universalis](https://universalis.app/) 提供行情。[FFXIV Market](https://beherw.github.io/FFXIV_Market/) 提供靈感。本站獨立實作。

## 開發與發布

使用 Node.js 22 以上。執行 `npm ci`、`npm run dev`。修改 src 下原始碼，執行 `npm test` 和 `npm run build`。另以 `node scripts/verify.mjs` 實測完整任務資料與四項市場樣本，需要連線 GitHub 和 Universalis。

GitHub Pages 從 main 根目錄發布。將建置產生的 index.html 和 site/ 一起提交。GitHub Actions 會重新建置、驗證市場串接，並在 main 比對公開網站 HTML、JS 與 CSS。
