export const grades = "壹 貳 參 肆 伍 陸 柒 捌 玖 拾 拾壹 拾貳".split(" ");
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
];
export const materia = grades.flatMap((label, i) =>
  series.map(([prefix, first, ...later]) => ({
    id: i < 5 ? first + i : later[i - 5],
    name: prefix + "魔晶石" + label + "型",
    category: prefix.endsWith("匠") ? "能工巧匠" : "戰鬥",
    grade: i + 1,
  })),
);

export function materiaRows(rows = [], category = "", grade = "") {
  const prices = new Map(rows.map((row) => [row.id, row]));
  return materia
    .filter((item) => (!category || category === item.category) &&
      (!grade || Number(grade) === item.grade))
    .map((item) => ({ ...prices.get(item.id), ...item }));
}
