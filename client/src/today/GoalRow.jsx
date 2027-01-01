import { TrendingUp } from 'lucide-react';
import { GoalIcon } from '../components/GoalIcon.jsx';
import { formatAmount } from '../lib/options.js';
import { AmountControl, CountControl } from './AmountControls.jsx';
import { CameraControl } from './CameraControl.jsx';
import { CheckControl } from './CheckControl.jsx';
import { ProofControl } from './ProofControl.jsx';
import { GymControl } from './GymControl.jsx';
import { SessionsControl } from './SessionsControl.jsx';
import { WakeControl } from './WakeControl.jsx';

const CONTROLS = {
  check: CheckControl,
  count: CountControl,
  amount: AmountControl,
  camera: CameraControl,
  proof: ProofControl,
  sessions: SessionsControl,
  gym: GymControl,
  wake: WakeControl,
};
// An installed app can be older than the server.
const UnknownControl = () => (
  <p className="text-sm font-semibold text-muted">Update LIFEVERSE to use this goal.</p>
);
const WITH_BAR = ['count', 'amount', 'camera', 'proof'];

function describe({ kind, target, week, record, total }) {
  if (kind === 'check') {
    return week ? `${week.done} of ${week.of} this week` : formatAmount(target.value, target.unit);
  }
  if (kind === 'wake') return `by ${formatAmount(target.value, target.unit)}`;
  if (kind === 'gym') return null;
  if (kind === 'amount') {
    return `${formatAmount(total, target.unit)} of ${formatAmount(target.value, target.unit)}`;
  }
  return `${record?.value ?? 0} of ${formatAmount(target.value, target.unit)}`;
}

// `actions` are { save, clear, submitProof, removeProof }. Each takes the goal's ID first.
export function GoalRow({ goal, pillar, isToday, timezone, actions }) {
  const { title, kind, target, grows, record, total } = goal;
  const Control = CONTROLS[kind] ?? UnknownControl;
  const done = kind === 'amount' ? total : (record?.value ?? 0);
  const reached = kind === 'amount' ? total >= target.value : record?.status === 'completed';
  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex items-center gap-3">
        <GoalIcon kind={kind} pillar={pillar} done={reached} />
        <p className="min-w-0 flex-1 text-lg leading-tight font-extrabold break-words">{title}</p>
        <p className="shrink-0 text-right text-sm font-bold text-muted">
          {describe(goal)}
          {grows && (
            <span className="ml-2 inline-flex items-center gap-1 text-star">
              <TrendingUp aria-hidden="true" className="size-3.5" strokeWidth={3} />
              <span className="sr-only">grows by </span>1%
            </span>
          )}
        </p>
      </div>
      {WITH_BAR.includes(kind) && (
        <progress
          aria-label={`Progress of ${title}`}
          value={Math.min(done, target.value)}
          max={target.value}
          style={{ '--bar': `var(--color-${pillar})` }}
          className="h-2.5 w-full"
        />
      )}
      <Control
        goal={goal}
        pillar={pillar}
        isToday={isToday}
        timezone={timezone}
        actions={actions}
      />
    </li>
  );
}
