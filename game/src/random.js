// A small seeded generator (mulberry32) plus two helpers for smooth terrain noise: the same seed
// always builds the same two islands, which is what makes a screenshot scene repeatable.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth-looking value noise in [-1, 1] from a seeded random: a handful of cosine bumps. */
export function createNoise(random) {
  const waves = [];
  for (let i = 0; i < 5; i += 1) {
    waves.push({
      ax: 0.18 + random() * 0.35,
      az: 0.18 + random() * 0.35,
      px: random() * Math.PI * 2,
      pz: random() * Math.PI * 2,
      w: 0.5 + random(),
    });
  }
  const total = waves.reduce((sum, wave) => sum + wave.w, 0);
  return function noise(x, z) {
    let value = 0;
    for (const wave of waves) value += Math.sin(x * wave.ax + wave.px) * Math.cos(z * wave.az + wave.pz) * wave.w;
    return value / total;
  };
}

/** A stable per-cell jitter in [0, 1), used for texture speckle and per-block tint. */
export function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
