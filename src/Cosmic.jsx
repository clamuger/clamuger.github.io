import React, { useEffect, useState, useMemo } from "react";
import { createStore } from "../core/store.js";
import {
  planets,
  jobs,
  rewards,
  ranks,
  hour,
  period,
  et,
  sky,
  loadCatalog,
  forecast,
  estimate,
  complete,
  subscribed,
  notices,
} from "./cosmic.js";
import "./cosmic.css";

const initial = () => ({
  p: 0,
  world: "陸行鳥",
  hours: 3,
  mode: "時間軸",
  jobs: [...jobs],
  type: "",
  rank: "",
  status: "",
  reward: "",
  sort: "",
  only: false,
  chain: false,
  done: [],
  watch: [],
  roles: [],
  sky: [],
  log: [],
  lead: 60,
  skip: true,
  reminders: true,
  sound: false,
  volume: 40,
  desktop: false,
  eventNotice: false,
});
const store = createStore({
  key: "clamuger-cosmic",
  initial,
  migrations: [(v) => v, (v) => ({ reminders: true, ...v })],
  validate: (v) =>
    v &&
    [0, 1].includes(v.p) &&
    [1, 3, 6, 12, 24].includes(v.hours) &&
    Object.entries(initial()).every(([k, x]) =>
      Array.isArray(x) ? Array.isArray(v[k]) : typeof v[k] === typeof x,
    ),
});
const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const pad = (n) => String(n).padStart(2, "0");
function time(t, date = false) {
  const d = new Date(t);
  return (
    (date ? d.getMonth() + 1 + "/" + d.getDate() + " " : "") +
    [d.getHours(), d.getMinutes(), d.getSeconds()].map(pad).join(":")
  );
}
const inputDate = (t) =>
  new Date(t - new Date(t).getTimezoneOffset() * 60000).toISOString().slice(0, 19);
