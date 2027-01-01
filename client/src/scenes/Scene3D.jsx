import { useEffect, useRef, useState } from 'react';

/**
 * Shows a 3D scene. `load` fetches its code only when it is needed, because 3D is large. It must be
 * a fixed function that gives back create(container, { reducedMotion, onSelect }), which in turn
 * gives { update(data), dispose() }. Until then `placeholder` is shown, and without 3D `fallback`.
 */
export function Scene3D({ load, data, onSelect, className = '', placeholder = null, fallback = null }) {
  const container = useRef(null);
  const scene = useRef(null);
  const latest = useRef({ data, onSelect });
  const [status, setStatus] = useState('loading'); // loading | ready | failed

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
        setStatus('ready');
      })
      .catch(() => !stopped && setStatus('failed'));
    return () => {
      stopped = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [load]);

  if (status === 'failed') return fallback;
  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={container} className="absolute inset-0" />
      {status === 'loading' && placeholder && (
        <div aria-hidden="true" className="absolute inset-0">
          {placeholder}
        </div>
      )}
    </div>
  );
}
