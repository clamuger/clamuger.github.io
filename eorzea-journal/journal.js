import "../core/release-log.js";
import { createStore } from "../core/store.js";
import {
  done,
  cycle,
  today,
  offset,
  presets as schedules,
} from "../core/game-time.js";
import {
  catalog,
  valid,
  migrateLegacy,
  compare,
  canMove,
  move,
} from "./tasks.js";

document.querySelector("footer").append(document.createElement("release-log"));

const $ = (id) => document.getElementById(id),
  days = "日一二三四五六",
  pad = (n) => String(n).padStart(2, "0"),
  esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
let items = [],
  filter = 0,
  editing = -1,
  stamp = "";
function priorityOptions(value) {
  return [2, 1, 0]
    .map(
      (n) =>
        `<option value="${n}" ${value === n ? "selected" : ""}>${"低中高"[n]}</option>`,
    )
    .join("");
}
$("priority").innerHTML = priorityOptions(1);
function priorityMenu(t, i) {
  return `<select class="priority p${t.priority}" aria-label="優先順序" onchange="prioritize(${i},this.value)">${priorityOptions(t.priority)}</select>`;
}
let dirty = false,
  template = null,
  drag = null,
  store;
function storageError() {
  $("storageStatus").textContent = "尚未儲存";
  $("warn").textContent =
    "無法讀寫清單，請先匯出備份再關閉。原有資料不會被預設清單取代。";
}
function loadJournal() {
  const { data, recovered } = store.read();
  items = data;
  $("warn").textContent = recovered ? "已從此瀏覽器的自動備份還原清單。" : "";
}
try {
  store = createStore({
    key: "ffxiv.journal",
    legacyKey: "eorzea-journal-v1",
    initial: () => [],
    validate: valid,
    migrations: [migrateLegacy],
  });
  loadJournal();
  store.subscribe(window, syncJournal);
} catch {
  storageError();
}
function save() {
  dirty = true;
  try {
    store.write(items);
    dirty = false;
    $("storageStatus").textContent = "已儲存於此瀏覽器";
    $("warn").textContent = "";
  } catch {
    storageError();
  }
  render();
}
function syncJournal() {
  if (dirty || drag || document.querySelector("dialog[open]")) return;
  try {
    if (store.changed()) {
      loadJournal();
      render();
    }
  } catch {
    storageError();
  }
}
for (const dialog of document.querySelectorAll("dialog"))
  dialog.addEventListener("close", syncJournal);
