import { Link, NavLink } from 'react-router-dom';
import { Bike, Home, ListChecks, User, Wallet } from 'lucide-react';
import NotificationBell from '../../components/NotificationBell.jsx';
import ProfileMenu from '../../components/ProfileMenu.jsx';
import AreaPill from '../../components/AreaPill.jsx';
import { cn } from '../../lib/cn.js';

const TABS = [
  { to: '/rider', label: 'Home', icon: Home, exact: true },
  { to: '/rider/history', label: 'Deliveries', icon: ListChecks },
  { to: '/rider/earnings', label: 'Earnings', icon: Wallet },
  { to: '/profile', label: 'Profile', icon: User },
];

// Rider app shell: top bar on every screen, bottom tab bar on mobile.
export default function RiderShell({ children }) {
  return (
    <div className="min-h-screen bg-[#F7F7F5] text-ink-900">
      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 w-full max-w-5xl items-center gap-2 px-4 py-2">
          <Link to="/ride" className="flex items-center gap-2" aria-label="Ride with Eatly">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">e</span>
            <span className="hidden sm:block">
              <span className="block text-base font-extrabold leading-tight">eatly</span>
              <span className="block text-[11px] font-medium text-ink-400">Rider</span>
            </span>
          </Link>

          <nav className="mx-auto hidden items-center gap-1 md:flex" aria-label="Rider">
            {TABS.slice(0, 3).map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.exact}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold',
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-50'
                  )
                }
              >
                <tab.icon className="h-5 w-5" aria-hidden="true" />
                {tab.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <AreaPill />
            <NotificationBell className="!bg-transparent hover:!bg-ink-100" />
            <ProfileMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-24 pt-5 md:pb-10">{children}</main>

      <nav
        aria-label="Rider"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="mx-auto flex max-w-lg">
          {TABS.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              end={tab.exact}
              className={({ isActive }) =>
                `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold ${
                  isActive ? 'text-brand-600' : 'text-ink-500'
                }`
              }
            >
              <tab.icon className="h-6 w-6" aria-hidden="true" />
              {tab.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <span className="sr-only">
        <Bike aria-hidden="true" />
      </span>
    </div>
  );
}
