# 繁中服製作巨集開發筆記

從 [製作巨集](https://clamuger.github.io/#/craft) 開始。輸入含食藥、專家加成的職業面板，勾選是否學會掌握。載入繁中配方後依物品名或配方編號搜尋，選定職業與配方，再填遊戲顯示的初期品質。換配方會清零初期品質。自訂時需核對四個除數和修正值，光看進展、耐久、品質無法還原技能增量。

## 資料與公式

- [繁中資料固定版本](https://github.com/thewakingsands/ffxiv-datamining-tc/tree/8adc04cbe4eb469017025a80d9a439451805523d) 由 src/ventures.js 在瀏覽器下載並核對 SHA-256。src/craft/model.js 用 Recipe[5] 連 Item[0] 取得 Item[10]，用 Recipe[3] 連 RecipeLevelTable[0]。欄位從 0 起算，更新版本要重新核對欄序、旗標和雜湊。配方等級表鍵值不能從成品裝等推定。
- 設 r 為 Recipe，l 為 RecipeLevelTable。進展、品質、耐久分別為 floor(l[4] × r[27] / 100)、floor(l[5] × r[28] / 100)、floor(l[10] × r[29] / 100)。門檻 r[31]、r[32] 不受 HQ 材料影響。初期品質依可 HQ 材料的物品等級乘數量加權，取 floor(最大品質 × r[26] / 100 × HQ 權重占比)。本站直接輸入初期品質。
- 基礎進展為 floor((作業精度 × 10 / l[6] + 2) × P)，基礎品質為 floor((加工精度 × 10 / l[7] + 35) × Q)。職業等級 ≤ l[1] 時 P、Q 分別取 l[8]/100、l[9]/100，超過時皆取 1。實作用 sim/settings.ts 的 Math.fround 順序，避免整數邊界偏差。
- 通常狀態下進展增量為 floor(基礎進展 × 效率 × (1 + 堅信 + 崇敬))，品質增量為 floor(基礎品質 × 效率 × (1 + 0.1 × 內靜層數) × (1 + 闊步 + 改革))。技能等級、耐久不足減效、連擊、增益順序與提前完工詳見 sim/sim.ts。
- 一般配方採通常狀態、固定成功技能。無法保證低品質狀態下的結果。高難度、宇宙任務特殊規則、秘笈解鎖、專家資格、收藏價值與特殊任務品質門檻需另行處理。勿將品質比例直接當成 HQ 機率。

## 驗證案例

裁縫 Lv100 雀翎巧匠襯衫，Item 47185，Recipe 37452，等級表 750。耐久 70，進展 9000 × 112% = 10080，品質 19000，初期品質上限 9500。門檻 5380／4650，除數 170／150，修正 90%／75%。剛達門檻時基礎進展 286、品質 258。無增益且耐久足夠的坯料製作增加 1029，內靜十層、改革與闊步下的比爾格的祝福增加 3870。

執行 npm test 與 npm run build。Windows 沒有 cp 時用 node node_modules/vite/bin/vite.js build src --base=/site/ --outDir=../site --emptyOutDir，再 Copy-Item site/index.html index.html。發布需一併提交 site/ 和 index.html，建置使用 LF。瀏覽器驗證搜尋 37452，測試門檻不足、初期品質上限、取消和分段複製。限時結果依硬體不同，不固定比對技能序列。遊戲內先練習製作。

## 來源與維護

- [FF14Explore 固定版本](https://github.com/papa2415/FF14Explore/tree/4783ccfdca2aa9588a68274c7cc3eaf5bf297820) 提供 src/craft 內 sim 三個檔案、solver 五個檔案、data/types.ts 及 gamedata.json 的繁中技能名稱對照。保留 src/public/licenses 的 Apache 2.0 LICENSE 和 NOTICE。上游 scripts/build-data.mjs 可參考資料轉換，任務清單僅涵蓋宇宙探索。
- [Raphael 原始碼](https://github.com/KonaeAkira/raphael-rs) 是上游模擬器與搜尋設計參考。本站 run.js 將已套用倍率的數值交給模擬器，worker.js 在背景搜尋。優先完工、最大化上限內品質、最少步數、最短等待。只在求解器回報 optimal 時標示已證明。重播每步並排除錯誤，輸出每段最多 15 行。
- 交叉比對可用 [Raphael](https://www.raphael-xiv.com/) 或 [BestCraft 中文版](https://tnze.yyyy.games/#/)（[原始碼](https://github.com/Tnze/ffxiv-best-craft)、[巴哈繁中版討論](https://forum.gamer.com.tw/Co.php?bsn=17608&sn=118237)）。使用相同能力、配方、初期品質及掌握設定後求解，匯出前先核對繁中技能名稱。

## 確保 HQ

勾選後僅輸出最差狀態仍能完工並滿品質的巨集。資料庫配方核對 Recipe[38] CanHq，自訂配方需自行確認。限一般配方、能力與初期品質輸入正確、技能已解鎖且巨集逐步執行成功。無法涵蓋延遲、斷線或增益到期。

src/craft/minimum.js 對每個技能分別保留四種狀態所能達到的最低累積品質。首步通常，通常後可為通常、高品質或最高品質，最高品質後必為低品質，高品質或低品質後回到通常。倍率依序為 1、1.5、4、0.5，於每步取整前套用。參考 [FF14Explore 的條件模擬](https://github.com/papa2415/FF14Explore/blob/4783ccfdca2aa9588a68274c7cc3eaf5bf297820/src/sim/expert.ts)。本地修改 sim/sim.ts 的品質倍率及 solver/solver.ts 的候選解評分。搜尋剪枝仍依通常狀態，可能漏掉可行解，所以未找到時不宣稱無解，找到時也不保證最短。輸出前再驗算最低品質。
