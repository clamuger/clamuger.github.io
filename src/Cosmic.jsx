import React, { useEffect, useState, useMemo } from "react";
import { createStore } from "../core/store.js";
import {
  planets,
  progress, progressKey, unlocked,
  jobs,
  isPlus,
  target,
  plusChains,
  hour,
  et,
  loadCatalog,
  forecast,
  complete,
  subscribed,
  notices,
} from "./cosmic.js";
import { projects, unlockLevel } from "./cosmicStages.js";
import "./cosmic.css";
import CosmicResearch, { researchDefaults } from "./CosmicResearch.jsx";

const initial = () => ({
  p: 1,
  world: "陸行鳥",
  progress: {},
  hours: 3,
  mode: "時間軸",
  jobs: ["烹調"],
  type: "",
  status: "",
  sort: "",
  only: false,
  chain: false,
  done: [],
  watch: [],
  roles: [],
  log: [],
  lead: 60,
  skip: true,
  reminders: true,
  sound: false,
  volume: 40,
  desktop: false,
  research: researchDefaults(),
});
const store = createStore({
  key: "clamuger-cosmic",
  initial,
  migrations: [
    (v) => v,
    (v) => ({ reminders: true, ...v }),
    (v) => ({
      ...initial(), world: v.world, hours: v.hours, log: v.log, done: v.done,
      jobs: v.jobs.length && v.jobs.length < jobs.length ? v.jobs : ["烹調"],
      watch: v.watch, roles: v.roles, lead: v.lead, skip: v.skip,
      reminders: v.reminders, sound: v.sound, volume: v.volume, desktop: v.desktop,
    }),
    (v) => v.mode === "職業表格" ? { ...v, mode: "時間軸" } : v,
    (v) => ({ ...v, progress: {} }),
    (v) => ({ ...v, research: researchDefaults() }),
  ],
  validate: (v) =>
    v &&
    v.progress && Object.values(v.progress).every(Number.isInteger) &&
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
function Progress({ s, save, hidden }) {
  const list = projects[s.p];
  const key = progressKey(s);
  const id = s.stages?.[key];
  const project = list.find(p => p.stages.some(stage => stage.id === id));
  const stage = project?.stages.find(item => item.id === id);
  const previous = s.p
    ? { 12: "超級光能站竣工前", 13: "超級光能站已竣工", 14: "冷卻熔融玻璃大作戰已完成" }
    : { 0: "穿行威隧道竣工前", 8: "穿行威隧道已竣工", 13: "月底升降梯已竣工" };
  function choose(id) {
    save({
      stages: { ...s.stages, [key]: id },
      progress: { ...s.progress, [key]: unlockLevel(id) },
    });
  }
  return (
    <details className="cx-panel cx-progress">
      <summary>建設進度 · {planets[s.p].name} · {stage ? project.name + " · " + stage.status : "尚未指定工程"}{hidden != null && " · 隱藏 " + hidden + " 組"}</summary>
      <div className="cx-row">
        <label>建設工程{" "}
          <select value={project?.stages[0].id ?? ""} onChange={e => choose(+e.target.value)}>
            {!project && <option value="" disabled>依遊戲畫面選擇</option>}
            {list.map(({ name, stages }) => <option key={stages[0].id} value={stages[0].id}>{name}</option>)}
          </select>
        </label>
        {project && <label>工程狀態{" "}
          <select value={id} onChange={e => choose(+e.target.value)}>
            {project.stages.map(item => <option key={item.id} value={item.id}>{item.status}</option>)}
          </select>
        </label>}
      </div>
      <small>{!stage && "目前套用「" + previous[progress(s)] + "」的解鎖條件。"}
        請對照遊戲中的工程名稱與狀態選擇。未標次數時，選擇對應的物資或施工狀態。設定依星球儲存在此裝置。未解鎖的高難＋不顯示也不提醒，訂閱會保留。隱藏數含所有職業。</small>
    </details>
  );
}
function Events({ s, save, now, log }) {
  const types = planets[s.p].events;
  const [type, setType] = useState(types[0]),
    [date, D] = useState("");
  function add(at) {
    const entry = {
      p: s.p,
      world: s.world,
      at,
      type,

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
        緊急天氣修正
      </summary>
      <p>依遊戲公告登錄開場時間，扣除受影響的 20 分鐘天氣限定時段。僅儲存在此裝置。</p>
      <div className="cx-row">
        <select
          aria-label="事件"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          {types.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button onClick={() => add(Date.now())}>剛剛開始</button>
        <button onClick={() => D(inputDate(Date.now() + 300000))}>填入 5 分鐘後</button>
        <label>
          開場時間{" "}
          <input type="datetime-local" step="1" value={date} onChange={(e) => D(e.target.value)} />
        </label>
        <button disabled={!Number.isFinite(Date.parse(date))} onClick={() => add(Date.parse(date))}>
          登錄時間
        </button>
      </div>
      <div className="cx-log">
        {[...log].reverse().map((r) => (
          <div className="cx-row" key={r.at}>
            {time(r.at, true)}　{r.type}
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
function Toggle({ label, ariaLabel = label, checked, onClick }) {
  return (
    <button className="cx-switch" aria-label={ariaLabel} role="switch"
      aria-checked={checked} onClick={onClick}>
      <span aria-hidden="true" />
      {label} {checked ? "ON" : "OFF"}
    </button>
  );
}
function Switch({ s, save }) {
  return <Toggle label="提醒" ariaLabel="提醒總開關" checked={s.reminders}
    onClick={() => save({ reminders: !s.reminders })} />;
}
function Alerts({ s, save, message, data }) {
  const [testing, setTesting] = useState(false);
  const enabled = s.desktop && window.Notification?.permission === "granted";
  useEffect(() => {
    if (!testing || !enabled) return;
    const timer = setTimeout(() => {
      try {
        new Notification("宇宙探索預報", { body: "桌面通知測試成功" });
      } catch {
        message("無法顯示桌面通知，請檢查瀏覽器與系統設定");
      }
      setTesting(false);
    }, 5000);
    return () => clearTimeout(timer);
  }, [testing, enabled, message]);
  async function desktop() {
    if (enabled) {
      setTesting(false);
      return save({ desktop: false });
    }
    if (!window.Notification) return message("此瀏覽器不支援桌面通知");
    try {
      if (await Notification.requestPermission() === "granted") return save({ desktop: true });
    } catch {}
    message("請在瀏覽器的網站設定中允許通知");
  }
  return (
    <div className="cx-panel">
      <h2>
        {planets[s.p].name} · 高難＋提醒 · {data?.filter(c => c.p === s.p && s.watch.includes(c.id)).length ?? 0} 個任務、{s.roles.length} 個職業
      </h2>
      <p>只提醒目前星球的高難＋。連續任務會在首關開放時提醒。請保持工具箱分頁開啟，背景分頁休眠可能延遲提醒。</p>
      <Choices items={jobs} value={s.roles} set={(roles) => save({ roles })} />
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
          略過已勾選完成的高難＋
        </label>
        <Toggle label="桌面通知" checked={enabled} onClick={desktop} />
        {enabled && <button onClick={() => setTesting(!testing)}>
          {testing ? "取消測試" : "5 秒後測試通知"}
        </button>}
      </div>
      <small>系統決定通知位置。遊戲或全螢幕模式可能隱藏橫幅。{testing && "請保持此頁開啟，切回遊戲查看。"}</small>
    </div>
  );
}
function tickets(n) {
  return n ? "票據　銅 " + n + "  ·  銀 " + n * 4 + "  ·  金 " + n * 5 : "";
}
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
  const day = (t) => new Date(t).toDateString() === new Date(now).toDateString() ? "" : t < now ? "昨日 " : "明日 ";
  return (
    <div className={live ? "cx-clock live" : "cx-clock"}>
      <strong>
        {live ? "剩餘" : "距開放"} {left((live ? end : start) - now)}
      </strong>
      {live && <progress aria-label="剩餘可接取時間" max={end - start} value={end - now} />}
      <small>
        {day(start)}
        {clock(start)} – {day(start) !== day(end) ? day(end) : ""}
        {clock(end)}
      </small>
    </div>
  );
}
function Mission({ row, s, save, now }) {
  const { c, start, end } = row,
    goal = target(c);
  const before = c.steps.slice(0, c.steps.indexOf(goal));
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
    <article className="cx-mission" aria-label={goal.name}>
      {start != null ? (
        <Countdown {...{ start, end, now }} />
      ) : (
        <div>
          {c.type}
          {c.type === "一般" && <small>依角色進度</small>}
        </div>
      )}
      <div>
        <b>{c.jobs.join("＋")}</b>
        <small>{c.required ? <Weather name={c.required} /> : c.label}</small>
      </div>
      <div>
        {check(goal)}
        {goal.id === 877 && <small>法恩娜開拓紀錄 14 解鎖最後一關</small>}
        {before.length > 0 && (
          <small>首關起依序完成　{before.map(m => m.name + "（金牌 " + m.gold + "）").join(" → ")}</small>
        )}
        {goal.amounts[0] > 0 && (
          <small className="cx-accent">
            {tickets(goal.amounts[0])}
            {c.total[0] > goal.amounts[0] && "　全鏈金牌共 " + c.total[0] * 5 + " 張"}
          </small>
        )}
        {c.steps.length > 1 && (
          <details>
            <summary>查看 {c.steps.length} 階段 · 前一關金牌解鎖下一關</summary>
            <ol>
              {c.steps.map((m, i) => (
                <li key={m.id}>
                  {isPlus(m) && m !== goal ? check(m) : m.name}
                  {m.gold > 0 && "（金牌 " + m.gold + "）"}
                  {m.amounts[0] > 0 && <small>{tickets(m.amounts[0])}</small>}
                </li>
              ))}
            </ol>
          </details>
        )}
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
function Missions({ s, save, now, alerts, data }) {
  const [limit, L] = useState(45);
  const rows = useMemo(() => {
    const list =
      s.mode === "任務庫"
        ? data.filter((c) => c.p === s.p).map((c) => ({ c }))
        : forecast(data, s.p, now, now + s.hours * hour, alerts);

    const selected = list.filter(
      ({ c }) =>
        c.jobs.some((j) => s.jobs.includes(j)) &&
        (!s.only || subscribed(c, s)) &&
        (!s.chain || c.steps.length > 1) &&
        (!s.type || c.type === s.type) &&
        (!s.status || complete(c, s) === (s.status === "已完成")),
    );
    return selected.sort(
      (a, b) => (s.sort ? b.c.total[0] - a.c.total[0] : 0) || a.start - b.start || a.c.id - b.c.id,
    );
  }, [s, data, Math.floor(now / 1000)]);
  const render = (row) => <Mission key={row.c.id + "-" + row.start} {...{ row, s, save, now }} />;
  return (
    <>
      <div className="cx-row">
        {["時間軸", "任務庫"].map((mode) => (
          <button
            key={mode}
            aria-pressed={s.mode === mode}
            onClick={() => save({ mode, type: "" })}
          >
            {mode}
          </button>
        ))}
        <span>{rows.length} 筆 · {s.p ? "連續任務以首關開放時間預報" : "渴望灣不發法恩娜票據"}</span>
      </div>
      <details className="cx-panel">
        <summary>
          篩選與排序 · {s.jobs.length === 1 ? s.jobs[0] : s.jobs.length + " 個職業"}{" "}
          {[
            s.type,
            s.status,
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
            items={s.mode === "任務庫" && !s.p ? ["時間", "天氣", "一般"] : ["時間", "天氣"]}
            value={s.type}
            set={(type) => save({ type })}
          />
          <Select
            label="完成狀態"
            items={["已完成", "未完成"]}
            value={s.status}
            set={(status) => save({ status })}
          />
          {s.p === 1 && (
            <label>
              排序{" "}
              <select value={s.sort} onChange={(e) => save({ sort: e.target.value })}>
                <option value="">預設</option>
                <option value="整鏈票據">整鏈票據 ↓</option>
              </select>
            </label>
          )}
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
                jobs: ["烹調"],
                type: "",
                status: "",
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
        <p>目前無符合條件的任務。可重設篩選、延長預報或到任務庫查看高難＋。</p>
      ) : (
        <>
          {rows.slice(0, limit).map(render)}
          {limit < rows.length && <button onClick={() => L(limit + 45)}>顯示更多</button>}
        </>
      )}
    </>
  );
}
export default function Cosmic({ active, settings, nav }) {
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
    !!(s?.reminders && (s.sound || s.desktop) && (s.watch.length || s.roles.length));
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
      if (!s.sound && !s.desktop) return;
      const notes = notices(data || [], s, Math.max(last, t - 60000), t);
      last = t;
      if (!notes.length) return;
      if (s.sound) play(s.volume).catch(() => M("請在預報設定點選「試聽」啟用音效"));
      if (s.desktop && window.Notification?.permission === "granted")
        try {
          new Notification("宇宙探索預報", { body: notes.join("、") });
        } catch {
          M("無法顯示桌面通知，請檢查瀏覽器與系統設定");
        }
    }
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [enabled, active, data, s]);
  const feedback = msg && (
    <div role="status" className="cx-panel cx-row">
      {msg} <button onClick={() => M("")}>關閉</button>
    </div>
  );
  if (!active || !s) return null;
  const plus = data && plusChains(data);
  const available = plus && unlocked(plus, s);
  if (settings)
    return (
      <section className="cosmic cx-settings">
        {feedback}
        <div className="cx-row">
          <button onClick={() => nav("cosmic")}>← 返回預報</button>
          <h1>預報設定</h1>
          <Switch {...{ s, save }} />
        </div>
        <p>{s.reminders ? "變更會自動儲存。" : "已暫停所有提醒，設定與訂閱仍會保留。"}</p>
        <Progress key={s.p} s={s} save={save}
          hidden={plus && plus.filter(c => c.p === s.p).length - available.length} />
        <Sound s={s} save={save} message={M} />
        <Alerts data={available} s={s} save={save} message={M} />
      </section>
    );
  const p = planets[s.p],
    log = s.log.filter((r) => r.world === s.world && r.p === s.p);
  const alerts = log.filter((r) => p.events.includes(r.type));
  return (
    <section className="cosmic">
      {feedback}
      <div className="cx-row">
        <h1>{s.mode === "宇宙工具升級" ? "宇宙工具升級" : "高難＋預報"}</h1>
        <span>
          艾 {et(now)}　本 {time(now).slice(0, 5)}
        </span>
      </div>
      <div className="cx-row">
        {planets.map(({ name }, i) => (
          <button key={i} aria-pressed={s.p === i} onClick={() => save({ p: i, type: "", sort: "" })}>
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
          <button aria-label="預報設定" onClick={() => nav("cosmicSettings")}>
            ⚙ 設定
          </button>
        </div>
      </div>
      <div className="cx-row">
        <button aria-pressed={s.mode !== "宇宙工具升級"} onClick={() => save({mode:"時間軸", type:""})}>高難＋預報</button>
        <button aria-pressed={s.mode === "宇宙工具升級"} onClick={() => save({mode:"宇宙工具升級"})}>宇宙工具升級</button>
      </div>
      {data ? (
        <>
          {s.mode === "宇宙工具升級" ? <>
            <Progress key={s.p} s={s} save={save} />
            <CosmicResearch {...{s, save, data, now, alerts}} />
          </> : <Missions {...{ s, save, now, alerts }} data={available} />}
          <Events key={s.p + "-" + s.world} {...{ s, save, now, log: alerts }} />
        </>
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

