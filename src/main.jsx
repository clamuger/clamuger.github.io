import Submarine from "./Submarine.jsx";
import Fashion from "./Fashion.jsx";
import "../core/release-log.js";
import { paths, tools } from "./tools.js";
import Craft from "./Craft.jsx";
import Cosmic from "./Cosmic.jsx";
import { materia, grades, types, groups, toggleChoice, materiaRows, salesHeat } from "./materia.js";
import { maps, mapRows } from "./maps.js";
import { companies, loadSealCatalog, sealRows } from "./seals.js";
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
const pages = new Map(Object.entries(paths).map(([page, path]) => [path, page]));
function route() {
  const url = new URL(location.href);
  const legacy = url.hash === "#/home" ? "home" : pages.get(url.hash.slice(1));
  const page = legacy ?? pages.get(url.pathname.replace(/\/(index\.html)?$/, "") || "/");
  if (!page) return "home";
  url.pathname = paths[page];
  if (legacy) url.hash = "";
  if (url.href !== location.href) history.replaceState(history.state, "", url);
  return page;
}
const initialPage = route();
function useSorting(initial, order) {
  const [sort, setSort] = useState(initial);
  const [direction, setDirection] = useState(order);
  function changeSort(field) {
    setDirection(
      field === sort
        ? direction === "ascending"
          ? "descending"
          : "ascending"
        : (field === "name" || field === "company")
          ? "ascending"
          : "descending",
    );
    setSort(field);
  }

  return { sort, direction, changeSort };
}
function CopyName({ name, href }) {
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
      {href ? (
        <a className="item-name" href={href} target="_blank" rel="noopener noreferrer"
          title="在灰機 Wiki 查看取得方式（簡中，另開分頁）">
          {name} <span aria-hidden="true">↗</span>
        </a>
      ) : <span className="item-name" title={name}>{name}</span>}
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
              {fields === columns || r.grade || r.seals ? (
                <CopyName key={r.name} name={r.name} />
              ) : (
                r.name
              )}
            </td>
            {fields.slice(1).map(([field]) => (
              <td key={field}>
                {field === "company" ? r.company : fmt(field === "profit" ? profit(r, basis) : r[field])}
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
const sealBoardKey = "gc-seals-market-v1-" + version;
const sealFields = Object.entries({
  name: "物品", per1000: "Gil／千軍票", seals: "軍票／個",
  volume: "日均銷量", low: "最低在售價", last: "最近成交價", vendor: "商店收購價",
  company: "軍團", required: "最低軍銜", quantity: "可換數量", remainder: "剩餘軍票", estimate: "預估收益",
});
function SealBoard({ now }) {
  const [items, setItems] = useState([]), [entry, setEntry] = useState(() => readBoard(sealBoardKey)),
    [loading, setLoading] = useState(true), [error, setError] = useState(""),
    [company, setCompany] = useState(""), [maxRank, setMaxRank] = useState("11"),
    [mode, setMode] = useState("market"), [basis, setBasis] = useState(defaultBasis),
    [tax, setTax] = useState(true), [budget, setBudget] = useState("90000"),
    [min, setMin] = useState(""), [max, setMax] = useState(""),
    [gap, setGap] = useState(""), [query, setQuery] = useState("");
  const sorting = useSorting("per1000", "descending");
  const update = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const catalog = await loadSealCatalog();
      setItems(catalog);
      const result = await fetchBoard({ key: sealBoardKey, items: catalog.filter(r => r.marketable) });
      setEntry(result.entry);
      setError(result.warning);
    } catch (e) { setError("更新失敗：" + e.message); }
    finally { setLoading(false); }
  }, []);
  React.useEffect(() => { void update(); }, [update]);
  const changeMode = (next) => {
    setMode(next);
    if (sorting.sort !== "per1000") sorting.changeSort("per1000");
  };
  const rows = sealRows(items, entry?.rows, { company, maxRank, mode, basis, tax, budget, min, max, gap, query, ...sorting });
  const npc = sealRows(items, [], { company, maxRank, mode: "vendor", budget })[0];
  const fields = sealFields.filter(([field]) => mode === "market" ? field !== "vendor" : !["volume","low","last"].includes(field));
  // The rank filter is intentionally numeric because rank titles vary by Grand Company.
  return <>
    <div className="retainer-heading"><h1>軍票最佳變現</h1>
      <p>繁中服全服市場 · 軍票兌換收益排行 · 普通品質（NQ）</p></div>
    <div className="controls retainer-controls">
      <button aria-pressed={mode === "market"} onClick={() => changeMode("market")}>市場轉賣</button>
      <button aria-pressed={mode === "vendor"} onClick={() => changeMode("vendor")}>商店直售</button>
      <label>軍團 <select value={company} onChange={e => setCompany(e.target.value)}>
        <option value="">全部軍團</option>
        {Object.entries(companies).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      <label>目前軍銜 <select value={maxRank} onChange={e => setMaxRank(e.target.value)}>
        {Array.from({length:11}, (_, i) => i + 1).map(r => <option key={r} value={r}>{r} 級{r === 11 ? "（最高）" : ""}</option>)}
      </select></label>
      <label>持有軍票 <input type="number" min="0" step="1" placeholder="不限" value={budget} onChange={e => setBudget(e.target.value)} /></label>
      <button className="search-button" disabled={loading} onClick={update}>{loading ? "更新中…" : "更新"}</button>
      <span aria-live="polite">{rows.length} 項</span>
    </div>
    {mode === "market" && <>
      <div className="controls retainer-controls">
        <label>計價基準 <select value={basis} onChange={e => setBasis(e.target.value)}>
          <option value="last">最近成交價</option><option value="low">最低在售價</option>
        </select></label>
        <label className="seal-tax"><input type="checkbox" checked={tax} onChange={e => setTax(e.target.checked)} /> 扣除 5% 市場稅</label>
        <label>日均銷量下限 <input type="number" min="0" step="any" placeholder="不限" value={min} onChange={e => setMin(e.target.value)} /></label>
        <label>上限 <input type="number" min="0" step="any" placeholder="不限" value={max} onChange={e => setMax(e.target.value)} /></label>
      </div>
      <div className="retainer-gap"><label>
        <span>最低在售價與最近成交價相差</span>
        <span className="gap-limit"><input type="number" min="0" step="any" placeholder="不限" aria-label="最低在售價與最近成交價的最大價差（Gil）" value={gap} onChange={e => setGap(e.target.value)} /> Gil 以內</span>
      </label><span>留空不限，填 0 只看同價；設定上限後會排除缺價物品。</span></div>
    </>}
    <div className="controls retainer-controls">
      <label>搜尋物品 <input className="seal-query" type="search" placeholder="例如黑暗物質、焦炭" value={query} onChange={e => setQuery(e.target.value)} /></label>
      {npc && <span>商店直售基準：<b>{fmt(npc.per1000)} Gil／千軍票</b>{budget !== "" && npc.estimate != null ? " · " + fmt(npc.estimate) + " Gil（整數兌換）" : ""}</span>}
    </div>
    <p className="retainer-status" aria-live="polite">{entry ? "行情更新時間：" + new Date(entry.time).toLocaleString() : "尚無市場行情"}{loading && " · 載入中…"}</p>
    {mode === "market" && entry && now - Date.parse(entry.time) > 3600000 && <strong>快取已超過 1 小時，請更新。</strong>}
    {error && <p role="alert">{error}</p>}
    {budget !== "" && (!Number.isSafeInteger(Number(budget)) || Number(budget) < 0) && <p role="alert">軍票必須是非負整數。</p>}
    {min !== "" && max !== "" && Number(min) > Number(max) && mode === "market" && <p role="alert">上限不可低於下限。</p>}
    {mode === "market" && rows.some(r => r.failed) && <p role="alert">部分物品查無行情，已用 — 標示。</p>}
    <div className="table retainer-table seal-table" role="region" aria-label="軍票最佳變現排行" tabIndex={0}>
      <MarketTable rows={rows} fields={fields} basis={mode === "market" ? basis : "vendor"} {...sorting} />
      {!rows.length && <section>{loading ? "載入繁中軍票商店與行情…" : "沒有符合篩選條件的物品。"}</section>}
    </div>
    <p>Gil／千軍票 = 選定單價 ÷ 每個物品所需軍票 × 1,000（市場模式依設定扣稅）。預估收益以全部軍票換同一物品、整數兌換計算；剩餘軍票未計入收益。市場價格與銷量為全區觀測值，不保證在你的伺服器能以該價成交。</p>
    {mode === "vendor" && <p>商店直售採遊戲資料的 NPC 收購價，不扣市場稅；部分唯一物品必須分批兌換與售出。</p>}
  </>;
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
  const [page, P] = useState(initialPage);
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
    window.addEventListener("popstate", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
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
    if (p === page) return;
    history.pushState(null, "", paths[p] + location.search);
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
        {tools.map(({ id, name, href, beta }) => (
          <button key={id} onClick={() => href ? location.assign(href) : nav(id)}>
            {name}{beta && <small className="craft-beta"> Beta 測試</small>}
          </button>
        ))}
        <release-log />
      </aside>
      <main>
        <Cosmic active={page === "cosmic" || page === "cosmicSettings"} settings={page === "cosmicSettings"} nav={nav} />
        {page === "home" ? (
          <>
            <h1>FFXIV 工具箱</h1>
            <p>比較四種雇員任務的繁中服收益與銷量。</p>
            <button onClick={() => nav("retainer")}>雇員最佳解 →</button>
            <p>比較軍票兌換物品的市場變現效率與商店直售收益。</p>
            <button onClick={() => nav("seals")}>軍票最佳變現 →</button>
            <p>依衣櫃收藏搭配時尚品鑑，查詢歷週提示與染色。</p>
            <button onClick={() => nav("fashion")}>時尚品鑑 →</button>
            <p>查看 G1～G18 藏寶圖的繁中服行情。</p>
            <button onClick={() => nav("maps")}>藏寶圖 →</button>
            <p>比較戰鬥、能工巧匠與大地採集魔晶石壹型～拾貳型的行情。</p>
            <button onClick={() => nav("materia")}>魔晶石 →</button>
            <p>輸入職業能力與配方，產生繁中製作巨集。</p>
            <button onClick={() => nav("craft")}>製作巨集 <small className="craft-beta">Beta 測試</small> →</button>
            <p>預報高難＋的開放時段，查看票據、前置任務與金牌門檻。</p>
            <button onClick={() => nav("cosmic")}>宇宙探索預報 →</button>
            <p>記錄主線開圖進度，依收船時間比較 1123 與 3123 航線。</p>
            <button onClick={() => nav("submarine")}>潛水艇開圖助手 →</button>
            <p>安排每日與每週事項，追蹤倒數和一次性心願。</p>
            <button onClick={() => location.assign("/eorzea-journal/")}>星曆手帳 →</button>
          </>
        ) : (page === "cosmic" || page === "cosmicSettings") ? null : page === "submarine" ? <Submarine now={now} /> : page === "fashion" ? <Fashion now={now} Icon={ItemIcon} Copy={CopyName} /> : page === "craft" ? <Craft /> : page === "seals" ? <SealBoard now={now} /> : boards[page] ? (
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
          <a target="_blank" rel="noopener noreferrer" href="https://github.com/thewakingsands/ffxiv-datamining-tc">
            繁中遊戲資料
          </a>{" "}
          · © SQUARE ENIX CO., LTD. All Rights Reserved.
          <br />
          市場資料：<a target="_blank" rel="noopener noreferrer" href="https://universalis.app/">Universalis</a> ·
          {(page === "fashion" || page === "materia" || page === "retainer" || page === "seals") && <>物品圖示：<a target="_blank" rel="noopener noreferrer" href="https://xivapi.com/">XIVAPI</a> · </>}
          靈感來源：
          <a target="_blank" rel="noopener noreferrer" href="https://beherw.github.io/FFXIV_Market/">
            FFXIV Market by beherw
          </a>{" "}
          · 非官方獨立工具
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
