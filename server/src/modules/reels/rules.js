// Any number can be bought. Each video costs more the more are bought at once, so that a little extra
// is the better deal. `each` is in tenths of a coin, and the sum is rounded up.
export const PRICES = Object.freeze(
  [
    { upTo: 5, each: 10 },
    { upTo: 10, each: 14 },
    { upTo: null, each: 18 },
  ].map(Object.freeze),
);
export const MOST_AT_ONCE = 9999;

export function priceOf(reels) {
  let tenths = 0;
  let from = 0;
  for (const { upTo, each } of PRICES) {
    const to = Math.min(reels, upTo ?? Infinity);
    tenths += Math.max(0, to - from) * each;
    from = to;
  }
  return Math.ceil(tenths / 10);
}

// What the website offers with one press. Older versions of it offer only these.
export const PACKS = Object.freeze(
  [5, 10, 20].map((reels) => Object.freeze({ reels, price: priceOf(reels) })),
);
