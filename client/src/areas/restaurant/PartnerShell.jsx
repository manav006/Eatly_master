import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  Bell,
  LayoutDashboard,
  ListOrdered,
  MenuSquare,
  Clock3,
  Star,
  Store,
} from 'lucide-react';
import { getMyRestaurant, updateMyRestaurant } from '../../api/restaurant.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import NotificationBell from '../../components/NotificationBell.jsx';
import ProfileMenu from '../../components/ProfileMenu.jsx';
import AreaPill from '../../components/AreaPill.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { cn } from '../../lib/cn.js';

const NAV = [
  { to: '/restaurant', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { to: '/restaurant/orders', label: 'Live orders', icon: ListOrdered },
  { to: '/restaurant#menu', label: 'Menu', icon: MenuSquare },
  { to: '/restaurant#timings', label: 'Timings', icon: Clock3 },
  { to: '/restaurant/reviews', label: 'Reviews', icon: Star },
  { to: '/restaurant/notifications', label: 'Notifications', icon: Bell },
];

export default function PartnerShell({ children }) {
  const location = useLocation();
  const [restaurant, setRestaurant] = useState(null);
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await getMyRestaurant();
      setRestaurant(data);
    } catch {
      setRestaurant(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, location.pathname]);

  useEffect(() => {
    if (location.hash) {
      const element = document.querySelector(location.hash);
      element?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, restaurant]);

  async function toggleOpen() {
    if (!restaurant) return;
    setError('');
    setToggling(true);
    try {
      const updated = await updateMyRestaurant({ isOpen: !restaurant.isOpen });
      setRestaurant((current) => ({ ...current, ...updated }));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setToggling(false);
    }
  }

  const approved = restaurant?.status === 'approved';

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-ink-900">
      <div className="flex min-h-screen w-full">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-ink-100 bg-white px-4 py-5 lg:flex">
          <Link to="/partner" className="flex items-center gap-2 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">e</span>
            <span>
              <span className="block text-base font-extrabold leading-tight">eatly</span>
              <span className="block text-[11px] font-medium text-ink-400">Restaurant partner</span>
            </span>
          </Link>

          <nav className="mt-8 space-y-1" aria-label="Restaurant">
            {NAV.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold',
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900'
                  )
                }
              >
                <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mt-auto space-y-2 border-t border-ink-100 pt-4">
            <Link to="/" className="block px-3 text-sm font-medium text-ink-500 hover:text-brand-600">
              Switch to customer view
            </Link>
            <Link to="/partner" className="block px-3 text-sm font-medium text-ink-500 hover:text-brand-600">
              Partner with Eatly
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/95 backdrop-blur">
            <div className="flex min-h-16 items-center gap-2 px-4 py-2">
              <Link to="/partner" className="flex items-center gap-2 lg:hidden" aria-label="Eatly partner home">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">e</span>
              </Link>
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink-900">
                  {restaurant?.name || 'Your restaurant'}
                </p>
                {restaurant ? (
                  <Badge tone={approved ? 'success' : restaurant.status === 'rejected' ? 'danger' : 'warning'}>
                    {approved ? (restaurant.isOpen ? 'Open' : 'Closed') : restaurant.status}
                  </Badge>
                ) : (
                  <p className="text-xs text-ink-400">Set up your restaurant</p>
                )}
              </div>

              {approved && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(restaurant.isOpen)}
                  aria-label={restaurant.isOpen ? 'Close restaurant' : 'Open restaurant'}
                  disabled={toggling}
                  onClick={toggleOpen}
                  className={cn(
                    'relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60',
                    restaurant.isOpen ? 'bg-green-600' : 'bg-ink-200'
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all',
                      restaurant.isOpen ? 'left-[22px]' : 'left-0.5'
                    )}
                  />
                </button>
              )}
              <AreaPill />
              <NotificationBell className="!bg-transparent hover:!bg-ink-100" />
              <ProfileMenu />
            </div>
            <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden" aria-label="Restaurant">
              {NAV.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  end={item.exact}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold',
                      isActive ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700'
                    )
                  }
                >
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </header>

          {error && (
            <div className="mx-4 mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {error}
            </div>
          )}

          <main className="mx-auto w-full max-w-6xl px-4 py-6">{children}</main>
        </div>
      </div>
    </div>
  );
}

export function PartnerShellPlaceholder() {
  return (
    <div className="flex min-h-11 items-center gap-2 px-3 text-sm text-ink-500">
      <Store className="h-5 w-5" aria-hidden="true" />
      Restaurant partner area
    </div>
  );
}
