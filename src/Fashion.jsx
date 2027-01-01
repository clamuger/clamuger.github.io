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
  const matches = id => !q || catalog[id]?.name.includes(q) || String(id).includes(q);
  const closet = mode === "我的衣櫃";
  const hints = w.hints.map(h => ({ ...h, ids: h.ids.filter(matches) }))
    .filter(h => !q || h.ids.length);
  const dyes = Object.entries(w.dyes).filter(([, id]) => matches(id));
  const startTime = start(w.week) + 3 * 86400000;
  const endTime = start(w.week + 1);
  const minutes = Math.ceil(((beforeJudging ? startTime : endTime) - now) / 60000);
  const countdown = [Math.floor(minutes / 1440) + " 天", Math.floor(minutes / 60) % 24 + " 小時", minutes % 60 + " 分"].join(" ");
  const period = <span>{date(startTime)} 16:00 ～ {date(endTime)} 16:00（台灣）</span>;
  function row(id, slot, note, showSlot = false, compact = false) {
    const item = catalog[id], record = history.get(id);
    const href = gearUrl(record, gearNames);
    if (!item) return <div className="fr-row" key={slot + id}>
      {slots[slot]} · {href ? <a href={href} target="_blank" rel="noopener noreferrer">#{id} 灰機 ↗</a> : "#" + id}
      {loading ? " 讀取中…" : " 繁中資料未取得"}
    </div>;
    const dye = record.slot === "染劑";
    const price = !item.marketable ? "不可交易" : prices[id] != null
      ? fmt(prices[id]) + " Gil" : activeQuote ? "暫無報價" : "查價中…";
    return (
      <div key={slot + id} className={"fr-row" + (owned.includes(id) ? " fr-owned" : "")}>
        {showSlot && <span className="fr-slot">{slots[slot]}</span>}
        <Icon icon={item.icon} lazy />
        <div className="fr-name">
          <div className="fr-line">
            {href ? <a href={href} target="_blank" rel="noopener noreferrer" title="灰機 Wiki（簡中，另開分頁）">{item.name}</a> : <b>{item.name}</b>}
            {!dye && <input type="checkbox" aria-label={"收藏" + item.name}
              title="加入或移出我的衣櫃" checked={owned.includes(id)} onChange={() => toggle(id)} />}
          </div>
          <div className="fr-meta">
            {!compact && <Acquisition id={id} kinds={record.sources} />}
            {item.marketable && (!compact || prices[id] != null) && <span className="fr-price">{price}</span>}
          </div>
          {note && <div className="fr-note">{note}</div>}
          <details className="fr-info">
            <summary aria-label={item.name + " 詳情與複製"} title="查看詳情與複製">⋯</summary>
            <div>{compact && <Acquisition id={id} kinds={record.sources} />}{!dye && <span>Lv.{item.level} {item.label} · </span>}{price}
              <Copy name={item.name} />
            </div>
          </details>
        </div>
      </div>
    );
  }
  const planProps = {w, owned, prices, catalog, loading, past, row};
  return (
    <div className="fashion">
      <div className="fr-toolbar">
        <h1>時尚品鑑</h1>
        <button aria-pressed={!past} onClick={() => changeWeek(current)}>本週 · 第 {current} 週</button>
        <select aria-label="週次" value={past ? w.week : ""}
          onChange={e => changeWeek(+e.target.value || current)}>
          <option value="">歷史週報</option>
          {weeks.filter(x => x.week < current).map(x =>
            <option key={x.week} value={x.week}>第 {x.week} 週 · {date(start(x.week))}</option>)}
        </select>
        <button disabled={loading} onClick={() => update(reload + 1)}>{loading ? "讀取中…" : "重新整理"}</button>
      </div>
      {(error || status) && <p role="status">{error || status}</p>}
      <div className={"fr-paper" + (q ? " fr-searching" : "")}>
        <header className="fr-title">
          <div className="fr-kicker">{past ? "歷史週報" : "本週主題"}　·　第 {w.week} 週</div>
          <h2>{missing ? "等待本週題目" : fashionText("titles", w.title)}</h2>
          <div className="fr-time">
            <strong>{past ? "評分已結束" : (beforeJudging ? "距開放 " : "距結束 ") + countdown}</strong>
            {period}
          </div>
        </header>
        {missing && <div className="fr-card fr-empty" role="status">
          <h3>{loading ? "正在讀取本週資料…" : beforeJudging ? "本週評分還沒開始" :
            status ? "暫時無法取得本週資料" : "本週攻略尚未更新"}</h3>
          <p>請稍後重新整理，或從「歷史週報」查看過去的搭配。</p>
        </div>}
        <div className="fr-tools">
          {["本週清單","我的衣櫃"].map(x =>
            <button key={x} aria-pressed={mode === x} onClick={() => {setMode(x); query("");}}>
              {x === "本週清單" ? "第 " + w.week + " 週清單" : "我的衣櫃 (" + owned.length + ")"}
            </button>)}
          <input type="search" aria-label="搜尋物品" placeholder="搜尋物品名稱或 ID" value={q}
            onChange={e => query(e.target.value.trim())}/>
          <small role="status">{(!missing || closet) && <>繁中服 NQ 最低在售價 · {market ?? "正在取得市價…"}</>}</small>
        </div>
        {closet ? (
          <div className="fr-closet">
            {owned.filter(matches).map(id => row(id, history.get(id).slot, "", true))}
            {!owned.some(matches) && <p>{q ? "沒有符合搜尋條件的物品。" : "衣櫃目前是空的。勾選裝備即可收藏。"}</p>}
          </div>
        ) : !missing && (
          <div className="fr-columns">
            {hints.map(h => <Hint key={w.week + h.slot + q} hint={h} row={row} searching={!!q} />)}
            {!hints.length && !dyes.length && q && <p>沒有符合搜尋條件的物品。</p>}
          </div>
        )}
        {!missing && (
          <div className="fr-bottom">
            <div className="fr-card fr-dyes">
              <h3><SlotIcon slot="dye"/>精準染色 <small>＋2 分</small></h3>
              {(closet ? Object.entries(w.dyes) : dyes).map(([slot,id]) => row(id,slot,"",true))}
              {(!Object.keys(w.dyes).length || (!closet && !dyes.length)) &&
                <p>{q && !closet ? "沒有符合的染劑" : "尚未收錄精準染色"}</p>}
            </div>
            <Plan {...planProps} goal="100" original={!useCloset} setUseCloset={setUseCloset}/>
            <div className="fr-easy">
              <Plan {...planProps} goal="80" />
              <div className="fr-tips">
                <b>評分前確認</b>
                <div>請穿滿所有計分部位，包含兩枚戒指。</div>
                <div>只列染劑的部位，穿任意可染色裝備再染色即可。</div>
              </div>
            </div>
          </div>
        )}
        <div className="fr-guide">
          勾選裝備可存入此瀏覽器的衣櫃。{gearNames ? "點名稱查灰機 Wiki，點 ⋯ 查看等級、職業與複製名稱。" : "灰機連結載入失敗，請重新整理。"}
        </div>
      </div>
      <div className="fr-credits">
        <a target="_blank" rel="noopener noreferrer" href="https://fashionreportxiv.com/">Fashion Report XIV</a> ·
        <a href="https://github.com/thewakingsands/ffxiv-datamining-cn" target="_blank" rel="noopener noreferrer">簡中裝備資料</a> ·
        <a href="https://www.garlandtools.org/db/" target="_blank" rel="noopener noreferrer">Garland Tools</a> ·
        <a href="https://basicallyaverage.com/ffxiv-where-to-buy-dye/" target="_blank" rel="noopener noreferrer">舊版染劑指南</a>
        <span>依國際服攻略整理，實際題目與取得方式以繁中服為準。</span>
      </div>
    </div>
  );
}

