// The city is worked out from XP, so it can always be rebuilt. Only decorations are stored.
const MAX_BUILDINGS = 9;
const MAX_STAGE = 4;
const LEVELS_PER_STAGE = 3;
export const MAX_DECORATIONS = 10;

export const DECORATIONS = Object.freeze(
  [
    ['flowers', 'Flower bed', 5],
    ['lamp', 'Street lamp', 8],
    ['bench', 'Park bench', 10],
    ['rocket', 'Rocket', 15],
    ['pond', 'Duck pond', 25],
    ['fountain', 'Fountain', 40],
    ['windmill', 'Windmill', 60],
    ['balloon', 'Hot-air balloon', 100],
  ].map(([type, name, price]) => Object.freeze({ type, name, price })),
);

// Level 2 starts at 20 XP, level 3 at 60, level 4 at 120: each step is 20 XP longer.
const levelStart = (level) => 10 * level * (level - 1);

// Each level adds a building until the district is full. Older buildings grow taller.
export function describeDistrict(points) {
  let level = 1;
  while (levelStart(level + 1) <= points) level += 1;
  const buildings = Array.from({ length: Math.min(level, MAX_BUILDINGS) }, (_, index) => ({
    plot: index,
    stage: Math.min(MAX_STAGE, 1 + Math.floor((level - index - 1) / LEVELS_PER_STAGE)),
  }));
  return {
    points,
    level,
    levelStartsAt: levelStart(level),
    nextLevelAt: levelStart(level + 1),
    buildings,
  };
}