function left(ms) {
  const n = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60].map(pad).join(":");
}
let audio;
async function play(volume) {
  audio ??= new AudioContext();
  await audio.resume();
  const gain = audio.createGain(),
    tone = audio.createOscillator(),
    t = audio.currentTime;
  tone.frequency.value = 740;
  tone.connect(gain).connect(audio.destination);
  gain.gain.setValueAtTime(volume / 400, t);
  gain.gain.linearRampToValueAtTime(0, t + 0.45);
  tone.start();
  tone.stop(t + 0.46);
}
function Choices({ items, value, set }) {
  return (
    <div className="cx-row">
      {items.map((x) => (
        <button key={x} aria-pressed={value.includes(x)} onClick={() => set(toggle(value, x))}>
          {x}
        </button>
      ))}
    </div>
  );
}
function Select({ label, items, value, set }) {
  return (
    <label>
      {label}{" "}
      <select value={value} onChange={(e) => set(e.target.value)}>
        <option value="">全部</option>
        {items.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Events({ s, save, now, log }) {
  const planet = planets[s.p],
    types = [...planet.events, "機甲行動", "聯合工程"];
  const [type, setType] = useState(types[0]),
    [variant, V] = useState(""),
    [date, D] = useState(""),
    [world, W] = useState(s.world);
  const last = log.filter((r) => planet.events.includes(r.type) && r.at <= now).at(-1);
  const next = log.find((r) => r.at > now);
  const [a, b, c, d] = last ? estimate(last.at) : [];
  function add(at) {
    const entry = {
      p: s.p,
      world: s.world,
      at,
      type,
      variant: planet.events.includes(type) ? variant : "",
    };
    save({
      log: [...s.log.filter((r) => r.world !== s.world || r.p !== s.p || r.at !== at), entry].sort(
        (a, b) => a.at - b.at,
      ),
    });
    D("");
  }
  return (
    <details className="cx-panel">
      <summary>
        事件紀錄 · {s.world} ·{" "}
        {last ? last.type + " " + time(last.at, true) + " 開始" : "尚無緊急紀錄"}{" "}
        {next && " · " + next.type + " 倒數 " + left(next.at - now)}
      </summary>
      <div className="cx-row">
        <label>
          伺服器 <input size="9" value={world} maxLength={24} onChange={(e) => W(e.target.value)} />
        </label>
        <button
          disabled={!world.trim() || world.trim() === s.world}
          onClick={() => save({ world: world.trim() })}
        >
          切換伺服器
        </button>
      </div>
      {last && (
        <p className="cx-accent">
          {now < last.at + 1200000
            ? "停止接取 " + time(last.at + 1140000) + " · 結束 " + time(last.at + 1200000)
            : now > d
              ? "已超出推估區間，請更新紀錄"
              : "下次可能 " +
                time(a, true) +
                " – " +
                time(d, true) +
                " · 常見 " +
                time(b) +
                " – " +
                time(c)}
        </p>
      )}
      <p>
        依上次開場推估 3–6 小時，常見 3 小時 45 分至 4 小時 45
        分。國際服玩家觀察，可能延後。僅記錄在這台裝置。
      </p>
      <div className="cx-row">
        <select
          aria-label="事件"
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            V("");
          }}
        >
          {types.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        {planet.events.includes(type) && (
          <select aria-label="變體" value={variant} onChange={(e) => V(e.target.value)}>
            <option value="">未知變體</option>
            <option value="1">第 1 組</option>
            <option value="2">第 2 組</option>
          </select>
        )}
        <button onClick={() => add(Date.now())}>剛剛開始</button>
        {planet.events.includes(type) && (
          <button onClick={() => D(inputDate(Date.now() + 300000))}>填入 5 分鐘後</button>
        )}
        <label>
          開場時間{" "}
          <input type="datetime-local" step="1" value={date} onChange={(e) => D(e.target.value)} />
        </label>
        <button disabled={!Number.isFinite(Date.parse(date))} onClick={() => add(Date.parse(date))}>
          登錄時間
        </button>
      </div>
      <p>預告請填實際開場時間。變體未知時列出兩組可能任務，編號依資料表順序。</p>
      <div className="cx-log">
        {[...log].reverse().map((r) => (
          <div className="cx-row" key={r.at}>
            {time(r.at, true)}　{r.type} {r.variant}
            <button onClick={() => save({ log: s.log.filter((x) => x !== r) })}>移除</button>
          </div>
        ))}
      </div>
    </details>
  );
}
function Sound({ s, save, message }) {
  const test = () => play(s.volume).catch(() => message("瀏覽器無法播放音效"));
  return (
    <div className="cx-panel">
      <h2>提醒音效</h2>
      <div className="cx-row">
        <label>
          <input
            type="checkbox"
            checked={s.sound}
            onChange={() => {
              if (!s.sound) test();
              save({ sound: !s.sound });
            }}
          />
          啟用提醒音效
        </label>
        <label>
          音量 {s.volume}%{" "}
          <input
            aria-label="音量"
            type="range"
            value={s.volume}
            onChange={(e) => save({ volume: +e.target.value })}
          />
        </label>
        <button onClick={test}>試聽</button>
      </div>
    </div>
  );
}
function Switch({ s, save }) {
  return (
    <button
      className="cx-switch"
      aria-label="提醒總開關"
      role="switch"
      aria-checked={s.reminders}
      onClick={() => save({ reminders: !s.reminders })}
    >
      <span aria-hidden="true" />
      提醒 {s.reminders ? "ON" : "OFF"}
    </button>
  );
}
function Alerts({ s, save, message }) {
  async function desktop() {
    if (s.desktop) return save({ desktop: false });
    if (!window.Notification || (await Notification.requestPermission()) !== "granted")
      return message("請先允許此網站發送通知");
    save({ desktop: true });
  }
  return (
    <div className="cx-panel">
      <h2>
        提醒設定 · {s.watch.length} 個任務、{s.roles.length} 個職業、{s.sky.length} 種天氣
      </h2>
      <p>選取整個職業可提醒其所有限定任務。請保持工具箱分頁開啟，背景分頁休眠可能延遲提醒。</p>
      <Choices items={jobs} value={s.roles} set={(roles) => save({ roles })} />
      <div className="cx-row">
        {planets.map((p, i) => (
          <div key={p.name}>
            {p.name}
            <Choices
              items={p.weather}
              value={p.weather.filter((w) => s.sky.includes(i + w))}
              set={(v) =>
                save({
                  sky: [...s.sky.filter((k) => !k.startsWith(String(i))), ...v.map((w) => i + w)],
                })
              }
            />
          </div>
        ))}
      </div>
      <div className="cx-row">
        <label>
          提醒時間{" "}
          <select value={s.lead} onChange={(e) => save({ lead: +e.target.value })}>
            {[0, 30, 60, 180, 300].map((v) => (
              <option value={v} key={v}>
                {v ? "提前 " + (v < 60 ? "30 秒" : v / 60 + " 分") : "開放時"}
              </option>
            ))}
          </select>
        </label>
        <label>
          <input type="checkbox" checked={s.skip} onChange={() => save({ skip: !s.skip })} />
          略過整條已完成的任務
        </label>
        <button aria-pressed={s.desktop} onClick={desktop}>
          桌面通知{s.desktop ? "已開啟" : "已關閉"}
        </button>
      </div>
      <label>
        <input
          type="checkbox"
          checked={s.eventNotice}
          onChange={() => save({ eventNotice: !s.eventNotice })}
        />
        提醒已登錄的開場與緊急事件常見區間
      </label>
    </div>
  );
}
const pay = (amounts) =>
  amounts
    .map((v, i) => (v ? rewards[i] + " " + v : ""))
    .filter(Boolean)
    .join(" · ");
// Icon identifiers from the TC Weather sheet, served by XIVAPI.
const icons = {
  晴朗: 60202,
  陰雲: 60203,
  小雨: 60207,
  靈風: 60219,
  月塵: 60222,
  流星雨: 60241,
  磁暴: 60223,
  孢子霧: 60242,
  雷雨: 60210,
  寒冷氣流: 60244,
  玻璃雨: 60245,
};
function Weather({ name }) {
  return (
    <span className="cx-weather">
      <img
        key={name}
        alt=""
        width="28"
        height="28"
        src={"https://xivapi.com/i/060000/0" + icons[name] + ".png"}
        onError={(e) => (e.target.hidden = true)}
      />
      {name}
    </span>
  );
}
function Countdown({ start, end, now }) {
  const live = start <= now;
  const clock = (t) => time(t);
  const day = (t) => new Date(t).toDateString() !== new Date(now).toDateString();
  return (
    <div className={live ? "cx-clock live" : "cx-clock"}>
      <strong>
        {live ? "剩餘" : "距開放"} {left((live ? end : start) - now)}
      </strong>
      {live && <progress aria-label="剩餘可接取時間" max={end - start} value={end - now} />}
      <small>
        {day(start) ? "明日 " : ""}
        {clock(start)} – {!day(start) && day(end) ? "明日 " : ""}
        {clock(end)}
      </small>
    </div>
  );
}
function Mission({ row, s, save, now }) {
  const { c, start, end } = row,
    first = c.steps[0];
  const check = (m) => (
    <label>
      <input
        type="checkbox"
        checked={s.done.includes(m.id)}
        onChange={() => save({ done: toggle(s.done, m.id) })}
      />
      {m.name.startsWith("【" + m.rank + "】") ? m.name : m.rank + "　" + m.name}
    </label>
  );
  return (
    <article className="cx-mission">
      {start != null ? (
        <Countdown {...{ start, end, now }} />
      ) : (
        <div>
          {c.type}
          <small>{c.type === "緊急" ? "依事件公告" : "依角色進度"}</small>
        </div>
      )}
      <div>
        <b>{c.jobs.join("＋")}</b>
        <small>{c.required ? <Weather name={c.required} /> : c.label}</small>
      </div>
      <div>
        {check(first)}
        {c.steps.length > 1 && (
          <details>
            <summary>
              {c.steps.map((m) => m.rank).join(" → ")} · 完成{" "}
              {c.steps.filter((m) => s.done.includes(m.id)).length}/{c.steps.length} · 查看各階段
            </summary>
            <small>後續階段需前一階段達金牌，以遊戲內提示為準。</small>
            {c.steps.map((m, i) => (
              <div key={m.id}>
                {i ? check(m) : "① " + m.name}
                <small>{pay(m.amounts)}</small>
              </div>
            ))}
          </details>
        )}
        <small>
          {c.steps.length > 1 ? "合計 · " : ""}
          {pay(c.total)}
        </small>
      </div>
      {c.type !== "一般" && (
        <button
          aria-pressed={s.watch.includes(c.id)}
          onClick={() => save({ watch: toggle(s.watch, c.id) })}
        >
          {s.watch.includes(c.id) ? "取消提醒" : subscribed(c, s) ? "職業已訂閱" : "提醒我"}
        </button>
      )}
    </article>
  );
}
function JobTable({ rows, selected, render, now }) {
  const [open, O] = useState("");
  return (
    <div className="cx-jobs">
      <table>
        <thead>
          <tr>
            <th>職業</th>
            <th>開放中</th>
            <th>下次時間限定</th>
            <th>下次天氣限定</th>
            <th>時段</th>
          </tr>
        </thead>
        <tbody>
          {selected.map((j) => {
            const list = rows.filter((r) => r.c.jobs.includes(j));
            function next(type) {
              const r = list
                .filter((x) => x.c.type === type && x.start > now)
                .sort((a, b) => a.start - b.start)[0];
              return r ? left(r.start - now) + " 後 · " + r.c.label : "—";
            }
            return (
              <React.Fragment key={j}>
                <tr>
                  <td>
                    <button aria-expanded={open === j} onClick={() => O(open === j ? "" : j)}>
                      {j} {open === j ? "▴" : "▾"}
                    </button>
                  </td>
                  <td>{list.filter((r) => r.start <= now).length}</td>
                  <td>{next("時間")}</td>
                  <td>{next("天氣")}</td>
                  <td>{list.length}</td>
                </tr>
                {open === j && (
                  <tr>
                    <td colSpan={5}>{list.map(render)}</td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
function Missions({ s, save, now, alerts, data }) {
  const [limit, L] = useState(45);
  const rows = useMemo(() => {
    const list =
      s.mode === "任務庫"
        ? data.filter((c) => c.p === s.p).map((c) => ({ c }))
        : forecast(data, s.p, now, now + s.hours * hour, alerts);
    const k = rewards.indexOf(s.sort);
    const selected = list.filter(
      ({ c }) =>
        c.jobs.some((j) => s.jobs.includes(j)) &&
        (!s.only || subscribed(c, s)) &&
        (!s.chain || c.steps.length > 1) &&
        (!s.type || c.type === s.type) &&
        (!s.rank || c.steps.some((m) => m.rank === s.rank)) &&
        (!s.status || complete(c, s) === (s.status === "已完成")) &&
        (!s.reward || c.total[rewards.indexOf(s.reward)] > 0),
    );
    return selected.sort(
      (a, b) => (k >= 0 ? b.c.total[k] - a.c.total[k] : 0) || a.start - b.start || a.c.id - b.c.id,
    );
  }, [s, data, Math.floor(now / 1000)]);
  const render = (row) => <Mission key={row.c.id + "-" + row.start} {...{ row, s, save, now }} />;
  return (
    <>
      <div className="cx-row">
        {["時間軸", "職業表格", "任務庫"].map((mode) => (
          <button
            key={mode}
            aria-pressed={s.mode === mode}
            onClick={() => save({ mode, type: "" })}
          >
            {mode}
          </button>
        ))}
        <span>{rows.length} 筆 · 基礎報酬，不含評價加成</span>
      </div>
      <details className="cx-panel">
        <summary>
          篩選與排序 · {s.jobs.length} 個職業{" "}
          {[
            s.type,
            s.rank,
            s.status,
            s.reward,
            s.sort && s.sort + " ↓",
            s.only && "已設定提醒",
            s.chain && "連續任務",
          ]
            .filter(Boolean)
            .join(" · ")}
        </summary>
        <div className="cx-row">
          {[
            ["全選", jobs],
            ["生產", jobs.slice(0, 8)],
            ["採集", jobs.slice(8)],
            ["清空", []],
          ].map(([name, v]) => (
            <button key={name} onClick={() => save({ jobs: v })}>
              {name}
            </button>
          ))}
        </div>
        <Choices items={jobs} value={s.jobs} set={(jobs) => save({ jobs })} />
        <div className="cx-row">
          <Select
            label="類型"
            items={
              s.mode === "任務庫" ? ["時間", "天氣", "緊急", "一般"] : ["時間", "天氣", "緊急"]
            }
            value={s.type}
            set={(type) => save({ type })}
          />
          <Select
            label="難度"
            items={[...ranks.slice(1), "緊急"]}
            value={s.rank}
            set={(rank) => save({ rank })}
          />
          <Select
            label="完成狀態"
            items={["已完成", "未完成"]}
            value={s.status}
            set={(status) => save({ status })}
          />
          <Select
            label="含報酬"
            items={rewards}
            value={s.reward}
            set={(reward) => save({ reward })}
          />
          <label>
            排序{" "}
            <select value={s.sort} onChange={(e) => save({ sort: e.target.value })}>
              <option value="">預設</option>
              {rewards.map((x) => (
                <option key={x} value={x}>
                  {x} ↓
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={s.only} onChange={() => save({ only: !s.only })} />
            已設定提醒
          </label>
          <label>
            <input type="checkbox" checked={s.chain} onChange={() => save({ chain: !s.chain })} />
            連續任務
          </label>
          <button
            onClick={() =>
              save({
                jobs,
                type: "",
                rank: "",
                status: "",
                reward: "",
                sort: "",
                only: false,
                chain: false,
              })
            }
          >
            重設篩選
          </button>
        </div>
      </details>
      {!rows.length ? (
        <p>目前無符合條件的任務。可重設篩選、延長預報或到任務庫查看所有任務。</p>
      ) : s.mode === "職業表格" ? (
        <JobTable selected={s.jobs} {...{ rows, render, now }} />
      ) : (
        <>
          {rows.slice(0, limit).map(render)}
          {limit < rows.length && <button onClick={() => L(limit + 45)}>顯示更多</button>}
        </>
      )}
    </>
  );
}
export default function Cosmic({ active, settings }) {
  const [s, S] = useState(null),
    [now, N] = useState(Date.now),
    [data, setData] = useState(null),
    [err, E] = useState(""),
    [msg, M] = useState(""),
    [retry, R] = useState(0);
  useEffect(() => {
    function sync() {
      try {
        const r = store.read();
        S(r.data);
        if (r.recovered) M("已從備份復原");
      } catch {
        S(initial());
        M("無法讀取紀錄，暫用預設設定");
      }
    }
    try {
      if (active || localStorage.getItem("clamuger-cosmic")) sync();
    } catch {
      if (active) sync();
    }
    return store.subscribe(window, sync);
  }, [active]);
  function save(patch) {
    const next = { ...s, ...patch };
    try {
      store.write(next);
    } catch {
      M("儲存失敗，請檢查空間或重新載入以同步其他分頁。");
    }
    S(next);
  }
  const enabled =
    active ||
    !!(s?.reminders && (s.eventNotice || s.watch.length || s.roles.length || s.sky.length));
  useEffect(() => {
    if (!enabled || data) return;
    E("");
    loadCatalog()
      .then(setData)
      .catch((e) => E(e.message));
  }, [enabled, retry]);
  useEffect(() => {
    if (!enabled || !s) return;
    let last = Date.now();
    function tick() {
      const t = Date.now();
      if (active) N(t);
      const notes = notices(data || [], s, Math.max(last, t - 60000), t);
      last = t;
      if (!notes.length) return;
      const body = notes.join("、");
      M(body);
      if (s.sound) play(s.volume).catch(() => M(body + " · 請點試聽啟用音效"));
      if (s.desktop)
        try {
          new Notification("宇宙探索預報", { body });
        } catch {
          M(body + " · 無法顯示桌面通知");
        }
    }
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [enabled, active, data, s]);
  const toast = msg && (
    <div role="status" className="cx-toast">
      {msg} <button onClick={() => M("")}>關閉</button>
    </div>
  );
  if (!active || !s) return toast || null;
  if (settings)
    return (
      <section className="cosmic cx-settings">
        {toast}
        <div className="cx-row">
          <button onClick={() => (location.hash = "/cosmic")}>← 返回預報</button>
          <h1>音效與提醒</h1>
          <Switch {...{ s, save }} />
        </div>
        <p>{s.reminders ? "變更會自動儲存。" : "已暫停所有提醒，設定與訂閱仍會保留。"}</p>
        <Sound s={s} save={save} message={M} />
        <Alerts s={s} save={save} message={M} />
      </section>
    );
  const p = planets[s.p],
    log = s.log.filter((r) => r.world === s.world && r.p === s.p);
  const alerts = log.filter((r) => p.events.includes(r.type));
  const current = alerts.filter((r) => r.at <= now && r.at + 1200000 > now).at(-1);
  const skies = sky(s.p, now, now + s.hours * hour);
  return (
    <section className="cosmic">
      {toast}
      <div className="cx-row">
        <h1>宇宙探索預報</h1>
        <span>
          艾 {et(now)}　本 {time(now).slice(0, 5)}
        </span>
      </div>
      <div className="cx-row">
        {planets.map(({ name }, i) => (
          <button key={i} aria-pressed={s.p === i} onClick={() => save({ p: i })}>
            {name}
          </button>
        ))}
        <select
          aria-label="預報範圍"
          value={s.hours}
          onChange={(e) => save({ hours: +e.target.value })}
        >
          {[1, 3, 6, 12, 24].map((h) => (
            <option key={h} value={h}>
              未來 {h} 小時
            </option>
          ))}
        </select>
        <div className="cx-actions">
          <Switch {...{ s, save }} />
          <button aria-label="音效與提醒設定" onClick={() => (location.hash = "/cosmic/settings")}>
            ⚙ 設定
          </button>
        </div>
      </div>
      <div className="cx-sky">
        <div>
          <small>{current ? "已登錄緊急天氣" : "目前一般天氣"}</small>
          <strong>
            <Weather name={current?.type || skies[0].name} />
          </strong>
          <span>
            {left((current ? current.at + 1200000 : (Math.floor(now / period) + 1) * period) - now)}{" "}
            後{current ? "結束" : "更新"}
          </span>
        </div>
        <div className="cx-strip">
          {skies.map((w, i) => (
            <div key={w.start}>
              <small>{i ? time(w.start) : current ? "原預報" : "現在"}</small>
              <b>
                <Weather name={w.name} />
              </b>
            </div>
          ))}
        </div>
      </div>
      <p>一般預報可能被緊急事件覆蓋。請登錄遊戲公告以更新天氣任務與緊急任務。</p>
      <Events key={s.p + "-" + s.world} {...{ s, save, now, log }} />

      {data ? (
        <Missions {...{ s, save, now, alerts, data }} />
      ) : err ? (
        <p role="alert">
          任務載入失敗 · {err} <button onClick={() => R(retry + 1)}>重試</button>
        </p>
      ) : (
        <p>正在核對繁中服任務資料…</p>
      )}
    </section>
  );
}
