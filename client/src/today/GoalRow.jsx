import { TrendingUp } from 'lucide-react';
import { formatAmount } from '../lib/options.js';
import { AmountControl, CountControl } from './AmountControls.jsx';
import { CameraControl } from './CameraControl.jsx';
import { CheckControl } from './CheckControl.jsx';
import { ProofControl } from './ProofControl.jsx';
import { SessionsControl } from './SessionsControl.jsx';

const CONTROLS = {
  check: CheckControl,
  count: CountControl,
  amount: AmountControl,
  camera: CameraControl,
  proof: ProofControl,
  sessions: SessionsControl,
};

function describe({ kind, target, week, record, total }) {
  if (kind === 'check') {
    return week ? `${week.done} of ${week.of} this week` : formatAmount(target.value, target.unit);
  }
  if (kind === 'amount') {
    return `${formatAmount(total, target.unit)} of ${formatAmount(target.value, target.unit)}`;
  }
  return `${record?.value ?? 0} of ${formatAmount(target.value, target.unit)}`;
}

// `actions` are { save, clear, submitProof, removeProof }. Each takes the goal's ID first.
export function GoalRow({ goal, pillar, isToday, actions }) {
  const { title, kind, target, grows, record, total } = goal;
  const Control = CONTROLS[kind];
  const done = kind === 'amount' ? total : (record?.value ?? 0);
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="min-w-0 text-lg font-extrabold break-words">{title}</p>
        <p className="text-sm font-bold text-muted tabular-nums">
          {describe(goal)}
          {grows && (
            <span className="ml-2 inline-flex items-center gap-1 text-star">
              <TrendingUp aria-hidden="true" className="size-3.5" strokeWidth={3} />
              <span className="sr-only">grows by </span>1%
            </span>
          )}
        </p>
      </div>
      {kind !== 'check' && kind !== 'sessions' && (
        <progress
          aria-label={`Progress of ${title}`}
          value={Math.min(done, target.value)}
          max={target.value}
          style={{ '--bar': `var(--color-${pillar})` }}
          className="h-2 w-full"
        />
      )}
      <Control goal={goal} pillar={pillar} isToday={isToday} actions={actions} />
    </li>
  );
}
