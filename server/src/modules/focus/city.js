// The focus city. Every session is a building, and the total time adds things for everyone in it.
// It only ever grows: nothing is removed for a pause, a short session or a day off.
export const LANDMARKS = Object.freeze(
  [
    ['beacon', 'Beacon', 60],
    ['train', 'Sky train', 300],
    ['cars', 'Flying cars', 600],
    ['gardens', 'Floating gardens', 1500],
    ['shield', 'Light dome', 3000],
    ['orbit', 'Orbital ring', 6000],
  ].map(([id, name, atMinutes]) => Object.freeze({ id, name, atMinutes })),
);

export const describeLandmarks = (totalMinutes) =>
  LANDMARKS.map((landmark) => ({ ...landmark, built: totalMinutes >= landmark.atMinutes }));
