import { useEffect, useRef, useState } from 'react';

/**
 * Shows a 3D scene. `load` fetches its code only when it is needed, because 3D is large. It must be
 * a fixed function that gives back create(container, { reducedMotion, onSelect }), which in turn
 * gives { update(data), dispose() }. Without 3D, `fallback` is shown.
 */
export function Scene3D({ load, data, onSelect, className = '', fallback = null }) {
  const container = useRef(null);
  const scene = useRef(null);
  const latest = useRef({ data, onSelect });
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    latest.current = { data, onSelect };
    scene.current?.update(data);
  }, [data, onSelect]);

  useEffect(() => {
    let stopped = false;
    load()
      .then((create) => {
        if (stopped) return;
        scene.current = create(container.current, {
          onSelect: (id) => latest.current.onSelect?.(id),
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        });
        scene.current.update(latest.current.data);
      })
      .catch(() => !stopped && setFailed(true));
    return () => {
      stopped = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [load]);

  return failed ? fallback : <div ref={container} className={`overflow-hidden ${className}`} />;
}
