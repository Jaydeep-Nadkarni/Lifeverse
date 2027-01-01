export function Logo({ className }) {
  return (
    <svg aria-hidden="true" viewBox="8 22 84 56" className={className}>
      <g transform="rotate(-22 50 50)" fill="none" stroke="var(--color-star)" strokeWidth="5">
        <path d="M12 50a38 12 0 0 1 76 0" />
        <circle cx="50" cy="50" r="23" fill="var(--color-health)" stroke="none" />
        <path d="M29 41a23 23 0 0 1 42 0z" fill="#ffb3a3" stroke="none" />
        <path d="M12 50a38 12 0 0 0 76 0" strokeLinecap="round" />
      </g>
    </svg>
  );
}
