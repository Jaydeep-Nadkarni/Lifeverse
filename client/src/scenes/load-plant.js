export const loadPlant = () => import('./plant.js').then(({ createPlant }) => createPlant);
