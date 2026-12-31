import React, { useEffect, useMemo, useState } from "react";
import { chains, ids, loadSea, plan } from "./submarine.js";
import "./submarine.css";

const key = "submarine-v1";
const duration = (s) =>
  Math.floor(Math.ceil(s / 60) / 60) +
  " 小時 " +
  (Math.ceil(s / 60) % 60) +
  " 分";
const route = (r) => r.path.map((p) => p.code).join(" → ");
const xp = (r) => r.xp.toLocaleString("zh-TW");
function initial() {
  const defaults = { level: 95, cycle: 0, buffer: 2, id: 2 };
  try {
    const v = JSON.parse(localStorage.getItem(key));
    if (
      ids.includes(v.id) &&
      Number.isInteger(v.level) &&
      v.level > 0 &&
      v.level <= 135 &&
      [0, 24, 48].includes(v.cycle) &&
      v.buffer >= 0 &&
      v.buffer <= 6 &&
      Number.isInteger(v.buffer * 2)
    )
      return v;
  } catch {}
  return defaults;
}
export default function Submarine({ now }) {
  const [data, setData] = useState(),
    [error, fail] = useState(""),
    [attempt, retry] = useState(0);
  const [state, set] = useState(initial),
    [saved, save] = useState(true);
  const { level, cycle, buffer, id } = state;
  function change(patch) {
    set((s) => ({ ...s, ...patch }));
  }
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
      save(true);
    } catch {
      save(false);
    }
  }, [state]);
  useEffect(() => {
    let active = true;
    fail("");
    loadSea()
      .then((d) => active && setData(d))
      .catch((e) => active && fail(e.message));
    return () => {
      active = false;
    };
  }, [attempt]);
  const result = useMemo(() => data && plan(data, state), [data, state]);
  if (!data)
    return (
      <section>
        <h1>潛水艇開圖助手</h1>
        {error ? (
          <p>
            {error} <button onClick={() => retry(attempt + 1)}>重新讀取</button>
          </p>
        ) : (
          "正在核對繁中海圖與零件資料…"
        )}
      </section>
    );
  const { points } = data,
    idx = ids.indexOf(id),
    target = points[id],
    next = points[ids[idx + 1]];
  const { hours, best, builds, slack, upgrade } = result;
  const nextName =
    next && (target.map === next.map ? next.code : next.sea + " " + next.code);
  function select(n) {
    if (
      n < id &&
      !confirm(
        "回退至 " +
          points[n].sea +
          " " +
          points[n].code +
          "？後續主線點會改為未開。",
      )
    )
      return;
    change({ id: n });
  }
  return (
    <section className="sub">
      <h1>潛水艇開圖助手</h1>
      {!saved && <p role="alert">瀏覽器無法儲存進度，關閉後將遺失變更。</p>}
      <div className="controls">
        <label>
          潛艇等級{" "}
          <select
            value={level}
            onChange={(e) => change({ level: +e.target.value })}
          >
            {Array.from({ length: 135 }, (_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
        </label>
        <label>
          收船週期{" "}
          <select
            value={cycle}
            onChange={(e) => change({ cycle: +e.target.value })}
          >
            <option value="0">自動</option>
            <option value="24">24 小時</option>
            <option value="48">48 小時</option>
          </select>
        </label>
        <label>
          緩衝{" "}
          <select
            value={buffer}
            onChange={(e) => change({ buffer: +e.target.value })}
          >
            {Array.from({ length: 13 }, (_, i) => (
              <option key={i} value={i / 2}>
                {i / 2} 小時
              </option>
            ))}
          </select>
        </label>
      </div>
      <label>
        最遠已開主線點{" "}
        <select value={id} onChange={(e) => select(+e.target.value)}>
          {chains.map((c) => (
            <optgroup key={c[0]} label={points[c[0]].sea}>
              {c.map((n) => (
                <option value={n} key={n}>
                  {points[n].sea} · {points[n].name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>
      <article aria-live="polite">
        {!next ? (
          <h2>六張海圖已開，主線已到南蒼茫洋 T</h2>
        ) : (
          <>
            <div className="subline">
              <b>
                派往 {target.sea} · {target.name}
              </b>
              <span>
                {hours} 小時一收　上限 {hours - buffer} 小時
              </span>
            </div>
            {best ? (
              <>
                <h2>{route(best)}</h2>
                <div className="subline">
                  <strong>普通 {best.code}</strong>
                  <span>{duration(best.time)}</span>
                  <span>基礎經驗 {xp(best)}</span>
                  <span>
                    現在出航，預計{" "}
                    {new Date(now + best.time * 1000).toLocaleString("zh-TW", {
                      month: "numeric",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hour12: false,
                    })}{" "}
                    回港
                  </span>
                </div>
              </>
            ) : (
              <h2>
                {level < target.level
                  ? "此點需要 Lv." + target.level
                  : level < 25
                    ? "兩套配置都需要 Lv.25"
                    : "目前兩套配置都無法在限制內完成"}
              </h2>
            )}
            <p>
              探索 {target.code} 有機會發現 {next.sea} · {next.name}
              。未發現就重跑，進度不用改。
            </p>
            <button className="record" onClick={() => select(next.id)}>
              已解鎖 {nextName}
            </button>
            {slack !== null && (
              <p className="note">
                緩衝降到 {slack} 小時，單點即可在 {cycle || 24} 小時內完成。{" "}
                <button onClick={() => change({ buffer: slack })}>
                  套用緩衝
                </button>
              </p>
            )}
            {upgrade && (
              <p className="note">
                若保留緩衝，可將 {upgrade.code} 的{upgrade.names.join("、")}
                換成改良型，單點約 {duration(upgrade.single)}，符合{" "}
                {cycle || 24} 小時週期。
              </p>
            )}
          </>
        )}
      </article>
      {next && (
        <>
          <h2>普通零件比較</h2>
          <div className="table">
            <table>
              <thead>
                <tr>
                  {[
                    "配置",
                    "最佳航線",
                    "耗時",
                    "基礎經驗",
                    "速度",
                    "航程用量／上限",
                  ].map((t) => (
                    <th key={t}>{t}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {builds.map((b) => (
                  <tr
                    key={b.code}
                    className={best?.code === b.code ? "chosen" : ""}
                  >
                    <td>
                      {b.code}
                      {best?.code === b.code ? " ✓" : ""}
                    </td>
                    <td>{b.best ? route(b.best) : b.reason}</td>
                    <td>
                      {b.best
                        ? duration(b.best.time)
                        : b.reason === "超時"
                          ? "單點 " + duration(b.single)
                          : "—"}
                    </td>
                    <td>{b.best ? xp(b.best) : "—"}</td>
                    <td>{b.speed}</td>
                    <td>
                      {b.best?.used ?? "—"} / {b.range}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            零件順序為船體、船尾、船首、船橋。只排同海域已開的主線點，最多五站。自動模式優先每日收船，再選基礎經驗最高、耗時最短的航線。
          </p>
        </>
      )}
      <h2>
        主線進度　{idx + 1} / {ids.length}
      </h2>
      <p>選擇最遠已開點會補齊前置。進度保存在這個瀏覽器。</p>
      {chains.map((c) => (
        <div className="sea" key={c[0]}>
          <b>{points[c[0]].sea}</b>
          <span>
            {c.filter((n) => n <= id).length} / {c.length}
          </span>
          <div>
            {c.map((n) => (
              <button
                key={n}
                title={points[n].name + " · Lv." + points[n].level}
                aria-current={n === id ? "step" : undefined}
                className={n === id ? "record" : n < id ? "opened" : ""}
                onClick={() => select(n)}
              >
                {points[n].code}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p>
        資料範圍至 Lv.135 南蒼茫洋 T。時間為估算，請以遊戲出航確認畫面為準。
      </p>
    </section>
  );
}
