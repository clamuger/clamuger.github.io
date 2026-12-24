# Clamuger's FFXIV Tools

全站僅使用深色模式。

## V1: 雇員最佳解
- React + Vite, GitHub Pages, independent implementation.
- Four tabs: 戰鬥、採礦、園藝、捕魚. All levels; maximum venture quantity.
- Traditional Chinese regional market; no Titan-only columns.
- Columns: item name, quantity, daily sales, regional average price, minimum listing, recent purchase, revenue per venture.
- Revenue = quantity × selected price (default recent purchase); sort descending, tie-break daily sales. Allow volume sorting and min/max volume filters (default minimum 50).
- Auto refresh on entry and profession change, manual search and plain name copy per row; per-profession cache; show timestamp and stale/error state; distinguish missing from zero.
- Validate Universalis field semantics and region identifier before production. Validate independently sourced game data and reuse terms before publishing.
- No tax/time weighting. No invented market or quantity data.
- Credit inspiration: https://beherw.github.io/FFXIV_Market/ ; market source https://universalis.app/.
- Other tools are future scope.

## 藏寶圖 (#/maps)
- Home and primary navigation link to G1–G18, sorted by raw daily volume descending, grade ascending on ties, missing last.
- Keep all 18 rows with automatic refresh on entry, manual 更新 button, shared in-flight request and independent cache. No venture filters.
- Sortable item, regional daily volume, mean sale, lowest listing and latest sale columns. Missing values are displayed as —.

## 待辦

- [ ] 幣值轉換
