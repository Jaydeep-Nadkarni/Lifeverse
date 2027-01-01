// A soft shape in the place of something that is still loading. Give it a size.
export const Bone = ({ className = '', ...rest }) => (
  <span
    className={`block shrink-0 animate-pulse bg-line/70 ${/rounded/.test(className) ? '' : 'rounded-full'} ${className}`}
    {...rest}
  />
);

const LINES = { sm: 'h-5', md: 'h-6', lg: 'h-7' };

// As high as a line of small, normal or large text, so nothing moves when the text arrives.
export const Line = ({ size = 'md', className = '' }) => (
  <Bone
    className={`max-w-full border-y-4 border-transparent bg-clip-padding ${LINES[size]} ${className}`}
  />
);

export const times = (count, render) => Array.from({ length: count }, (_, index) => render(index));

// Holds the shapes of something that is loading. A screen reader hears `label` instead of them.
export function Skeleton({ label, children }) {
  return (
    <div>
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}
