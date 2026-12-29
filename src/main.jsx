import Craft from "./Craft.jsx";
import Cosmic from "./Cosmic.jsx";
import { materia, grades, types, groups, toggleChoice, materiaRows, salesHeat } from "./materia.js";
import { maps, mapRows } from "./maps.js";
import { loadItems, version } from "./ventures.js";
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { isShardOrCrystal, defaultBasis, fmt, jobs, profit, rank, refresh } from "./market.js";
import "./style.css";
const columns = Object.entries({
  name: "物品",
  qty: "採集量",
  volume: "日均銷量",
  low: "最低在售價",
  last: "最近成交價",
  profit: "單次收益",
});
const key = (j) => "retainer-v3-" + version + j;
function cached(j) {
  try {
    return JSON.parse(localStorage.getItem(key(j))) ?? null;
  } catch {
    return null;
  }
}
function route() {
  return (
    { "#/cosmic/settings": "cosmicSettings", "#/cosmic": "cosmic", "#/craft": "craft", "#/retainer": "retainer", "#/maps": "maps", "#/materia": "materia" }[location.hash] ?? "home"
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
function CopyName({ name }) {
  const [feedback, setFeedback] = useState("");
  const timer = React.useRef();
  React.useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(name);
      setFeedback("已複製");
    } catch {
      setFeedback("複製失敗，請手動複製");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback(""), 2500);
  }
  return (
    <>
      <span className="item-name">{name}</span>
      <button type="button" className="copy" onClick={copy} aria-live="polite">
        {feedback || "複製"}
      </button>
    </>
  );
}
function ItemIcon({ icon, lazy }) {
  const [failed, setFailed] = useState(false);
  const id = String(icon).padStart(6, "0");
  const path = id.slice(0, -3) + "000/" + id + "_hr1.png";
  return (
    <span className="item-icon" aria-hidden="true">
      {!failed && (
        <img
          loading={lazy ? "lazy" : "eager"} width="28" height="28" alt=""
          src={"https://xivapi.com/i/" + path}
          decoding="async" referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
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
              className={field === basis ? "price-basis" : undefined}
              aria-sort={field === sort ? direction : "none"}
            >
              <button type="button" onClick={() => changeSort(field)}>
                {field === basis && <span className="basis-tag" aria-hidden="true">計價</span>}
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
            <td title={r.failed ? "查價失敗" : undefined}>
              {r.icon > 0 && <ItemIcon key={r.icon} icon={r.icon} lazy={!!basis} />}
              {fields === columns || r.grade ? (
                <CopyName key={r.name} name={r.name} />
              ) : (
                r.name
              )}
            </td>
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
const boards = {
  maps: { key: "treasure-maps-v1", items: maps, title: "藏寶圖", subtitle: "陳舊的地圖 G1～G18" },
  materia: { key: "materia-v2", items: materia, title: "魔晶石", subtitle: "戰鬥、能工巧匠與大地採集 · 壹型～拾貳型" },
};
function readBoard(key) {
  try {
    const entry = JSON.parse(localStorage.getItem(key));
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
const pendingBoards = new Map();
function fetchBoard({ key, items }) {
  if (pendingBoards.has(key)) return pendingBoards.get(key);
  const request = refresh(items, undefined, { allowMissing: true })
    .then((rows) => {
      const entry = { rows, time: new Date().toISOString() };
      try {
        localStorage.setItem(key, JSON.stringify(entry));
        return { entry, warning: "" };
      } catch {
        return { entry, warning: "已更新，本機快取無法儲存。" };
      }
    })
    .finally(() => {
      pendingBoards.delete(key);
    });
  pendingBoards.set(key, request);
  return request;
}

const gradeNumbers = grades.map((_, index) => index + 1);
function FilterButtons({ label, options, selected, onChange }) {
  return (
    <div className="filter-row" role="group" aria-label={label}>
      <span>{label}</span>
      <button aria-pressed={!selected.length} onClick={() => onChange([])}>全部</button>
      {options.map((value) => (
        <button key={value} aria-pressed={selected.includes(value)}
          title={typeof value === "number" ? grades[value - 1] + "型" : undefined}
          onClick={() => onChange((prev) => toggleChoice(prev, value, options.length))}>
          {value}
        </button>
      ))}
    </div>
  );
}

function RadioGroup({ label, options, value, onChange }) {
  const name = React.useId();
  return (
    <div className="materia-radio" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      {options.map(([key, text]) => (
        <label key={key}>
          <input type="radio" name={name} checked={value === key} onChange={() => onChange(key)} />
          {text}
        </label>
      ))}
    </div>
  );
}
const scopes = [{ label: "全部", values: types }, ...groups];
const grids = [
  ["戰鬥", groups[0].values],
  ["製作／採集", [...groups[1].values, ...groups[2].values]],
];
const dailySales = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 2 });
function formatSales(value) {
  if (!Number.isFinite(value)) return "—";
  return value > 0 && value < 0.01 ? "<0.01" : dailySales.format(value);
}
function MateriaTables({ rows, metric }) {
  const cells = new Map(rows.map(row => [row.prefix + row.grade, row]));
  const peak = Math.max(0, ...rows.map(row => Number.isFinite(row.volume) ? row.volume : 0));
  return (
    <>
      <div className="sales-scale">
        日均銷量（顆）越高，底色越紅
        {peak > 0 && <> 0 <i aria-hidden="true" /> {formatSales(peak)}</>}
      </div>
      <div className="materia-grids">
        {grids.map(([label, prefixes]) => (
          <div key={label}>
            <h2>{label}</h2>
            <div className="table" role="region" aria-label={label + "魔晶石行情"} tabIndex={0}>
              <table aria-label={label + (metric === "low" ? "最低在售價" : "最近成交價")}>
                <thead>
                  <tr>
                    <th scope="col">型號</th>
                    {prefixes.map(prefix => <th scope="col" key={prefix}>{prefix}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {gradeNumbers.map(grade => (
                    <tr key={grade}>
                      <th scope="row">{grade} 型</th>
                      {prefixes.map(prefix => {
                        const row = cells.get(prefix + grade);
                        const detail = `${row.name} · 最低在售價 ${fmt(row.low)} · 最近成交價 ${fmt(row.last)} · 日均銷量 ${formatSales(row.volume)}`;
                        return (
                          <td key={row.id} title={detail} aria-label={detail}
                            style={{ "--heat": salesHeat(row.volume, peak) }}>
                            {fmt(row[metric])}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

function MarketBoard({ now, board }) {
  const isMateria = board === boards.materia;
  const [grid, setGrid] = useState(false);
  const [metric, setMetric] = useState("low");
  const [scope, setScope] = useState(0);
  const scopeTypes = scopes[scope].values;
  const [selectedTypes, setTypes] = useState([]);
  const [selectedGrades, setGrades] = useState([]);
  const tableRef = React.useRef(null);
  React.useLayoutEffect(() => {
    if (tableRef.current && isMateria) tableRef.current.scrollTop = 0;
  }, [isMateria, scope, selectedTypes, selectedGrades]);
  const [entry, setEntry] = useState(() => readBoard(board.key));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const sorting = useSorting(isMateria ? "grade" : "volume", "descending");
  // mapRows restores grade order before the stable sort, including tied and missing values.
  const rows = grid ? materiaRows(entry?.rows) : rank(
    isMateria ? materiaRows(entry?.rows, selectedTypes.length ? selectedTypes : scopeTypes, selectedGrades) : mapRows(entry?.rows),
    null,
    "",
    "",
    sorting.sort,
    sorting.direction,
  );
  const updateBoard = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { entry, warning } = await fetchBoard(board);
      setEntry(entry);
      setError(warning);
    } catch (e) {
      setError("行情更新失敗。" + e.message);
    } finally {
      setLoading(false);
    }
  }, [board]);
  React.useEffect(() => {
    void updateBoard();
  }, [updateBoard]);
  return (
    <>
      {!isMateria && (
        <>
          <h1>{board.title}</h1>
          <p>繁中服全服市場 · {board.subtitle}</p>
        </>
      )}
      <div className={isMateria ? "controls materia-tools" : "controls"}>
        {isMateria && (
          <>
            <h1>{board.title}</h1>
            <span>繁中服全服 · {rows.length} 項</span>
          </>
        )}
        <button
          type="button"
          className="search-button"
          disabled={loading}
          onClick={updateBoard}
        >
          更新
        </button>
        <span aria-live="polite">
          {entry && "更新時間：" + new Date(entry.time).toLocaleString()}
          {loading && (entry ? " · 更新中…" : "正在取得最新行情")}
        </span>
      </div>
      {isMateria && (
        <div className="materia-options">
          <RadioGroup label="顯示方式" options={[[false, "清單"], [true, "表格"]]}
            value={grid} onChange={setGrid} />
          {grid ? (
            <RadioGroup label="價格" options={[[ "low", "最低在售"], ["last", "最近成交價"]]}
              value={metric} onChange={setMetric} />
          ) : (
            <>
              <RadioGroup label="範圍" options={scopes.map(({ label }, i) => [i, label])}
                value={scope} onChange={i => { setScope(i); setTypes([]); }} />
              <div className="filter-row">
                <button onClick={() => { setScope(0); setTypes([]); setGrades([]); }}>重設篩選</button>
                <button aria-pressed={sorting.sort === "grade"} onClick={() => sorting.changeSort("grade")}>
                  按型號 {sorting.sort !== "grade" ? "↕" : sorting.direction === "ascending" ? "↑" : "↓"}
                </button>
              </div>
            </>
          )}
        </div>
      )}
      {isMateria && !grid && (
        <div className="materia-filters">
          <FilterButtons label="型號" options={gradeNumbers} selected={selectedGrades} onChange={setGrades} />
          <FilterButtons label="種類" options={scopeTypes} selected={selectedTypes} onChange={setTypes} />
        </div>
      )}
      {!loading && entry && now - Date.parse(entry.time) > 3600000 && (
        <strong>快取已超過 1 小時。</strong>
      )}
      {error && <p role="alert">{error}</p>}
      {rows.some((r) => r.failed) && (
        <p role="alert">部分{board.title}查無行情，已用 — 標示。</p>
      )}
      {grid ? <MateriaTables rows={rows} metric={metric} /> : <div
        ref={tableRef}
        className={isMateria ? "table maps materia-table" : "table maps"}
        tabIndex={0}
        role="region"
        aria-label={board.title + "行情"}
      >
        <MarketTable rows={rows} fields={mapFields} {...sorting} />
      </div>}
    </>
  );
}
let catalog;
function getCatalog() {
  catalog ??= loadItems().catch((error) => {
    catalog = undefined;
    throw error;
  });
  return catalog;
}
function App() {
  const [job, J] = useState(jobs[0]),
    [basis, B] = useState(defaultBasis),
    [min, M] = useState("500"),
    [max, X] = useState(""),
    [showCrystals, setShowCrystals] = useState(true),
    [gap, setGap] = useState(""),
    [requests, setRequests] = useState({}),
    [cache, C] = useState(() =>
      Object.fromEntries(jobs.map((j) => [j, cached(j)])),
    );
  const [page, P] = useState(route);
  const sorting = useSorting("profit", "descending");
  const { sort, direction } = sorting;
  const canToggleCrystals = job === "採礦" || job === "園藝";
  const current = cache[job];
  const pending = React.useRef(new Set());
  const { status, error } = requests[job] ?? {};
  const busy = Boolean(status);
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
  const allRows = current?.rows ?? [];
  const rows = rank(
    !canToggleCrystals || showCrystals ? allRows : allRows.filter((item) => !isShardOrCrystal(item)),
    basis, min, max, sort, direction, gap,
  );
  const update = React.useCallback(async () => {
    if (pending.current.has(job)) return;
    pending.current.add(job);
    const report = (status, error = "") =>
      setRequests((prev) => ({ ...prev, [job]: { status, error } }));
    report("載入任務資料…");
    let warning = "";
    try {
      const items = (await getCatalog()).filter((x) => x.job === job);
      const rows = await refresh(items, report);
      const entry = { rows, time: new Date().toISOString() };
      C((prev) => ({ ...prev, [job]: entry }));
      try {
        localStorage.setItem(key(job), JSON.stringify(entry));
      } catch {
        warning = "更新成功，但無法寫入本機快取";
      }
    } catch (e) {
      warning = "更新失敗，既有資料未變更。" + e.message;
    } finally {
      pending.current.delete(job);
      report("", warning);
    }
  }, [job]);
  React.useEffect(() => {
    if (page === "retainer") void update();
  }, [page, update]);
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
        <button onClick={() => nav("materia")}>魔晶石</button>
        <button onClick={() => nav("craft")}>製作巨集 <small className="craft-beta">Beta 測試</small></button>
        <button onClick={() => nav("cosmic")}>宇宙探索預報</button>
        <button onClick={() => location.assign("/eorzea-journal/")}>星曆手帳</button>
      </aside>
      <main>
        <Cosmic active={page === "cosmic" || page === "cosmicSettings"} settings={page === "cosmicSettings"} />
        {page === "home" ? (
          <>
            <h1>FFXIV 工具箱</h1>
            <p>比較四種雇員任務的繁中服收益與銷量。</p>
            <button onClick={() => nav("retainer")}>雇員最佳解 →</button>
            <p>查看 G1～G18 藏寶圖的繁中服行情。</p>
            <button onClick={() => nav("maps")}>藏寶圖 →</button>
            <p>比較戰鬥、能工巧匠與大地採集魔晶石壹型～拾貳型的行情。</p>
            <button onClick={() => nav("materia")}>魔晶石 →</button>
            <p>輸入職業能力與配方，產生繁中製作巨集。</p>
            <button onClick={() => nav("craft")}>製作巨集 <small className="craft-beta">Beta 測試</small> →</button>
            <p>查詢星球天氣、限定任務與報酬，設定開放提醒。</p>
            <button onClick={() => nav("cosmic")}>宇宙探索預報 →</button>
            <p>安排每日與每週事項，追蹤倒數和一次性心願。</p>
            <button onClick={() => location.assign("/eorzea-journal/")}>星曆手帳 →</button>
          </>
        ) : (page === "cosmic" || page === "cosmicSettings") ? null : page === "craft" ? <Craft /> : boards[page] ? (
          <MarketBoard key={page} board={boards[page]} now={now} />
        ) : (
          <>
            <div className="retainer-heading"><h1>雇員最佳解</h1>
            <p>
              繁中服全服市場 · NQ 普通品質 · 最大採集量 × 選定單價（未扣稅）
            </p></div>
            <div className="controls retainer-controls">
              {jobs.map((j) => (
                <button
                  key={j}
                  aria-pressed={j === job}
                  onClick={() => {
                    J(j);
                  }}
                >
                  {j}
                </button>
              ))}
              <button type="button" className="crystal-toggle"
                disabled={!canToggleCrystals}
                title={canToggleCrystals ? undefined : "僅採礦與園藝可用"}
                onClick={() => setShowCrystals((show) => !show)}>
                {showCrystals ? "隱藏碎晶／水晶" : "顯示碎晶／水晶"}
              </button>
              {current && <span aria-live="polite">{rows.length} 項</span>}
            </div>
            <div className="controls retainer-controls">
              <label>
                計價基準{" "}
                <select value={basis} onChange={(e) => B(e.target.value)}>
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
            <div className="retainer-gap">
              <label>
                <span>最低在售價與最近成交價相差</span>
                <span className="gap-limit">
                  <input type="number" min="0" step="any" placeholder="不限"
                    aria-label="最低在售價與最近成交價的最大價差（Gil）"
                    aria-describedby="gap-help" value={gap}
                    onChange={(e) => setGap(e.target.value)} /> Gil 以內
                </span>
              </label>
              <span id="gap-help">留空不限，填 0 只看同價。設定上限後會排除缺價物品。</span>
            </div>
            <p className="retainer-status" aria-live="polite">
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
            {gap !== "" && Number(gap) < 0 && <p role="alert">價差不可為負數</p>}
            <div className="table retainer-table">
              <MarketTable
                rows={rows}
                fields={columns}
                basis={basis}
                {...sorting}
              />
              {!current ? (
                <section>
                  <h3>更新{job}行情</h3>
                  進入頁面或切換職業時自動查價。首次使用會從 GitHub 讀取約 18 MB
                  的繁中資料，之後優先使用本機快取。
                </section>
              ) : (
                !rows.length && <section>沒有符合篩選條件的物品。</section>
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
          {(page === "materia" || page === "retainer") && <>物品圖示：<a href="https://xivapi.com/">XIVAPI</a> · </>}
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