$("undo").onclick = () => {
  try {
    const entries = store.snapshots();
    $("records").innerHTML =
      entries
        .map(
          ({ at, data }, i) =>
            `<div class="row"><span class="name">${new Date(at).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", hour12: false })}<br><small>${data.length} 項 · 心願 ${data.filter((x) => x.kind === "once").length} 項</small></span><button class="snapshot" data-index="${i}">還原</button></div>`,
        )
        .join("") || "<p>尚無變更紀錄</p>";
    $("records").onclick = (e) => {
      const index = e.target.dataset.index;
      if (index === undefined || !confirm("用這份紀錄還原整份手帳？")) return;
      items = entries[index].data;
      $("history").close();
      filter = 0;
      save();
    };
    $("history").showModal();
  } catch {
    alert("無法讀取歷史紀錄。");
  }
};
$("browse").onclick = () => {
  $("choices").innerHTML = catalog
    .map((t, i) => {
      const exists = items.some((x) => x.source === t.id);
      return `<div class="row"><span class="name">${esc(t.name)}<br><small>${t.kind === "daily" ? "每日" : "週" + days[t.day]} ${t.time}</small></span><button data-index="${i}" ${exists ? "disabled" : ""}>${exists ? "已加入" : "＋ 加入"}</button></div>`;
    })
    .join("");
  $("library").showModal();
};
$("choices").onclick = (e) => {
  const t = catalog[e.target.dataset.index];
  if (!t) return;
  $("library").close();
  edit(-1, t.kind, t);
};
function archive(i) {
  items[i].archived = !items[i].archived;
  save();
}
function view(n) {
  filter = n;
  render();
}
function prioritize(i, value) {
  items[i].priority = Number(value);
  save();
}
function grip(i) {
  return `<button class="bare grip" data-index="${i}" title="拖曳或使用上下鍵排序" aria-label="調整順序">⠿</button>`;
}
function targetAt(e) {
  const handle = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest(".row,.timer")
    ?.querySelector(".grip");
  const to = Number(handle?.dataset.index);
  return canMove(items[drag.from], items[to]) ? to : null;
}
function clearDrag() {
  document
    .querySelectorAll(".moving,.over")
    .forEach((el) => el.classList.remove("moving", "over", "after"));
  drag = null;
  queueMicrotask(syncJournal);
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.matches(".grip") || e.button !== 0 || drag) return;
  drag = { from: Number(e.target.dataset.index), pointer: e.pointerId };
  e.target.setPointerCapture(e.pointerId);
  e.target.closest(".row,.timer").classList.add("moving");
});
document.addEventListener("pointermove", (e) => {
  if (drag?.pointer !== e.pointerId) return;
  document.querySelector(".over")?.classList.remove("over", "after");
  const to = targetAt(e);
  if (to === null) return;
  const row = document
    .querySelector(`.grip[data-index="${to}"]`)
    .closest(".row,.timer");
  row.classList.add("over");
  row.classList.toggle("after", to > drag.from);
});
document.addEventListener("pointerup", (e) => {
  if (drag?.pointer !== e.pointerId) return;
  const to = targetAt(e),
    from = drag.from;
  clearDrag();
  if (to !== null && move(items, from, to)) save();
});
document.addEventListener("pointercancel", clearDrag);
window.addEventListener("blur", () => {
  if (drag) clearDrag();
});
document.addEventListener("keydown", (e) => {
  if (!e.target.matches(".grip") || !["ArrowUp", "ArrowDown"].includes(e.key))
    return;
  e.preventDefault();
  const handles = [...e.target.closest("section").querySelectorAll(".grip")];
  const target =
    handles[handles.indexOf(e.target) + (e.key === "ArrowUp" ? -1 : 1)];
  if (
    target &&
    move(items, Number(e.target.dataset.index), Number(target.dataset.index))
  ) {
    save();
    document
      .querySelector(`.grip[data-index="${target.dataset.index}"]`)
      .focus();
  }
});
function toggle(i) {
  let t = items[i];
  t.done = done(t) ? null : cycle(t);
  save();
}
function block(k, title) {
  let a = items.filter(
    (t) =>
      t.kind === k &&
      t.archived === (filter === 4) &&
      (filter !== 1 || !done(t)) &&
      (filter !== 2 || k === "daily" || t.day === today()),
  );
  a.sort(compare);
  let html = a
    .map((t) => {
      let i = items.indexOf(t),
        ok = done(t),
        w = k === "weekly";
      if (t.archived)
        return `<div class="row"><span class="name">${esc(t.name)}</span><button class="archive" onclick="archive(${i})">取消封存</button></div>`;
      return `<div class="row ${ok ? "done" : ""}">${grip(i)}<button class="check" role="checkbox" aria-checked="${ok}" aria-label="切換完成狀態" onclick="toggle(${i})">${ok ? "✓" : ""}</button><button class="name" title="編輯" onclick="edit(${i})">${esc(t.name)}</button>${priorityMenu(t, i)}${ok && k === "once" ? `<button class="bare archive" onclick="archive(${i})">封存</button>` : ""}${k === "once" ? "" : `<span class="tag ${w && t.day === today() ? "now" : ""}">${w ? "週" + days[t.day] + " " : ""}${t.time}</span>`}<button class="bare" aria-label="編輯" onclick="edit(${i})">⋯</button></div>`;
    })
    .join("");
  if (filter === 4)
    return `<section><h2>已封存的心願</h2>${html || '<div class="empty">尚無封存的心願</div>'}</section>`;
  return `<section><h2><span>${title}</span><small>${a.filter(done).length} / ${a.length}　<button class="bare" onclick="edit(-1,'${k}')" aria-label="新增">＋</button></small></h2>${html || '<div class="empty">' + (k === "once" && !filter ? "按 ＋ 加入想做的事，可一次貼上多行。" : "目前沒有符合的事項") + "</div>"}</section>`;
}
function start(i) {
  let t = items[i];
  if (!t.mins) return edit(i);
  if (t.end > Date.now() && !confirm("重新開始倒數？")) return;
  t.end = Date.now() + t.mins * 60000;
  save();
}
function timers() {
  const active = items
    .filter((t) => t.kind === "timer")
    .sort((a, b) => b.priority - a.priority);
  if (!active.length || filter === 4) return "";
  return (
    '<section><h2><span>◷　倒數計時</span><button class="bare" onclick="edit(-1,\'timer\')">＋</button></h2>' +
    active
      .map((t) => {
        const i = items.indexOf(t);
        return `<div class="timer"><nav>${grip(i)}<button class="name" onclick="edit(${i})">${esc(t.name)}</button>${priorityMenu(t, i)}<button class="bare" onclick="edit(${i})">${t.mins ? Math.floor(t.mins / 60) + " 時 " + (t.mins % 60) + " 分" : "設定航程"}　⋯</button></nav><nav><span class="digits" id="count${i}"></span><button onclick="start(${i})">${!t.mins ? "設定" : t.end ? "重新計時" : "開始"}</button></nav></div>`;
      })
      .join("") +
    "</section>"
  );
}
function render() {
  $("tabs").innerHTML = ["全部", "未完成", "今日安排", "心願清單", "已封存"]
    .map(
      (s, i) =>
        `<button class="${filter === i ? "active" : ""}" onclick="view(${i})">${s}</button>`,
    )
    .join("");
  let a = items.filter((t) => ["daily", "weekly"].includes(t.kind)),
    n = a.filter(done).length;
  $("progress").textContent = "例行事項已完成 " + n + " / " + a.length;
  $("fill").style.width = (100 * n) / (a.length || 1) + "%";
  $("tasks").innerHTML =
    filter >= 3
      ? block("once", "✧　心願清單")
      : block("daily", "☀　每日事項") +
        block("weekly", "◇　每週事項") +
        "<small>拖曳 ⠿ 調整同優先順序的排列。完成的心願可手動封存。</small>";
  $("side").innerHTML =
    timers() + (filter >= 2 ? "" : block("once", "✧　心願清單"));
  if (!items.length && filter === 0 && !$("warn").textContent) {
    $("tasks").insertAdjacentHTML(
      "afterbegin",
      '<section class="empty">從任務庫挑選例行事項，或按「新增事項」寫下心願。<br><br><button id="openLibrary">開啟任務庫</button></section>',
    );
    $("openLibrary").onclick = () => $("browse").click();
  }
  stamp = signature();
  tick();
}
function signature() {
  return Math.floor((Date.now() + offset) / 60000);
}
function tick() {
  if (!drag && stamp !== signature()) return render();
  let now = Date.now(),
    d = new Date(now + offset);
  $("date").textContent =
    d.getUTCMonth() + 1 + " 月 " + d.getUTCDate() + " 日　週" + days[today()];
  $("clock").textContent = d.toISOString().slice(11, 19);
  $("et").textContent =
    "台灣時間　·　ET " + new Date((now * 144) / 7).toISOString().slice(11, 16);
  let count = 0;
  items.forEach((t, i) => {
    if (t.kind !== "timer") return;
    let e = $("count" + i),
      s = Math.ceil((t.end - now) / 1000),
      due = t.end && s <= 0;
    if (due) count++;
    if (!e) return;
    e.classList.toggle("due", !!due);
    e.textContent = !t.end
      ? "--:--:--"
      : due
        ? "已到時間"
        : [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
            .map(pad)
            .join(":");
  });
  document.title =
    (count ? "(" + count + ") 倒數到期 ｜ " : "") + "星曆 ｜ 艾奧傑亞手帳";
}
$("day").innerHTML = [...days]
  .map((d, i) => '<option value="' + i + '">星期' + d + "</option>")
  .join("");
$("presets").innerHTML = schedules
  .map(
    (t) =>
      `<button type="button" data-time="${t.time}" ${t.day === undefined ? "" : "data-day=" + t.day}>${t.name}<strong>${t.day === undefined ? "每日" : "週" + days[t.day]} ${t.time}</strong></button>`,
  )
  .join("");
const presets = document.querySelectorAll("#presets button");
for (const button of presets) {
  button.onclick = () => {
    const { day, time } = button.dataset;
    $("kind").value = day === undefined ? "daily" : "weekly";
    if (day !== undefined) $("day").value = day;
    $("time").value = time;
    fields();
  };
}
function highlightPreset() {
  const kind = $("kind").value;
  for (const button of presets) {
    const { day, time } = button.dataset;
    const matches =
      day === undefined
        ? kind === "daily"
        : kind === "weekly" && $("day").value === day;
    button.setAttribute(
      "aria-pressed",
      String(matches && $("time").value === time),
    );
  }
}
$("time").oninput = highlightPreset;
$("day").onchange = highlightPreset;
function fields() {
  highlightPreset();
  let k = $("kind").value;
  $("week").hidden = k !== "weekly";
  $("reset").hidden = !["daily", "weekly"].includes(k);
  $("duration").hidden = k !== "timer";
  for (let id of ["hours", "minutes"]) $(id).disabled = k !== "timer";
  $("time").disabled = $("reset").hidden;
}
$("kind").onchange = () => {
  if (editing < 0)
    $("time").value = $("kind").value === "daily" ? schedules[0].time : "00:00";
  fields();
};
function edit(i = -1, k = "once", source = null) {
  template = source;
  editing = i;
  let t = items[i] ||
    (source && { ...source, priority: 1, mins: 0 }) || {
      name: "",
      kind: k,
      priority: 1,
      day: today(),
      time: k === "daily" ? schedules[0].time : "00:00",
      mins: k === "timer" ? 60 : 0,
    };
  $("title").textContent = i < 0 ? "新增事項" : "編輯事項";
  $("caption").textContent = i < 0 ? "名稱（每行新增一項）" : "名稱";
  $("names").value = t.name;
  $("names").rows = i < 0 ? 4 : 1;
  for (let id of ["kind", "priority", "day", "time"]) $(id).value = t[id];
  $("hours").value = Math.floor(t.mins / 60);
  $("minutes").value = t.mins % 60;
  $("remove").hidden = i < 0;
  fields();
  $("modal").showModal();
}
$("form").onsubmit = (e) => {
  e.preventDefault();
  try {
    if (!dirty && store.changed()) {
      if (editing >= 0)
        return alert(
          "其他分頁已更新清單，請保留編輯內容後關閉視窗，再重新編輯。",
        );
      loadJournal();
    }
  } catch {
    storageError();
  }
  let names = $("names")
      .value.split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
    old = items[editing],
    k = $("kind").value,
    mins = +$("hours").value * 60 + +$("minutes").value;
  if (template && items.some((x) => x.source === template.id))
    return alert("此任務已加入。");
  if (!names.length || ((old || template) && names.length !== 1))
    return alert("請填寫名稱，編輯時限一項。");
  if (k === "timer" && !mins) return alert("請輸入至少 1 分鐘。");
  for (let name of names) {
    let t = {
      id: old?.id ?? crypto.randomUUID(),
      archived: false,
      source: old?.source ?? template?.id,
      name,
      kind: k,
      priority: Number($("priority").value),
      time: $("time").value,
      day: +$("day").value,
      mins: k === "timer" ? mins : 0,
      end: 0,
      done: null,
    };
    if (old) {
      if (old.kind === k && old.mins === t.mins) t.end = old.end;
      if (old.kind === k && done(old)) t.done = cycle(t);
      items[editing] = t;
    } else items.push(t);
  }
  $("modal").close();
  filter = k === "once" ? 3 : 0;
  save();
};
$("remove").onclick = () => {
  if (confirm("刪除「" + items[editing].name + "」？")) {
    items.splice(editing, 1);
    $("modal").close();
    save();
  }
};
function backup() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([store.encode(items)], { type: "application/json" }),
  );
  a.download = "星曆.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$("file").onchange = async (e) => {
  let f = e.target.files[0];
  if (!f) return;
  try {
    let a = store.decode(await f.text());
    if (confirm("用備份取代目前清單？")) {
      items = a;
      filter = 0;
      save();
    }
  } catch {
    alert("無法讀取備份");
  }
  e.target.value = "";
};
Object.assign(window, {
  $,
  toggle,
  edit,
  start,
  archive,
  view,
  prioritize,
  backup,
});
render();
setInterval(tick, 500);
