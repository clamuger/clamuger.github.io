export const offset = 8 * 3600000;
export const today = (now = Date.now()) => new Date(now + offset).getUTCDay();
export const presets = [
  { name: "遊戲跨日", time: "23:00" },
  { name: "每週任務", time: "16:00", day: 2 },
  { name: "軍團籌備", time: "04:00" },
];
export function cycle(task, now = Date.now()) {
  if (task.kind === "once") return 1;
  const [h, m] = task.time.split(":").map(Number);
  const day = Math.floor((now + offset - (h * 60 + m) * 60000) / 86400000);
  return task.kind === "daily" ? day : day - ((day + 4 - task.day) % 7);
}
export const done = (task) => task.done === cycle(task);
