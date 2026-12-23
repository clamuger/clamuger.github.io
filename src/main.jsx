import { maps, mapRows } from "./maps.js";
import { loadItems, version } from "./ventures.js";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { defaultBasis, fmt, jobs, profit, rank, refresh } from "./market.js";
import "./style.css";
const columns = Object.entries({
  name: "物品",
  qty: "採集量",
  volume: "日均銷量",
  avg: "全服平均價格",
  low: "最低在售價",
  last: "最近成交價",
  profit: "單次收益",
});
const key = (j) => "retainer-v2-" + version + j;
function cached(j) {
  try {
    return JSON.parse(localStorage.getItem(key(j))) ?? null;
  } catch {
    return null;
  }
}
function ThemeSwitch() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  function choose(next) {
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try {
      localStorage.setItem("ffxiv-theme", next);
    } catch {}
  }
  return (
    <div className="themes" role="group" aria-label="顯示模式">
      {["dark", "light"].map((mode) => (
        <button
          key={mode}
          aria-pressed={theme === mode}
          onClick={() => choose(mode)}
        >
          <span aria-hidden="true">{mode === "dark" ? "☾" : "☀"}</span>{" "}
          {mode === "dark" ? "深色" : "淺色"}
        </button>
      ))}
    </div>
  );
}

