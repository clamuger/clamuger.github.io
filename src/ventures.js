import { request } from "./request.js";
import Papa from "papaparse";
export const version = "8adc04cbe4eb469017025a80d9a439451805523d";
const hashes = {
  SubmarineExploration: "f1de61ca26ef3c6cd47cf9d5d12cee09e2d7ef7315cf454a4e685187019d4953",
  SubmarineMap: "ecbee1e91513fca9832add1f9fa0c1ce685c3f156f9f00307f243639df0e211d",
  SubmarinePart: "7d1b962da02dc5e4f609445e1465086ab6d6b094bdf69bdc8baab0dcca596ee6",
  SubmarineRank: "0f7b39ac9d887856be4326a3641960cd3be45172d113a0dd6e5b9553aae68d06",

  ClassJobCategory: "9f165a88888e185d2fb87b5d9ba654862701621f600d22bcb8e127feaffba4f4",
  GCScripShopItem: "6ca332c35c477e276e5c7c93f9c4585567428abdcde953e6d8cc65cb0e9cc0c0",
  GCScripShopCategory: "3ff9b6f5e10f37a0d8fbc5133045881168ba1df12b4665303219c050afac4133",
  WKSEmergencyMission: "a4efa5826a1c34424e96237f7b4cd60c62e5c9a6b3c82cfca68563acf64fc5c5",
  WKSEmergencyMissionGroup: "8cf861ea7540e314ea30e5e9de8537107ed2fc90b6df98809f7f6fd903c7d33a",
  WKSMissionLotterySpecialCond: "0c0eef2d7fc5a5b990df72f62b1426929174035d47788ce91eb7383b9a1cf2fb",
  WKSMissionReward: "90efd9b532a334346d728e499f61e7583528e1a410d9eeb24b2601bc9de0cd8b",
  WKSCosmoToolDataAmount: "f9b7a01833e2bf69babb9c9324aa2939f5f65499c4d5bd9a301d8545c211e6b3",
  WKSMissionUnit: "9ba37bb759b6a2eda837b1095daca88261c67b964f91ca1866e0aefaf0ed80de",
  Recipe: "940c1e225f7bf58781dd119bff66dbdd35aa78c68de0e65f72a8f175f8a852be",
  RecipeLevelTable: "4a1e15aaf315a5b9b83128bb565b801eb928ea02c6041ce897f64381268a9edf",
  Item: "f60cc66cfc99bf1ff485bd012c29909e934e1f9c4f037a81d0eab94e17385559",
  RetainerTask:
    "1edb6d4cf1f1a5a8b667de5633a2248d55f3cc477b527b374c2ef950314d61da",
  RetainerTaskNormal:
    "d1f774420858bbc31d340d05f7adff65c8c746d83ca76e797521490a13d6adae",
};
export async function read(sheet, visit) {
  const url = `https://raw.githubusercontent.com/thewakingsands/ffxiv-datamining-tc/${version}/${sheet}.csv`;
  const bytes = await request(url, `任務資料 ${sheet}.csv`, 60000, "arrayBuffer");
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  if (
    Array.from(digest, (x) => x.toString(16).padStart(2, "0")).join("") !==
    hashes[sheet]
  )
    throw Error("資料校驗失敗");
  Papa.parse(new TextDecoder().decode(bytes), {
    delimiter: ",",
    step: ({ data }) => {
      if (+data[0] > 0 || (sheet === "SubmarineExploration" && data[0] === "0")) visit(data);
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

