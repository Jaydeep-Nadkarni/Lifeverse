import { createElement } from 'react';
import { medalOf } from './medals.js';

// A round badge. One that is not earned yet has no colour.
export function Medal({ code, earned, className = 'size-16' }) {
  const [icon, from, to] = medalOf(code);
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full border-3 ${className} ${
        earned ? 'border-white/85 text-ink shadow-lg' : 'border-dashed border-line text-muted/70'
      }`}
      style={earned ? { background: `linear-gradient(145deg, ${from}, ${to})` } : undefined}
    >
      {createElement(icon, { className: 'size-1/2', strokeWidth: 2.25 })}
    </span>
  );
}
