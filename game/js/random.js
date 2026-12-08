// Deterministic pseudo-random generator (Mulberry32) for reproducible match & shot simulations.

export function createSeededRng(seedValue = 1337) {
  let state = (Number(seedValue) >>> 0) || 1337;

  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + (max - min) * this.next();
    },
  };
}
