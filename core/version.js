function parts(version) {
  if (typeof version !== "string" || !/^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(version)) return null;
  const numbers = version.split(".").map(Number);
  return numbers.every(Number.isSafeInteger) ? numbers : null;
}

export function isNewer(latest, current) {
  const a = parts(latest);
  const b = parts(current);
  if (!a || !b) return false;
  return (a[0] - b[0] || a[1] - b[1] || a[2] - b[2]) > 0;
}

export function nextVersion(previous, major, ids) {
  if (!previous) return `${major}.0.0`;
  const [a, b, c] = parts(previous.version);
  if (major === a + 1) return `${major}.0.0`;
  if (major !== a) throw new Error("Major version must stay unchanged or increase by one");
  const added = ids.filter(id => !previous.tools.includes(id)).length;
  return added ? `${a}.${b + added}.0` : `${a}.${b}.${c + 1}`;
}
