import {
  Camera,
  Check,
  CheckCheck,
  Clock3,
  Code,
  Dumbbell,
  Hash,
  PiggyBank,
  Sunrise,
  Target,
} from 'lucide-react';

const ICONS = {
  check: CheckCheck,
  count: Hash,
  amount: PiggyBank,
  camera: Camera,
  proof: Code,
  sessions: Clock3,
  gym: Dumbbell,
  wake: Sunrise,
};

// Shows how a goal is measured, in the colour of its area. Once done it is filled, with a tick.
export function GoalIcon({ kind, pillar, done = false }) {
  // An installed app can be older than the server, and then meets kinds it does not know.
  const Icon = done ? Check : (ICONS[kind] ?? Target);
  const color = `var(--color-${pillar})`;
  return (
    <span
      aria-hidden="true"
      className={`grid size-9 shrink-0 place-items-center rounded-full ${done ? 'animate-pop text-ink' : ''}`}
      style={
        done
          ? { background: color }
          : { color, background: `color-mix(in oklab, ${color} 16%, transparent)` }
      }
    >
      <Icon className="size-4.5" strokeWidth={done ? 3.5 : 2.5} />
    </span>
  );
}