function route() {
  return (
    { "#/retainer": "retainer", "#/maps": "maps" }[location.hash] ?? "home"
  );
}
function useSorting(initial, order) {
  const [sort, setSort] = useState(initial);
  const [direction, setDirection] = useState(order);
  function changeSort(field) {
    setDirection(
      field === sort
        ? direction === "ascending"
          ? "descending"
          : "ascending"
        : field === "name"
          ? "ascending"
          : "descending",
    );
    setSort(field);
  }

  return { sort, direction, changeSort };
}
function MarketTable({ fields, rows, basis, sort, direction, changeSort }) {
  return (
    <table>
      <thead>
        <tr>
          {fields.map(([field, label]) => (
            <th
              key={field}
              scope="col"
              aria-sort={field === sort ? direction : "none"}
            >
              <button type="button" onClick={() => changeSort(field)}>
                {label}{" "}
                <span aria-hidden="true">
                  {field !== sort ? "↕" : direction === "ascending" ? "↑" : "↓"}
                </span>
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td title={r.failed ? "查價失敗" : undefined}>{r.name}</td>
            {fields.slice(1).map(([field]) => (
              <td key={field}>
                {fmt(field === "profit" ? profit(r, basis) : r[field])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
const mapFields = columns.filter(
  ([field]) => field !== "qty" && field !== "profit",
);
const mapKey = "treasure-maps-v1";
function readMaps() {
  try {
    const entry = JSON.parse(localStorage.getItem(mapKey));
    if (
      Array.isArray(entry?.rows) &&
      entry.rows.every((r) => Number.isInteger(r?.id)) &&
      Number.isFinite(Date.parse(entry.time))
    )
      return entry;
  } catch {}
  return null;
}
// Reuse a pending request if the user leaves and returns before it settles.
let pendingMaps;
function fetchMaps() {
  pendingMaps ??= refresh(maps, undefined, { allowMissing: true })
    .then((rows) => {
      const entry = { rows, time: new Date().toISOString() };
      try {
        localStorage.setItem(mapKey, JSON.stringify(entry));
        return { entry, warning: "" };
      } catch {
        return { entry, warning: "已更新，本機快取無法儲存。" };
      }
    })
    .finally(() => {
      pendingMaps = undefined;
    });
  return pendingMaps;
}

function TreasureMaps({ now }) {
  const [entry, setEntry] = useState(readMaps);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const sorting = useSorting("name", "ascending");
  const rows = rank(
    mapRows(entry?.rows),
    null,
    "",
    "",
    sorting.sort,
    sorting.direction,
  );
  const search = React.useCallback(async () => {
    setStatus("搜尋中…");
    setError("");
    try {
      const { entry, warning } = await fetchMaps();
      setEntry(entry);
      setError(warning);
    } catch (e) {
      setError("搜尋失敗，請按「搜尋」重試。" + e.message);
    } finally {
      setStatus("");
    }
  }, []);
  React.useEffect(() => {
    void search();
  }, [search]);
  return (
    <>
      <h1>藏寶圖</h1>
      <p>繁中服全服市場 · 陳舊的地圖 G1～G18</p>
      <div className="controls">
        <button className="search-button" disabled={!!status} onClick={search}>
          {status || "搜尋"}
        </button>
        <span aria-live="polite">
          {entry
            ? "更新時間：" + new Date(entry.time).toLocaleString()
            : status
              ? "正在取得最新行情"
              : "尚無行情"}
        </span>
      </div>
      {!status && entry && now - Date.parse(entry.time) > 3600000 && (
        <strong>快取已超過 1 小時，請手動更新。</strong>
      )}
      {error && <p role="alert">{error}</p>}
      {rows.some((r) => r.failed) && (
        <p role="alert">部分地圖查無行情，已用 — 標示。</p>
      )}
      <div
        className="table maps"
        tabIndex={0}
        role="region"
        aria-label="藏寶圖行情"
      >
        <MarketTable rows={rows} fields={mapFields} {...sorting} />
      </div>
    </>
  );
}
function App() {
  const [job, J] = useState(jobs[0]),
    [basis, B] = useState(defaultBasis),
    [min, M] = useState("50"),
    [max, X] = useState(""),
    [busy, U] = useState(false),
    [error, E] = useState(""),
    [cache, C] = useState(() =>
      Object.fromEntries(jobs.map((j) => [j, cached(j)])),
    );
  const [page, P] = useState(route);
  const sorting = useSorting("profit", "descending");
  const { sort, direction } = sorting;
  const current = cache[job];
  const [status, setStatus] = useState("");
  const [now, tick] = useState(Date.now);
  React.useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    const sync = () => P(route());
    window.addEventListener("hashchange", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", sync);
    };
  }, []);
  const failed = current?.rows.filter((x) => x.failed).length;
  const rows = rank(current?.rows ?? [], basis, min, max, sort, direction);
  async function update() {
    U(true);
    E("");
    try {
      setStatus("載入任務資料…");
      const items = (await loadItems()).filter((x) => x.job === job);
      const rows = await refresh(items, setStatus);
      const entry = { rows, time: new Date().toISOString() };
      C((c) => ({ ...c, [job]: entry }));
      try {
        localStorage.setItem(key(job), JSON.stringify(entry));
      } catch {
        E("更新成功，但無法寫入本機快取");
      }
    } catch (e) {
      E("更新失敗，既有資料未變更。" + e.message);
    } finally {
      U(false);
    }
  }
  function nav(p) {
    location.hash = "/" + p;
    P(p);
  }
  return (
    <div className="layout">
      <aside>
        <h2>
          Clamuger’s
          <br />
          FFXIV Tools
        </h2>
        <button onClick={() => nav("home")}>工具箱首頁</button>
        <button onClick={() => nav("retainer")}>雇員最佳解</button>
        <button onClick={() => nav("maps")}>藏寶圖</button>
      </aside>
      <main>
        <ThemeSwitch />
        {page === "home" ? (
          <>
            <h1>FFXIV 工具箱</h1>
            <p>比較四種雇員任務的繁中服收益與銷量。</p>
            <button onClick={() => nav("retainer")}>雇員最佳解 →</button>
            <p>查看 G1～G18 藏寶圖的繁中服行情。</p>
            <button onClick={() => nav("maps")}>藏寶圖 →</button>
          </>
        ) : page === "maps" ? (
          <TreasureMaps now={now} />
        ) : (
          <>
            <h1>雇員最佳解</h1>
            <p>
              繁中服全服市場 · NQ 普通品質 · 最大採集量 × 選定單價（未扣稅）
            </p>
            <div className="controls">
              {jobs.map((j) => (
                <button
                  key={j}
                  disabled={busy}
                  aria-pressed={j === job}
                  onClick={() => {
                    J(j);
                    E("");
                  }}
                >
                  {j}
                </button>
              ))}
            </div>
            <div className="controls">
              <label>
                計價基準{" "}
                <select value={basis} onChange={(e) => B(e.target.value)}>
                  <option value="avg">全服平均價格</option>
                  <option value="low">最低在售價</option>
                  <option value="last">最近成交價</option>
                </select>
              </label>
              <label>
                日均銷量下限{" "}
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={min}
                  onChange={(e) => M(e.target.value)}
                />
              </label>
              <label>
                上限{" "}
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={max}
                  onChange={(e) => X(e.target.value)}
                />
              </label>
              <button
                className="search-button"
                disabled={busy}
                onClick={update}
              >
                {busy ? status : "搜尋"}
              </button>
            </div>
            <p aria-live="polite">
              {current
                ? "更新時間：" + new Date(current.time).toLocaleString()
                : "尚無已驗證市場資料"}
            </p>{" "}
            {current && now - Date.parse(current.time) > 3600000 && (
              <strong>快取已超過 1 小時，請手動更新。</strong>
            )}
            {failed > 0 && (
              <p role="alert">{failed} 項查價失敗，無法取得行情。</p>
            )}
            {Number(min) > Number(max) && max !== "" && (
              <p role="alert">上限不可低於下限</p>
            )}
            {error && <p role="alert">{error}</p>}
            <div className="table">
              <MarketTable
                rows={rows}
                fields={columns}
                basis={basis}
                {...sorting}
              />
              {!current ? (
                <section>
                  <h3>更新{job}行情</h3>
                  按「搜尋」查詢全服價格。首次使用會從 GitHub 讀取約 18 MB
                  的繁中資料，之後優先使用本機快取。
                </section>
              ) : (
                !rows.length && <section>沒有符合銷量條件的物品。</section>
              )}
            </div>
          </>
        )}
        <footer>
          <p>
            — 表示缺少資料。數字四捨五入至整數，計算、篩選及排序使用原始數值。
          </p>
          <a href="https://github.com/thewakingsands/ffxiv-datamining-tc">
            繁中遊戲資料
          </a>{" "}
          · © SQUARE ENIX CO., LTD. All Rights Reserved.
          <br />
          市場資料：<a href="https://universalis.app/">Universalis</a> ·
          靈感來源：
          <a href="https://beherw.github.io/FFXIV_Market/">
            FFXIV Market by beherw
          </a>{" "}
          · 非官方獨立工具
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
