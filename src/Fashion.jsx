import React, { useEffect, useState } from "react";
import { createStore } from "../core/store.js";
import { read, version } from "./ventures.js";
import { refresh, fmt } from "./market.js";
import {
  currentWeek,
  weekView,
  start,
  date,
  slots,
  plans,
  originalPlan,
  historyOf,
  fashionText,
  gearUrl,
} from "./fashion.js";
import Acquisition from "./Acquisition.jsx";
import seed from "../fashion-weeks.json";
import "./fashion.css";

const emptyPrices = {};
const archive =
  "https://raw.githubusercontent.com/clamuger/clamuger.github.io/fashion-data/fashion-weeks.json?v=2";
const wardrobe = createStore({
  key: "fashion-closet",
  initial: () => [],
  migrations: [(x) => x],
  validate: (x) => Array.isArray(x) && x.every(Number.isSafeInteger),
});
const jobs =
  "冒險者 劍術 格鬥 斧術 槍術 弓術 幻術 咒術 木工 鍛冶 甲冑 雕金 製革 裁縫 煉金 烹飪 採礦 園藝 捕魚 騎士 武僧 戰士 龍騎士 吟遊詩人 白魔法師 黑魔法師 秘術 召喚 學者 雙劍 忍者 機工士 暗黑騎士 占星術士 武士 赤魔法師 青魔法師 絕槍戰士 舞者 鐮刀師 賢者 蝰蛇劍士 繪靈法師".split(
    " ",
  );
