export const major = 1;
export const tools = [
  { id: "retainer", name: "雇員最佳解" },
  { id: "seals", name: "軍票最佳變現" },
  { id: "fashion", name: "時尚品鑑", beta: true },
  { id: "maps", name: "藏寶圖" },
  { id: "materia", name: "魔晶石" },
  { id: "craft", name: "製作巨集", beta: true },
  { id: "cosmic", name: "宇宙探索預報" },
  { id: "submarine", name: "潛水艇開圖助手" },
  { id: "journal", name: "星曆手帳", href: "/eorzea-journal/" },
];

export const paths = {
  home: "/",
  ...Object.fromEntries(tools.filter(tool => !tool.href).map(({ id }) => [id, "/" + id])),
  cosmicSettings: "/cosmic/settings",
};
