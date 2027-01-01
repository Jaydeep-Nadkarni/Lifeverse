export const loadMountain = () =>
  import('./mountain.js').then(({ createMountain }) => createMountain);
