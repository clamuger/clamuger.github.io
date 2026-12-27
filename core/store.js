// A store owns one localStorage key. Each migration advances exactly one schema version.
export function createStore({
  key,
  legacyKey,
  storage = {
    getItem: (name) => window.localStorage.getItem(name),
    setItem: (name, value) => window.localStorage.setItem(name, value),
  },
  initial,
  validate,
  migrations,
  limit = 10,
}) {
  if (!key || !migrations?.length) throw Error("Provide a key and a legacy decoder");
  const version = migrations.length;
  const backup = key + ":mirror";
  const history = key + ":history";
  let baseline,
    writable = false;
  function decode(raw) {
    const doc = JSON.parse(raw);
    let v = doc?.version ?? 0;
    if (
      !Number.isInteger(v) ||
      v < 0 ||
      v > version ||
      (v > 0 && doc.key !== key)
    )
      throw new RangeError("Unsupported data version or tool");
    let data = v === 0 ? doc : doc.data;
    for (; v < version; v++) data = migrations[v](data);
    if (!validate(data)) throw Error("Invalid data");
    return data;
  }
  function encode(data) {
    if (!validate(data)) throw Error("Invalid data");
    return JSON.stringify({ key, version, data });
  }
  function snapshots() {
    const list = JSON.parse(storage.getItem(history) ?? "[]");
    return list.map(({ at, raw }) => ({ at, data: decode(raw) }));
  }
  function remember(raw) {
    const list = JSON.parse(storage.getItem(history) ?? "[]");
    list.unshift({ at: Date.now(), raw });
    storage.setItem(history, JSON.stringify(list.slice(0, limit)));
  }
  function changed() {
    return baseline !== storage.getItem(key);
  }
  function write(data) {
    if (!writable || changed()) throw Error("Stale or unreadable data");
    const next = encode(data);
    if (next === baseline) return;
    remember(baseline ?? encode(initial()));
    storage.setItem(key, next);
    baseline = next;
    storage.setItem(backup, next);
  }
  function read() {
    writable = false;
    baseline = storage.getItem(key);
    const mirror = storage.getItem(backup);
    const legacy = legacyKey && storage.getItem(legacyKey);
    const sources =
      baseline !== null || mirror !== null
        ? [baseline, mirror]
        : [legacy, legacyKey && storage.getItem(legacyKey + "-backup")];
    let recovered = false,
      data,
      source;
    if (sources.every((x) => x == null)) data = initial();
    else {
      try {
        if (sources[0] == null) throw Error("missing");
        data = decode(sources[0]);
        source = sources[0];
      } catch (err) {
        // A newer document must never be rolled back by an older tab.
        if (err instanceof RangeError || !sources[1]) throw err;
        data = decode(sources[1]);
        source = sources[1];
        recovered = true;
        if (baseline !== null) storage.setItem(key + ":unreadable", baseline);
      }
    }
    const next = encode(data);
    if (next !== baseline) {
      if (source && source !== next) remember(source);
      if (changed()) throw Error("Concurrent update");
      storage.setItem(key, next);
      baseline = next;
    }
    if (next !== mirror) storage.setItem(backup, next);
    writable = true;
    return { data, recovered };
  }
  function subscribe(target, listener) {
    const sync = (e) => {
      if (e.type === "pageshow" || e.key === key || e.key === null) listener();
    };
    target.addEventListener("storage", sync);
    target.addEventListener("pageshow", sync);
    return () => {
      target.removeEventListener("storage", sync);
      target.removeEventListener("pageshow", sync);
    };
  }
  return { read, write, changed, snapshots, encode, decode, subscribe };
}
