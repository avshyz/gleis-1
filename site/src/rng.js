// Deterministic RNG so every round renders the identical town.
export function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return function rng() {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;  s >>>= 0;
    return s / 4294967296;
  };
}
export const range = (r, a, b) => a + r() * (b - a);
export const irange = (r, a, b) => Math.floor(a + r() * (b - a + 1));
export const chance = (r, p) => r() < p;
