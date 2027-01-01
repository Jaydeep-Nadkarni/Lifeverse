const INK = '#2e0e28';
const FACES = {
  fresh: (
    <>
      <circle cx="40" cy="41" r="5.5" fill={INK} stroke="none" />
      <circle cx="60" cy="41" r="5.5" fill={INK} stroke="none" />
      <path d="M42 51q8 11 16 0" />
    </>
  ),
  calm: (
    <>
      <circle cx="40" cy="41" r="4.5" fill={INK} stroke="none" />
      <circle cx="60" cy="41" r="4.5" fill={INK} stroke="none" />
      <path d="M44 52q6 5 12 0" />
    </>
  ),
  tired: <path d="M35 41h10M55 41h10M45 53h10" />,
  asleep: (
    <>
      <path d="M35 40q5 7 10 0M55 40q5 7 10 0" />
      <circle cx="50" cy="53" r="3.2" fill={INK} stroke="none" />
    </>
  ),
};

// The planet of the sign, with a face. It gets sleepy towards the number that the user chose.
// CounterView.kt draws the same above the videos.
export function Planet({ mood = 'fresh', className }) {
  const isPale = mood === 'asleep';
  const ring = isPale ? '#b2a078' : 'var(--color-star-deep)';
  return (
    <svg aria-hidden="true" viewBox="5 14 90 74" className={className} fill="none">
      <g strokeWidth="6" stroke={ring}>
        <path d="M10 52a40 14 0 0 1 80 0" transform="rotate(-18 50 50)" />
        <circle
          cx="50"
          cy="48"
          r="29"
          stroke="none"
          fill={isPale ? '#b08aa0' : 'var(--color-health)'}
        />
        <path d="M10 52a40 14 0 0 0 80 0" transform="rotate(-18 50 50)" strokeLinecap="round" />
      </g>
      <g stroke={INK} strokeWidth="4" strokeLinecap="round">
        {FACES[mood]}
      </g>
    </svg>
  );
}
