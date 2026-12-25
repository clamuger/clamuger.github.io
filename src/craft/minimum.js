import { initialState, qualityGain, step, OUT } from "./sim/sim.ts";

// Minimum accumulated quality entering each condition. Ordinary macros have
// deterministic CP, durability, IQ and effects until the quality cap is met.
export function minimumQuality(actions, s) {
  const saved = {...OUT};
  let state = initialState(s);
  let normal = state.qual, good = Infinity, excellent = Infinity, poor = Infinity;
  try {
    for (const a of actions) {
      const gain = factor => qualityGain(a, state.eff, state.qual, s, factor);
      const n = normal + gain(1);
      const g = good + gain(1.5);
      const e = excellent + gain(4);
      const p = poor + gain(0.5);
      // Normal can roll normal, good or excellent. Excellent forces poor.
      // Both good and poor force normal. First action always starts normal.
      normal = Math.min(n, g, p);
      good = excellent = n;
      poor = e;
      state = step(state,a,s);
      if (typeof state === "number") return -Infinity;
    }
    return Math.min(s.maxQuality, normal, good, excellent, poor);
  } finally {
    // The solver shares its fast simulation buffer with step().
    Object.assign(OUT, saved);
  }
}