function Hint({hint: h, row, searching}) {
  const [all, setAll] = useState(false);
  const limit = 6;
  return <div className="fr-card fr-hint">
    <h3><SlotIcon slot={h.slot}/><span>{slots[h.slot]} <em>{fashionText("hints",h.hint)}</em></span><small>{h.ids.length} 件</small></h3>
    {h.ringNote && h.ringNote !== "none" && <p>{h.ringNote}</p>}
    {(all || searching ? h.ids : h.ids.slice(0,limit)).map(id => row(id,h.slot))}
    {!searching && h.ids.length > limit && <button className="fr-more" aria-expanded={all}
      onClick={() => setAll(!all)}>{all ? "收合 ↑" : "再看 " + (h.ids.length-limit) + " 件 ↓"}</button>}
    {(h.reused || h.missing > 0) && <p>{h.reused && "參考第 " + h.reused + " 週 "}{h.missing > 0 && h.missing + " 件未對應"}</p>}
  </div>;
}

function Plan({w, goal, original, setUseCloset, owned, catalog, prices, loading, past, row}) {
  const [index, choose] = useState(0);
  const choices = original ? [] : plans(w,goal,catalog,owned,prices);
  const plan = original ? originalPlan(w,catalog,owned) : choices[index] || choices[0];
  const ownedKey = owned.join(",");
  useEffect(() => choose(0), [w.week,original,ownedKey,prices]);
  return <div className={"fr-card fr-plan fr-" + goal}>
    <h3><SlotIcon slot={goal}/>{goal} 分搭配
      {goal === "100" && <span className="fr-switch">
        <button aria-pressed={original} onClick={() => setUseCloset(false)}>攻略原始方案</button>
        <button aria-pressed={!original} onClick={() => setUseCloset(true)}>衣櫃推薦方案</button>
      </span>}
    </h3>
    {!plan ? <p>{loading ? "載入裝備中…" : !w[goal] ? past ? "這週未收錄完整攻略。" : "尚未收錄完整攻略，請等待週報更新。" : "找不到可由同一職業穿戴的完整方案。"}</p> :
      <>
        <div className="fr-summary">
          {choices.length > 1 ? <select aria-label={goal+" 分切換搭配"} value={choices.indexOf(plan)} onChange={e => choose(+e.target.value)}>
            {choices.map((p,i) => <option value={i} key={i}>{i ? "方案 "+(i+1) : "推薦"} · {jobs[p.job]} · 缺 {p.missing} 件 · 染 {Object.keys(p.dyes).length} 處</option>)}
          </select> : <span>{jobs[plan.job] || "職業待確認"} · {plan.missing ? "缺 "+plan.missing+" 件" : "裝備已備齊"} · 染 {Object.keys(plan.dyes).length} 處</span>}
        </div>
        {Object.keys(slots).map(s => {
          const id = plan.gear[s], dye = plan.dyes[s];
          if (!id && !dye) return null;
          const from = w[goal].gear[s];
          return <div className="fr-part" key={s}>
            <span className="fr-slot">{slots[s]}</span>
            <div className={id && dye ? "fr-pair" : ""}>
              {id && row(id,s,goal === "100" && from !== id ? "替換裝備 · 原為 " + (catalog[from]?.name || "#"+from) : "", false, true)}
              {dye && row(dye,s,w.dyes[s] && w.dyes[s] !== dye ? "攻略指定色" : "", false, true)}
            </div>
          </div>;
        })}
        {goal === "100" && !original && <p>{plan.substitutions ? "替換後未實測，不保證滿分。" : "這組搭配與攻略原始方案相同。"}</p>}
      </>}
  </div>;
}

const symbols = {
  head:"M3 17v-6a9 9 0 0 1 18 0v6l-5 4v-8l-4 2-4-2v8zM4 9h16M12 3v6",
  body:"M8 3l-6 4 3 5 2-1v10h10V11l2 1 3-5-6-4a4 4 0 0 1-8 0z",
  hands:"M6 20l-4-9q1-3 3 0l2 2V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v10l-3 4H7z",
  legs:"M6 3h12l2 18h-6l-2-11-2 11H4zM6 7h12",
  feet:"M10 3h10l-2 12 2 3v3H3v-4l7-4zM10 7h9M4 18h15",
  dye:"M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13zM9 15q0 3 3 3",
  100:"M3 6l5 5 4-8 4 8 5-5-2 12H5zM6 21h12",
  80:"M12 21L3 12C-2 4 7 0 12 7 17 0 26 4 21 12z",
};
function SlotIcon({slot}) {
  return <svg className="fr-symbol" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinejoin="round" strokeLinecap="round">
    <path d={symbols[slot] || "M12 2l9 10-9 10-9-10z"}/>
  </svg>;
}
