// A tiny seeded random source (mulberry32), so a run with the same seed plays the
// same way every time: screenshots and replays are reproducible.

export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** A value in [min, max). */
    range(min, max) {
      return min + (max - min) * this.next();
    },
    /** An integer in [min, max]. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** One element of `items`. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
