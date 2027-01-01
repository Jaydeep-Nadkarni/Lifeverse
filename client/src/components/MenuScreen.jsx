import { ChevronRight, LogOut } from 'lucide-react';
import { Link } from 'react-router';
import { Face } from '../profile/Face.jsx';
import { moreLinks } from './links.js';
import { Button, PageHeader } from './ui.jsx';

// Everything that has no place in the bar at the bottom of a phone.
export function MenuScreen({ user, wallet, onSignOut }) {
  const links = moreLinks().filter(({ to }) => to !== '/profile');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Menu" />
      <Link
        to="/profile"
        className="card flex items-center gap-4 rounded-3xl p-4 transition hover:brightness-125"
      >
        <Face user={user} className="size-16 shrink-0" signClassName="size-8" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-xl font-extrabold">
            {user.displayName}
          </span>
          <span className="block truncate text-sm font-semibold text-muted">
            {wallet ? `Level ${wallet.level} · Profile and settings` : 'Profile and settings'}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" strokeWidth={3} />
      </Link>
      <nav aria-label="Menu">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {links.map(({ to, label, icon: Icon, hint }) => (
            <li key={to} className="max-sm:last:odd:col-span-2">
              <Link
                to={to}
                className="card flex h-full flex-col items-start rounded-3xl p-4 transition hover:brightness-125 active:scale-[0.98]"
              >
                <span
                  aria-hidden="true"
                  className="grid size-12 place-items-center rounded-2xl bg-star/12 text-star"
                >
                  <Icon className="size-6" strokeWidth={2.25} />
                </span>
                <span className="mt-4 font-display text-lg font-extrabold">{label}</span>
                <span className="text-sm text-muted">{hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Button variant="secondary" icon={LogOut} onClick={onSignOut} className="min-h-13 w-full">
        Sign out
      </Button>
    </div>
  );
}
