import Papa from "papaparse";
export const version = "8adc04cbe4eb469017025a80d9a439451805523d";
const hashes = {
  Recipe: "940c1e225f7bf58781dd119bff66dbdd35aa78c68de0e65f72a8f175f8a852be",
  RecipeLevelTable: "4a1e15aaf315a5b9b83128bb565b801eb928ea02c6041ce897f64381268a9edf",
  Item: "f60cc66cfc99bf1ff485bd012c29909e934e1f9c4f037a81d0eab94e17385559",
  RetainerTask:
    "1edb6d4cf1f1a5a8b667de5633a2248d55f3cc477b527b374c2ef950314d61da",
  RetainerTaskNormal:
    "d1f774420858bbc31d340d05f7adff65c8c746d83ca76e797521490a13d6adae",
};
export async function read(sheet, visit) {
  const res = await fetch(
    "https://raw.githubusercontent.com/thewakingsands/ffxiv-datamining-tc/" +
      version +
      "/" +
      sheet +
      ".csv",
    { signal: AbortSignal.timeout(60000) },
  );
  if (!res.ok) throw Error("任務資料 HTTP " + res.status);
  const bytes = await res.arrayBuffer();
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (
    Array.from(digest, (x) => x.toString(16).padStart(2, "0")).join("") !==
    hashes[sheet]
  )
    throw Error("資料校驗失敗");
  Papa.parse(new TextDecoder().decode(bytes), {
    delimiter: ",",
    step: ({ data }) => {
      if (+data[0] > 0) visit(data);
    },
  });
}
const jobs = { 34: "戰鬥", 17: "採礦", 18: "園藝", 19: "捕魚" };
export async function loadItems() {
  try {
    const cached = JSON.parse(localStorage.getItem(version));
    if (cached?.length === 971 && cached.every((item) => item?.icon > 0)) return cached;
  } catch {}
  const tasks = [],
    normal = new Map(),
    names = new Map();
  await Promise.all([
    read("RetainerTask", (r) => {
      if (r[1] === "False" && jobs[r[2]])
        tasks.push({ job: jobs[r[2]], level: +r[3], task: +r[14] });
    }),
    read("RetainerTaskNormal", (r) =>
      normal.set(+r[0], {
        id: +r[1],
        qty: Math.max(...r.slice(2, 7).map(Number)),
      }),
    ),
    read("Item", (r) => names.set(+r[0], { name: r[10], icon: +r[11] })),
  ]);
  const items = tasks
    .filter((x) => x.task)
    .map(({ task, ...row }) => {
      const { id, qty } = normal.get(task);
      return { ...row, id, qty, ...names.get(id) };
    })
    .filter((x) => x.id);
  if (
    items.length !== 971 ||
    items.some((x) => !x.name || !(x.qty > 0 && x.level > 0)) ||
    new Set(items.map((x) => x.job + x.id)).size !== 971
  )
    throw Error("任務資料不完整");
  try {
    localStorage.setItem(version, JSON.stringify(items));
  } catch {}
  return items;
}
