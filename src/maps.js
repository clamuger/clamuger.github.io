// Item.csv IDs in grade order, verified against the pinned TC sheet in CI.
const ids = [
  6688, 6689, 6690, 6691, 6692, 12241, 12242, 12243, 17835, 17836, 26744, 26745,
  36611, 36612, 39591, 43556, 43557, 46185,
];
export const maps = ids.map((id, i) => ({
  id,
  name: "陳舊的地圖 G" + (i + 1),
}));
export function mapRows(rows = []) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return maps.map((item) => ({ ...byId.get(item.id), ...item }));
}
