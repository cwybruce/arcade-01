// A tiny seeded random source (mulberry32) so a fixed seed replays the same sky.
// The world resets it on every reset, so ?seed=N always stages the same scene.

export function createRandom(seed) {
  let state = seed >>> 0;
  const random = {
    seed,
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** A number in [min, max). */
    range(min, max) {
      return min + random.next() * (max - min);
    },
    /** An integer in [min, max]. */
    int(min, max) {
      return min + Math.floor(random.next() * (max - min + 1));
    },
    /** true with probability p. */
    chance(p) {
      return random.next() < p;
    },
    /** One element of an array. */
    pick(items) {
      return items[Math.floor(random.next() * items.length)];
    },
    /** Back to the seed this source was created with. */
    reset() {
      state = seed >>> 0;
    },
  };
  return random;
}
