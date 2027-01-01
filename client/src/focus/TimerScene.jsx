import { Scene3D } from '../scenes/Scene3D.jsx';

const load = () => import('../scenes/timer.js').then(({ createTimer }) => createTimer);

export const TimerScene = ({ progress, running = false }) => (
  <Scene3D load={load} data={{ progress, running }} className="h-72 w-full sm:h-88" />
);
