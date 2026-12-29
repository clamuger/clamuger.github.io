export const grades = "壹 貳 參 肆 伍 陸 柒 捌 玖 拾 拾壹 拾貳".split(" ");
// Item.csv Icon, from grade I to XII. Several stats share each design.
const icons = [
  [20221, 20222, 20223, 20224, 20258, 20267, 20274, 20279, 20284, 20289, 20297, 20298],
  [20225, 20226, 20227, 20228, 20259, 20265, 20275, 20280, 20282, 20287, 20293, 20294],
  [20213, 20214, 20215, 20216, 20256, 20262, 20273, 20278, 20281, 20286, 20291, 20292],
  [20201, 20202, 20203, 20204, 20253, 20270, 20271, 20276, 20285, 20290, 20299, 20300],
  [20209, 20210, 20211, 20212, 20255, 20266, 20272, 20277, 20283, 20288, 20295, 20296],
];
const iconGroup = {
  武略: 0, 雄略: 0, 神眼: 0,
  戰技: 1, 詠唱: 1,
  剛柔: 2, 信力: 2,
  名匠: 3, 巨匠: 3, 魔匠: 3,
  達識: 4, 博識: 4, 器識: 4,
};

// TC Item IDs in grade order. The first five grades are consecutive.
const series = [
  ["武略", 5669, 18019, 25188, 26729, 33919, 33932, 41759, 41772],
  ["雄略", 5674, 18020, 25189, 26730, 33920, 33933, 41760, 41773],
  ["神眼", 5664, 18018, 25187, 26728, 33918, 33931, 41758, 41771],
  ["戰技", 5714, 18028, 25197, 26738, 33928, 33941, 41768, 41781],
  ["詠唱", 5719, 18029, 25198, 26739, 33929, 33942, 41769, 41782],
  ["剛柔", 5679, 18021, 25190, 26731, 33921, 33934, 41761, 41774],
  ["信力", 5629, 18011, 25186, 26727, 33917, 33930, 41757, 41770],
  ["名匠", 5699, 18025, 25194, 26735, 33925, 33938, 41765, 41778],
  ["巨匠", 5709, 18027, 25196, 26737, 33927, 33940, 41767, 41780],
  ["魔匠", 5704, 18026, 25195, 26736, 33926, 33939, 41766, 41779],
  ["達識", 5684, 18022, 25191, 26732, 33922, 33935, 41762, 41775],
  ["博識", 5689, 18023, 25192, 26733, 33923, 33936, 41763, 41776],
  ["器識", 5694, 18024, 25193, 26734, 33924, 33937, 41764, 41777],
];
export const materia = grades.flatMap((label, i) =>
  series.map(([prefix, first, ...later]) => ({
    id: i < 5 ? first + i : later[i - 5],
    prefix,
    name: prefix + "魔晶石" + label + "型",
    category: prefix.endsWith("識") ? "大地採集" : prefix.endsWith("匠") ? "能工巧匠" : "戰鬥",
    grade: i + 1,
    icon: icons[iconGroup[prefix]][i],
  })),
);

export const types = series.map(([prefix]) => prefix);
export const groups = ["戰鬥", "能工巧匠", "大地採集"].map((label) => ({
  label,
  values: materia.filter((item) => item.grade === 1 && item.category === label)
    .map((item) => item.prefix),
}));

export function toggleChoice(selected, value, total) {
  if (selected.includes(value)) return selected.filter((x) => x !== value);
  return selected.length + 1 === total ? [] : [...selected, value];
}

// Compress large differences in sales while keeping the same scale across both tables.
export function salesHeat(volume, peak) {
  if (!Number.isFinite(volume) || volume <= 0 || !(peak > 0)) return 0;
  return Math.log1p(volume) / Math.log1p(peak);
}

export function materiaRows(rows = [], selectedTypes = [], selectedGrades = []) {
  const prices = new Map(rows.map((row) => [row.id, row]));
  return materia
    .filter((item) =>
      (!selectedTypes.length || selectedTypes.includes(item.prefix)) &&
      (!selectedGrades.length || selectedGrades.includes(item.grade)))
    .map((item) => ({ ...prices.get(item.id), ...item }));
}