async function catalogFor(history) {
  const key = "fashion-items-" + version;
  let catalog = {};
  try {
    catalog = JSON.parse(localStorage.getItem(key)) || {};
  } catch {}
  if ([...history.keys()].every((id) => catalog[id])) return catalog;
  const categories = {};
  await read(
    "ClassJobCategory",
    (r) =>
      (categories[r[0]] = {
        label: r[1],
        jobs: r.slice(2, 45).flatMap((x, i) => (x === "True" ? [i] : [])),
      }),
  );
  await read("Item", (r) => {
    const id = +r[0];
    if (history.has(id) && r[10])
      catalog[id] = {
        id,
        name: r[10],
        icon: +r[11],
        level: +r[41],
        marketable: r[23] === "False" && +r[17] > 0,
        dyeable: +r[29] > 0,
        ...categories[r[44]],
      };
  });
  try {
    localStorage.setItem(key, JSON.stringify(catalog));
  } catch {}
  return catalog;
}
export default function Fashion({ now, Icon, Copy }) {
  const [saved, setSaved] = useState([]),
    [error, setError] = useState(""),
    [weeks, setWeeks] = useState(seed),
    [catalog, setCatalog] = useState({}),
    [status, setStatus] = useState(""),
    [loading, setLoading] = useState(true);
  const [selected, select] = useState(0),
    [goal, setGoal] = useState("80"),
    [useCloset, setUseCloset] = useState(false),
    [mode, setMode] = useState("本週清單"),
    [q, query] = useState(""),
    [quote, setQuote] = useState(null),
    [reload, update] = useState(0);
  const current = currentWeek(now);
  const [gearNames, setGearNames] = useState({});
  useEffect(() => {
    import("./fashion-gear-cn.json")
      .then(({ default: names }) => setGearNames(names))
      .catch(() => setGearNames(null));
  }, []);
  useEffect(() => {
    function sync() {
      try {
        setSaved(wardrobe.read().data);
        setError("");
      } catch {
        setError("無法讀取衣櫃，請確認瀏覽器允許儲存。");
      }
    }
    sync();
    return wardrobe.subscribe(window, sync);
  }, []);
  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
      let list = seed,
        note = "";
      try {
        const response = await fetch(archive, {
          cache: "no-store",
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) throw Error();
        const rows = await response.json();
        if (
          !rows.length ||
          !rows.every(
            (r) =>
              Number.isSafeInteger(r.week) &&
              r.week <= current &&
              Array.isArray(r.hints),
          )
        )
          throw Error();
        historyOf(rows);
        list = rows;
        try {
          localStorage.setItem("fashion-cache", JSON.stringify(rows));
        } catch {}
      } catch {
        note = "週報暫時無法連線，僅能查看已保存的紀錄。";
        try {
          const cached = JSON.parse(localStorage.getItem("fashion-cache"));
          if (cached?.length) {
            historyOf(cached);
            list = cached;
          }
        } catch {}
      }
      if (!alive) return;
      setWeeks(list);
      setStatus(note);
      try {
        const c = await catalogFor(historyOf(list));
        if (alive) setCatalog(c);
      } catch {
        if (alive) setStatus(note + " 繁中物品資料讀取失敗，請重新整理。");
      }
      if (alive) setLoading(false);
    }
    load();
    return () => {
      alive = false;
    };
  }, [current, reload]);
  const { report: w, missing, beforeJudging } = weekView(weeks, selected, now);
  const history = historyOf(weeks);
  const activeQuote = quote?.week === w.week && quote.reload === reload ? quote : null;
  const prices = activeQuote?.prices || emptyPrices;
  const market = activeQuote?.message;
  const extraIds = mode === "我的衣櫃" ? saved.filter(id => catalog[id]?.marketable && !history.get(id)?.weeks.has(w.week)).join(",") : "";
  useEffect(() => {
    if (loading) return;
    const ids = new Set([...historyOf([w]).keys(), ...extraIds.split(",").filter(Boolean).map(Number)]);
    const items = [...ids].map(id => catalog[id]).filter(item => item?.marketable);
    let alive = true;
    function finish(message, prices = emptyPrices) {
      if (alive) setQuote({week: w.week, reload, prices, message});
    }
    if (!items.length) {
      finish("沒有可查價的物品");
      return;
    }
    refresh(items, () => {}, { allowMissing: true }).then(found => {
      const prices = Object.fromEntries(found.map(x => [x.id, x.low]));
      finish("更新於 " + new Date().toLocaleTimeString("zh-TW"), prices);
    }).catch(() => finish(items.every(x => history.get(x.id)?.slot === "染劑")
      ? "暫時查不到舊版染劑報價，請參考取得方式。"
      : "暫時查不到市價，請稍後重新整理。"));
    return () => { alive = false; };
  }, [loading, catalog, w.week, reload, extraIds, weeks]);
  // Preserve saved IDs even when only a partial archive is available.
  const owned = saved.filter((id) => history.has(id) && history.get(id).slot !== "染劑");
  const original = goal === "100" && !useCloset;
  const choices = original ? [] : plans(w, goal, catalog, owned, prices),
    [choice, setChoice] = useState(0),
    plan = original ? originalPlan(w, catalog, owned) : choices[choice] || choices[0];
  useEffect(() => setChoice(0), [saved, goal, w.week, prices, original]);
  const past = w.week < current;
  function toggle(id) {
    if (history.get(id)?.slot === "染劑") return;
    const next = saved.includes(id)
      ? saved.filter((x) => x !== id)
      : [...saved, id];
    try {
      wardrobe.write(next);
      setSaved(next);
      setError("");
    } catch {
      setError("儲存失敗。請重新載入頁面後再試。");
    }
  }
  function changeWeek(value) {
    select(value === current ? 0 : value);
    setUseCloset(false);
    setMode("本週清單");
    query("");
  }
  function row(id, slot, note) {
    const item = catalog[id],
      record = history.get(id),
      href = gearUrl(record, gearNames);
    if (!item)
      return (
        <div key={slot + id}>
          {slots[slot] || slot} · {href ? <a href={href} target="_blank" rel="noopener noreferrer">#{id} 灰機 ↗</a> : "#" + id} 繁中資料未取得
        </div>
      );
    return (
      <div className="fr-row" key={slot + id}>
        {record.slot === "染劑" ? (
          <span className="fr-dye-slot">{slots[slot] || slot}</span>
        ) : (
          <label>
            <input
              type="checkbox"
              aria-label={"收藏" + item.name}
              checked={owned.includes(id)}
              onChange={() => toggle(id)}
            />
            {slots[slot] || slot}
          </label>
        )}
        <Icon icon={item.icon} lazy />
        <div className="fr-name">
          <Copy name={item.name} href={href} />
          {note && <small className="fr-note">{note}</small>}
          {record.slot !== "染劑" && <small>Lv.{item.level} {item.label}</small>}
          <Acquisition id={id} kinds={record.sources} />
        </div>
        <span>
          {item.marketable
            ? prices[id] != null
              ? fmt(prices[id]) + " Gil"
              : !activeQuote ? "查價中…" : "暫無報價"
            : "不可交易"}
        </span>
      </div>
    );
  }
  const records = [...history.values()]
    .filter((r) => mode === "本週清單" ? r.weeks.has(w.week) : owned.includes(r.id))
    .filter((r) => !q || catalog[r.id]?.name.includes(q) || String(r.id).includes(q))
    .sort(
      (a, b) =>
        b.weeks.size - a.weeks.size ||
        Number(owned.includes(b.id)) - Number(owned.includes(a.id)),
    );
  return (
    <div className="fashion">
      <div className="fr-bar">
        <h1>時尚品鑑</h1>
        <button aria-pressed={!past} onClick={() => changeWeek(current)}>本週 · 第 {current} 週</button>
        <select
          aria-label="週次"
          value={past ? w.week : ""}
          onChange={(e) => changeWeek(+e.target.value || current)}
        >
          <option value="">歷史週報</option>
          {weeks.filter(x => x.week < current).map((x) => (
            <option key={x.week} value={x.week}>
              第 {x.week} 週 · {date(start(x.week))}
            </option>
          ))}
        </select>
        <button disabled={loading} onClick={() => update(reload + 1)}>
          {loading ? "讀取中…" : "重新整理"}
        </button>
      </div>
      {past && <p className="fr-warning">這是歷史攻略，請勿用於本週評分。</p>}
      <p role="status">{error || status}</p>
      {missing && (
        <section className="fr-card" aria-live="polite">
          <h2>本週 · 第 {current} 週</h2>
          <p>{loading ? "正在讀取本週資料…" : beforeJudging
            ? "本週評分還沒開始，題目與搭配尚未收錄。"
            : status ? "暫時無法取得本週資料，請稍後重新整理。" : "本週攻略尚未更新，請稍後再來查看。"}</p>
          <small>評分時間　{date(start(current) + 3 * 86400000)} 16:00 ～ {date(start(current + 1))} 16:00（台灣）</small>
          {weeks.some(x => x.week < current) && <p>過去的搭配可從「歷史週報」查看。</p>}
        </section>
      )}
      {!missing && <>
      <small>{gearNames ? "點選裝備名稱 ↗ 可另開灰機 Wiki 查看取得方式（簡中）。" : "灰機連結載入失敗，請重新載入頁面。"}</small>
      <div className="fr-card">
        <small>
          第 {w.week} 週 · {fashionText("titles", w.title)}
        </small>
        <div className="fr-bar">
          <h2>{past ? "歷史搭配" : "本週搭配"}</h2>
          {["80", "100"].map((x) => (
            <button
              key={x}
              aria-pressed={goal === x}
              onClick={() => {
                if (goal !== x) setUseCloset(false);
                setGoal(x);
              }}
            >
              {x} 分
            </button>
          ))}
        </div>
        <p>
          評分時間　{date(start(w.week) + 3 * 86400000)} 16:00 ～{" "}
          {date(start(w.week + 1))} 16:00（台灣）
        </p>
        {beforeJudging && <p className="fr-warning">本週評分還沒開始，週五 16:00 開放。</p>}
        <small role="status">繁中服全區 NQ 最低在售價 · {market ?? "正在取得市價…"}</small>
        {goal === "100" && (
          <>
            <div className="fr-bar" role="group" aria-label="100 分方案">
              <button aria-pressed={original} onClick={() => setUseCloset(false)}>攻略原始方案</button>
              <button aria-pressed={useCloset} onClick={() => setUseCloset(true)}>衣櫃推薦方案</button>
            </div>
            {w[100] && (original ? (
              <p className="fr-help">
                依 <a href="https://fashionreportxiv.com/" target="_blank" rel="noopener noreferrer">Fashion Report XIV</a> 原搭配列出，收藏與市價不會改動裝備或染劑。
              </p>
            ) : (
              <p className="fr-warning">優先選用衣櫃中符合提示的裝備，沿用原攻略染劑。替換後未實測，不保證滿分。</p>
            ))}
          </>
        )}
        {plan ? (
          <>
            {choices.length > 1 && (
              <select
                aria-label="切換搭配"
                value={choices.indexOf(plan)}
                onChange={(e) => setChoice(+e.target.value)}
              >
                {choices.map((p, i) => (
                  <option value={i} key={i}>
                    {i === 0 ? "推薦" : "方案 " + (i + 1)} · {jobs[p.job]} · 缺{" "}
                    {p.missing} 件 · 染 {Object.keys(p.dyes).length} 處
                  </option>
                ))}
              </select>
            )}
            <strong>
              建議職業　{jobs[plan.job] || "待確認"}　·　
              {plan.missing ? "尚缺 " + plan.missing + " 件裝備" : "裝備已備齊"}
              　·　染劑 {Object.keys(plan.dyes).length} 份
            </strong>
            {goal === "100" && !original && plan.substitutions === 0 && (
              <small>這組搭配與攻略原始方案相同。</small>
            )}
            {Object.entries(plan.gear).map(([s, id]) => {
              const from = w[goal].gear[s];
              return row(id, s, goal === "100" && from !== id
                ? "替換裝備 · 原為 " + (catalog[from]?.name || "#" + from) : "");
            })}
            {Object.entries(plan.dyes).map(([s, id]) => row(id, s,
              w.dyes[s] && w.dyes[s] !== id
                ? "攻略用色 · 精準加分色為 " + (catalog[w.dyes[s]]?.name || "#" + w.dyes[s]) : "",
            ))}
            <small>
              請穿滿所有部位，染色部位需可染色。請自行確認染劑數量、等級與種族限制。
            </small>
          </>
        ) : (
          <p>
            {loading
              ? "載入繁中裝備中…"
              : !w[goal]
                ? past ? "這週未收錄完整攻略。" : "尚未收錄完整攻略，請等待週報更新。"
                : "目前找不到可由同一職業穿戴的完整方案。"}
          </p>
        )}
      </div>
      </>}
      <div className="fr-bar">
        {["本週清單", "我的衣櫃"].map((x) => (
          <button
            key={x}
            aria-pressed={mode === x}
            onClick={() => {
              setMode(x);
              query("");
            }}
          >
            {x === "本週清單" ? "第 " + w.week + " 週清單" : x}
            {x === "我的衣櫃" && " (" + owned.length + ")"}
          </button>
        ))}
      </div>
      {(!missing || mode === "我的衣櫃") && <>
      <p className="fr-help">
        {mode === "本週清單"
          ? "展開部位查看符合提示的裝備。勾選已有的裝備，推薦搭配會優先使用。"
          : "顯示你在這個瀏覽器收藏的裝備，跨週保留。取消勾選即可移除。"}
      </p>
      <div className="fr-bar fr-search">
        <input
          type="search"
          aria-label="搜尋物品"
          placeholder="搜尋物品名稱或 ID"
          value={q}
          onChange={(e) => query(e.target.value.trim())}
        />
      </div>
      {mode === "本週清單" ? (
        [
          ...w.hints,
          {
            slot: "染劑",
            hint: "精準染色",
            ids: [...new Set(Object.values(w.dyes))],
          },
        ].map((h) => (
          <details key={h.slot + h.hint} open={q !== "" || undefined}>
            <summary>
              {slots[h.slot] || h.slot}　{fashionText("hints", h.hint)} ·{" "}
              {h.ids.length} 件 {h.reused && "參考第 " + h.reused + " 週"}{" "}
              {h.ringNote && h.ringNote !== "none" ? h.ringNote : ""}{" "}
              {h.missing > 0 && "（另有 " + h.missing + " 件未對應）"}
            </summary>
            {h.slot === "染劑"
              ? Object.entries(w.dyes)
                  .filter(([, id]) => records.some((x) => x.id === id))
                  .map(([slot, id]) => row(id, slot))
              : records
                  .filter((x) => h.ids.includes(x.id))
                  .map((x) => row(x.id, x.slot))}
          </details>
        ))
      ) : records.length ? (
        records.map((x) => row(x.id, x.slot))
      ) : (
        <p>{q ? "沒有符合搜尋條件的物品。" : "衣櫃目前是空的。請到「第 " + w.week + " 週清單」勾選已有的裝備。"}</p>
      )}
      </>}
      <p>
        攻略來源 <a target="_blank" rel="noopener noreferrer" href="https://fashionreportxiv.com/">Fashion Report XIV</a>
        。依國際服提示推算，請先比對繁中服當週題目。未確認的題目與提示保留英文。
      </p>
      <small>
        <a href="https://github.com/thewakingsands/ffxiv-datamining-cn" target="_blank" rel="noopener noreferrer">簡中裝備資料</a>
        {" · "}
        <a href="https://www.garlandtools.org/db/" target="_blank" rel="noopener noreferrer">取得方式參考 Garland Tools</a>
        {" · "}
        <a href="https://basicallyaverage.com/ffxiv-where-to-buy-dye/" target="_blank" rel="noopener noreferrer">舊版染劑取得指南（英文）</a>
        ，實際取得方式以繁中服為準。
      </small>
    </div>
  );
}
