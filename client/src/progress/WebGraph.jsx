import { ListTodo, Timer } from 'lucide-react';
import { Card, Hint, PillarIcon } from '../components/ui.jsx';
import { PILLARS } from '../lib/options.js';

const SIZE = 320;
const MIDDLE = SIZE / 2;
const RADIUS = 104;
const RINGS = [25, 50, 75, 100];
const EXTRAS = {
  focus: { name: 'Focus', icon: Timer },
  tasks: { name: 'Tasks', icon: ListTodo },
};

const toAxes = ({ pillars, extras = [] }) => [
  ...pillars.map(({ pillar, score, previousScore }) => ({
    id: pillar,
    name: PILLARS.find(({ id }) => id === pillar).name,
    icon: <PillarIcon pillar={pillar} className="size-8 rounded-lg" />,
    now: score,
    before: previousScore,
  })),
  ...extras.map(({ id, score, previousScore }) => {
    const { name, icon: Icon } = EXTRAS[id];
    return {
      id,
      name,
      icon: (
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-lg bg-raised text-muted"
        >
          <Icon className="size-4" strokeWidth={2.5} />
        </span>
      ),
      now: score,
      before: previousScore,
    };
  }),
];

function place(index, count, value) {
  const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
  const distance = (RADIUS * value) / 100;
  return [MIDDLE + Math.cos(angle) * distance, MIDDLE + Math.sin(angle) * distance];
}

// A score that is low or not known yet stays close to the middle, but never in it. So the web always
// has all its corners and can be filled.
const CORE = 7;

function Shape({ axes, period, ...rest }) {
  const corners = axes.map((axis, index) =>
    place(index, axes.length, Math.max(CORE, axis[period] ?? 0)).join(','),
  );
  return <polygon points={corners.join(' ')} strokeLinejoin="round" {...rest} />;
}

function change({ now, before }) {
  if (now === null) return 'not known yet';
  if (before === null) return 'new';
  if (now === before) return 'same as before';
  return `${now > before ? 'up' : 'down'} ${Math.abs(now - before)}`;
}

// The whole of life at a glance: one axis per area, now on top of the same time before.
export function WebGraph({ progress, days }) {
  const axes = toAxes(progress);
  const known = axes.filter(({ now }) => now !== null);
  const hasBefore = axes.filter(({ before }) => before !== null).length >= 3;
  return (
    <Card aria-label="Your balance" className="flex flex-col gap-4">
      <div>
        <h2 className="text-xl font-extrabold">Your balance</h2>
        <Hint>
          The further out, the better. The bigger the web gets, the more you improved.
          {known.length < axes.length &&
            ' Areas with too few days recorded stay in the middle for now.'}
        </Hint>
      </div>
      <div className="grid items-center gap-6 md:grid-cols-2">
        <div className="flex flex-col items-center gap-2">
          <svg
            role="img"
            aria-label={`Web of ${axes.length} scores. The list beside it has the numbers.`}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="w-full max-w-96"
          >
            {RINGS.map((ring) => (
              <polygon
                key={ring}
                points={axes.map((_, index) => place(index, axes.length, ring).join(',')).join(' ')}
                fill={ring === 100 ? 'var(--color-panel)' : 'none'}
                stroke="var(--color-line)"
              />
            ))}
            {axes.map(({ id, name, now }, index) => {
              const [x, y] = place(index, axes.length, 100);
              const [textX, textY] = place(index, axes.length, 118);
              const side =
                Math.abs(textX - MIDDLE) < 5 ? 'middle' : textX > MIDDLE ? 'start' : 'end';
              return (
                <g key={id}>
                  <line x1={MIDDLE} y1={MIDDLE} x2={x} y2={y} stroke="var(--color-line)" />
                  <text
                    x={side === 'middle' ? textX : textX - (textX - x) / 2}
                    y={textY + 4}
                    textAnchor={side}
                    className={`text-[13px] ${now === null ? 'fill-muted' : 'fill-paper font-extrabold'}`}
                  >
                    {name}
                  </text>
                </g>
              );
            })}
            {hasBefore && (
              <Shape
                axes={axes}
                period="before"
                fill="none"
                stroke="var(--color-muted)"
                strokeWidth={2}
                strokeDasharray="5 5"
              />
            )}
            {known.length > 0 && (
              <Shape
                axes={axes}
                period="now"
                fill="var(--color-star)"
                fillOpacity={0.35}
                stroke="var(--color-star)"
                strokeWidth={2.5}
              />
            )}
            {axes.map(({ id, name, now }, index) => {
              if (now === null) return null;
              const [cx, cy] = place(index, axes.length, Math.max(CORE, now));
              return (
                <circle
                  key={id}
                  cx={cx}
                  cy={cy}
                  r={5}
                  fill="var(--color-star)"
                  stroke="var(--color-dusk)"
                  strokeWidth={2}
                >
                  <title>{`${name}: ${now}`}</title>
                </circle>
              );
            })}
          </svg>
          <p className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm font-bold text-muted">
            <span className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-6 bg-star" />
              Last {days} days
            </span>
            {hasBefore && (
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="w-6 border-t-2 border-dashed border-muted" />
                The {days} days before
              </span>
            )}
          </p>
        </div>
        <ul aria-label="Scores" className="flex flex-col gap-3">
          {axes.map((axis) => (
            <li key={axis.id} className="flex items-center gap-3">
              {axis.icon}
              <span className="font-extrabold">{axis.name}</span>
              <span className="ml-auto text-sm font-bold text-muted">{change(axis)}</span>
              <span className="w-9 text-right text-lg font-extrabold">{axis.now ?? '–'}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
