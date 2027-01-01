// What a session builds. The longer it is, the bigger the building.
const KINDS = [
  { kind: 'pod', name: 'a small dome', below: 25 },
  { kind: 'round', name: 'a slim tower', below: 45 },
  { kind: 'stepped', name: 'a stepped tower', below: 75 },
  { kind: 'twin', name: 'a twin tower', below: Infinity },
];

export const buildingFor = (minutes) => KINDS.find(({ below }) => minutes < below);
