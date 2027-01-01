import {
  Bot,
  Building2,
  ChartColumn,
  ClipboardList,
  Clapperboard,
  Coins,
  Dumbbell,
  Gift,
  ListTodo,
  LogOut,
  Menu,
  Sun,
  Target,
  Timer,
  UserRound,
  X,
} from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { plural } from '../lib/options.js';
import { inApp, useBackStep } from '../phone/bridge.js';
import { Bone } from '../skeletons/parts.jsx';
import { ErrorBoundary } from './ErrorBoundary.jsx';
import { Logo } from './Logo.jsx';

// On a phone the first group is always visible, and the second one opens from the menu.
const MAIN = [
  { to: '/', label: 'Today', icon: Sun },
  { to: '/goals', label: 'Goals', icon: Target },
  { to: '/focus', label: 'Timer', icon: Timer },
  { to: '/coach', label: 'Coach', icon: Bot },
];
const MORE = [
  { to: '/progress', label: 'Growth', icon: ChartColumn },
  { to: '/report', label: 'Report', icon: ClipboardList },
  { to: '/gym', label: 'Gym', icon: Dumbbell },
  { to: '/tasks', label: 'Tasks', icon: ListTodo },
  { to: '/city', label: 'City', icon: Building2 },
  { to: '/rewards', label: 'Rewards', icon: Gift },
  { to: '/profile', label: 'Profile', icon: UserRound },
];
// Only the Android app can count them.
const REELS = { to: '/reels', label: 'Reels', icon: Clapperboard };

const ITEM =
  'flex items-center rounded-xl font-extrabold transition max-lg:min-w-16 max-lg:flex-col max-lg:gap-0.5 max-lg:px-2 max-lg:py-1.5 max-lg:text-xs lg:gap-3 lg:px-4 lg:py-2.5';
const linkClass = ({ isActive }) =>
  `${ITEM} ${isActive ? 'bg-star/12 text-star lg:shadow-[inset_3px_0_0_var(--color-star)]' : 'text-muted hover:bg-white/5 hover:text-paper'}`;

function NavItem({ to, label, icon: Icon, onClick }) {
  return (
    <li>
      <NavLink to={to} end className={linkClass} onClick={onClick}>
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.5} />
        {label}
      </NavLink>
    </li>
  );
}

function Purse({ wallet }) {
  if (wallet === undefined) {
    return (
      <Bone className="h-8 w-28 rounded-full bg-raised lg:h-[3.875rem] lg:w-full lg:rounded-2xl" />
    );
  }
  if (!wallet) return null;
  return (
    <Link
      to="/rewards"
      aria-label={`${plural(wallet.coins, 'coin')}, level ${wallet.level}`}
      className="flex flex-wrap items-center gap-2 rounded-full bg-raised py-1 pr-1 pl-3 text-sm font-extrabold transition hover:bg-line lg:rounded-2xl lg:border lg:border-line/50 lg:p-3"
    >
      <Coins aria-hidden="true" className="size-4 text-star" strokeWidth={2.5} />
      {wallet.coins}
      <span className="rounded-full bg-star px-2.5 py-0.5 text-ink lg:ml-auto">
        Lv {wallet.level}
      </span>
      <span
        aria-hidden="true"
        className="h-1.5 w-full overflow-hidden rounded-full bg-raised max-lg:hidden"
      >
        <span
          className="block h-full rounded-full bg-star transition-[width] duration-500"
          style={{
            width: `${((wallet.xp - wallet.levelStartsAt) / (wallet.nextLevelAt - wallet.levelStartsAt)) * 100}%`,
          }}
        />
      </span>
    </Link>
  );
}

// `banner` is shown above every page.
export function AppLayout({ wallet, onSignOut, banner }) {
  const { pathname, key } = useLocation();
  const [firstKey] = useState(key);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const more = inApp() ? [REELS, ...MORE] : MORE;
  useBackStep(open, close);
  // A new page starts at its top, not where the last one was.
  // Newer browsers return a promise here, which React would take for a clean-up function.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen lg:pl-60">
      <a
        href="#content"
        className="sr-only z-30 rounded-full bg-star px-4 py-2 font-extrabold text-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="flex items-center justify-between gap-4 px-4 py-3 max-lg:pt-[calc(0.75rem+var(--space-top))] lg:bg-ink/35 lg:fixed lg:border-r lg:border-line/50 lg:inset-y-0 lg:left-0 lg:w-60 lg:flex-col lg:items-stretch lg:justify-start lg:gap-5 lg:overflow-y-auto lg:p-5">
        <Link to="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <Logo className="h-7" />
          LIFEVERSE
        </Link>
        <Purse wallet={wallet} />
        <nav
          aria-label="Main"
          className="z-20 max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:border-t max-lg:border-line/50 max-lg:bg-popup max-lg:pb-(--space-bottom) max-lg:in-data-keyboard:hidden max-lg:shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.5)] lg:flex lg:flex-1 lg:flex-col"
        >
          <div className="max-lg:flex max-lg:justify-around max-lg:p-1.5">
            <ul className="max-lg:contents lg:flex lg:flex-col lg:gap-1">
              {MAIN.map((link) => (
                <NavItem key={link.to} {...link} onClick={close} />
              ))}
            </ul>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="more-links"
              onClick={() => setOpen(!open)}
              className={`${ITEM} text-muted hover:text-paper lg:hidden`}
            >
              {open ? (
                <X aria-hidden="true" className="size-5" />
              ) : (
                <Menu aria-hidden="true" className="size-5" />
              )}
              Menu
            </button>
          </div>
          <ul
            id="more-links"
            className={`${open ? 'max-lg:grid' : 'max-lg:hidden'} max-lg:absolute max-lg:inset-x-0 max-lg:bottom-full max-lg:grid-cols-4 max-lg:gap-1 max-lg:rounded-t-2xl max-lg:border-t max-lg:border-line max-lg:bg-popup max-lg:p-3 lg:mt-1 lg:flex lg:flex-1 lg:flex-col lg:gap-1`}
          >
            {more.map((link) => (
              <NavItem key={link.to} {...link} onClick={close} />
            ))}
            <li className="lg:mt-auto">
              <button
                type="button"
                onClick={onSignOut}
                className={`${ITEM} w-full text-muted hover:bg-raised`}
              >
                <LogOut aria-hidden="true" className="size-5" strokeWidth={2.5} />
                Sign out
              </button>
            </li>
          </ul>
        </nav>
      </header>
      <main
        id="content"
        tabIndex={-1}
        className="mx-auto max-w-5xl px-4 pt-6 pb-[calc(7rem+var(--space-bottom))] outline-none sm:px-8 lg:py-10"
      >
        {banner}
        {/* Not on the page that was opened first, which is already there as a skeleton. */}
        <div key={pathname} className={key === firstKey ? '' : 'animate-pop'}>
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>
    </div>
  );
}
