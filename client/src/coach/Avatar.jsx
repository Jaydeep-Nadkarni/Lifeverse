import { Logo } from '../components/Logo.jsx';

export const Avatar = ({ className = 'size-9' }) => (
  <span
    aria-hidden="true"
    className={`grid shrink-0 place-items-center rounded-full border border-star/40 bg-deep ${className}`}
  >
    <Logo className="w-4/5" />
  </span>
);
