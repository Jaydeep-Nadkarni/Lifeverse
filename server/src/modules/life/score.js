// How well an area is going, from 0 to 100: the average share of each goal that was reached on the
// days that were recorded. Done is 1, half of the target is a half, skipped is 0.
// Days without a record are unknown. They are left out here and shown beside the score instead.
export const MIN_RECORDED = 3;

export function pillarScore(shares) {
  if (shares.length < MIN_RECORDED) return null;
  return Math.round((100 * shares.reduce((sum, share) => sum + share, 0)) / shares.length);
}
