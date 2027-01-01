import { Scene3D } from '../scenes/Scene3D.jsx';
import { TowerShape } from '../skeletons/scenes.jsx';

const load = () => import('../scenes/timer.js').then(({ createTimer }) => createTimer);

// The 3D timer with its controls: next to each other on a wide screen, below each other on a phone.
export const TimerPanel = ({ progress, minutes, plot, running = false, children, ...rest }) => (
  <section className="grid items-center gap-x-6 lg:grid-cols-2" {...rest}>
    <Scene3D
      load={load}
      data={{ progress, minutes, plot, running }}
      placeholder={<TowerShape />}
      className="h-48 w-full sm:h-80 lg:h-[26rem]"
    />
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 text-center">
      {children}
    </div>
  </section>
);
