export function Switch({ label, hint, checked, disabled, onChange }) {
  return (
    <label className="flex w-full items-center justify-between gap-4">
      <span>
        <span className="block font-extrabold">{label}</span>
        <span className="block text-sm font-medium text-muted">{hint}</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="flex h-8 w-14 shrink-0 rounded-full bg-deep p-1 inset-ring inset-ring-line transition peer-checked:bg-star peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-star peer-checked:*:translate-x-6 peer-checked:*:bg-ink"
      >
        <span className="size-6 rounded-full bg-muted transition" />
      </span>
    </label>
  );
}
