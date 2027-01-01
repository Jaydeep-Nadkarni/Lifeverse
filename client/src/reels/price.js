// The server says what a video costs, in tenths of a coin, and each part up to which number.
export function priceOf(reels, prices) {
  let tenths = 0;
  let from = 0;
  for (const { upTo, each } of prices) {
    const to = Math.min(reels, upTo ?? Infinity);
    tenths += Math.max(0, to - from) * each;
    from = to;
  }
  return Math.ceil(tenths / 10);
}
