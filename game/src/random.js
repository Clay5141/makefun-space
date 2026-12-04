// random.js — one clear job: a seeded random number generator, so the
// starfield, the asteroid rocks and the screenshot scenes are the same
// every run for the same seed. Mulberry32, small and deterministic.

/** A seeded RNG: call it, get a float in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn a short string into a seed number. */
export function seedFromString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** A float in [min, max) from a RNG function. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one item from an array with a RNG function. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
