import { LogOut } from 'lucide-react';
import { NavLink, Outlet } from 'react-router';

const LINKS = [
  { to: '/', label: 'Today' },
  { to: '/focus', label: 'Focus' },
  { to: '/habits', label: 'Habits' },
  { to: '/tasks', label: 'Tasks' },
  { to: '/rewards', label: 'Rewards' },
  { to: '/profile', label: 'Profile' },
];

const linkClass = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium ${isActive ? 'bg-slate-900 text-white' : 'hover:bg-slate-100'}`;

export function AppLayout({ user, onSignOut }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-8 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <p className="min-w-0 truncate font-semibold">Hello, {user.displayName}</p>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-1">
          {LINKS.map(({ to, label }) => (
            <NavLink key={to} to={to} end className={linkClass}>
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={onSignOut}
            className="flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium hover:bg-slate-100"
          >
            <LogOut aria-hidden="true" className="size-4" />
            Sign out
          </button>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
