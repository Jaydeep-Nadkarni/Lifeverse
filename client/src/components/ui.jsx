import { Loader } from 'lucide-react';
import { PILLARS } from '../lib/options.js';

export const FIELD =
  'w-full rounded-xl border border-line bg-deep px-4 py-2.5 font-semibold text-paper placeholder:text-muted/70 hover:border-muted/60 focus:border-star focus:outline-none';
export const LABEL = 'flex flex-col gap-1.5 text-sm font-bold text-paper';

const BUTTONS = {
  primary:
    'bg-linear-to-b from-[#ffe7bf] to-[#f6c983] text-ink shadow-[0_10px_24px_-12px_rgb(255_200_120/0.7)] hover:brightness-107 active:translate-y-px',
  secondary: 'border border-line bg-raised text-paper hover:border-star/60 active:translate-y-px',
  quiet: 'text-muted hover:bg-raised hover:text-paper',
  danger: 'text-alert hover:bg-alert/10',
};
const SIZES = { md: 'min-h-11 px-5 py-2', sm: 'min-h-9 px-3.5 py-1 text-sm', icon: 'size-10' };

export function Button({ variant = 'primary', size = 'md', icon: Icon, className = '', children, ...rest }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-extrabold transition disabled:opacity-45 ${BUTTONS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={2.5} />}
      {children}
    </button>
  );
}

// With `pillar` it takes on a hint of the colour of that area.
export function Card({ as: Tag = 'section', pillar, className = '', ...rest }) {
  return (
    <Tag
      className={`card rounded-3xl p-5 sm:p-6 ${className}`}
      style={pillar && { '--tint': `var(--color-${pillar})` }}
      {...rest}
    />
  );
}

export function PageHeader({ title, children }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
      {children}
    </header>
  );
}

export function Loading({ children }) {
  return (
    <p role="status" className="flex items-center gap-3 py-10 font-bold text-muted">
      <Loader aria-hidden="true" className="size-5 animate-spin" />
      {children}
    </p>
  );
}

export function ErrorText({ children }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-sm font-bold text-alert">
      {children}
    </p>
  );
}

export const Hint = ({ className = '', ...rest }) => (
  <p className={`text-sm font-medium text-muted ${className}`} {...rest} />
);

// A row of choices of which one is selected.
export function Segments({ label, options, value, onChange, disabled }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-xl bg-raised p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
          className={`min-h-9 rounded-lg px-4 text-sm font-extrabold transition ${
            value === option.value ? 'bg-star text-ink' : 'text-muted hover:text-paper'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const AREA_BOX = {
  health: 'bg-health/15 text-health',
  wealth: 'bg-wealth/15 text-wealth',
  career: 'bg-career/15 text-career',
  wellness: 'bg-wellness/15 text-wellness',
};

export function PillarIcon({ pillar, className = 'size-10 rounded-xl' }) {
  const { icon: Icon } = PILLARS.find(({ id }) => id === pillar);
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center ${AREA_BOX[pillar]} ${className}`}>
      <Icon className="size-1/2" strokeWidth={2.5} />
    </span>
  );
}

export function PillarSelect({ value, onChange, optional = false }) {
  return (
    <label className={LABEL}>
      Area
      <select value={value} onChange={(event) => onChange(event.target.value)} className={FIELD}>
        {optional && <option value="">None</option>}
        {PILLARS.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FormActions({ saving, disabled, submitLabel, onCancel }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={saving || disabled}>
        {saving ? 'Saving…' : submitLabel}
      </Button>
      <Button variant="quiet" onClick={onCancel}>
        Cancel
      </Button>
    </div>
  );
}
