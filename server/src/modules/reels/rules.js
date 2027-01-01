// Each video costs more in a bigger pack, so that a little extra is the better deal.
export const PACKS = Object.freeze(
  [
    [5, 5],
    [10, 12],
    [20, 30],
  ].map(([reels, price]) => Object.freeze({ reels, price })),
);
