import { useState, Suspense } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import { useLogout } from '../../lib/useLogout.js';
import NotificationBell from '../../components/NotificationBell.jsx';
import ProfileMenu from '../../components/ProfileMenu.jsx';
import AreaPill from '../../components/AreaPill.jsx';

const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: '📊' },
  { to: '/admin/orders', label: 'Orders', icon: '🧾' },
  { to: '/admin/restaurants', label: 'Restaurants', icon: '🍽️' },
  { to: '/admin/riders', label: 'Riders', icon: '🛵' },
  { to: '/admin/customers', label: 'Customers', icon: '👤' },
  { to: '/admin/coupons', label: 'Coupons', icon: '🎟️' },
  { to: '/admin/banners', label: 'Banners', icon: '🖼️' },
  { to: '/admin/reviews', label: 'Reviews', icon: '⭐' },
  { to: '/admin/payouts', label: 'Payouts & cash', icon: '💰' },
  { to: '/admin/reports', label: 'Reports', icon: '📈' },
  { to: '/admin/settings', label: 'Settings', icon: '⚙️' },
  { to: '/admin/audit-logs', label: 'Audit log', icon: '📜' },
  { to: '/admin/team', label: 'Team', icon: '🛡️' },
];

function NavItems({ onNavigate }) {
  return (
    <nav className="space-y-1">
      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
              isActive ? 'bg-eatly text-white' : 'text-gray-700 hover:bg-gray-100'
            }`
          }
        >
          <span aria-hidden>{item.icon}</span>
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const user = useAuthStore((state) => state.user);
  const logout = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gray-100 text-gray-900">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-gray-200 bg-white px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setMenuOpen((open) => !open)}
            className="rounded-lg border border-gray-300 px-2.5 py-1.5 text-sm"
            aria-label="Open menu"
          >
            ☰ Menu
          </button>
          <Link to="/admin/dashboard" className="text-lg font-extrabold text-eatly">
            eatly admin
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <AreaPill />
          <NotificationBell className="!bg-gray-100 hover:!bg-gray-200" />
          <ProfileMenu />
        </div>
      </header>

      {menuOpen ? (
        <div className="border-b border-gray-200 bg-white p-3 lg:hidden">
          <NavItems onNavigate={() => setMenuOpen(false)} />
        </div>
      ) : null}

      <div className="mx-auto flex max-w-7xl">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-gray-200 bg-white p-4 lg:flex">
          <Link to="/admin/dashboard" className="px-2 text-xl font-extrabold text-eatly">
            eatly admin
          </Link>
          <div className="mb-3 mt-1 flex items-center justify-between px-2">
            <p className="text-xs text-gray-400">{user?.name || user?.email || user?.phone || ''}</p>
            <div className="flex items-center gap-1">
              <AreaPill />
              <NotificationBell className="!bg-gray-100 hover:!bg-gray-200" />
              <ProfileMenu />
            </div>
          </div>
          <NavItems />
          <div className="mt-auto space-y-2 border-t border-gray-100 pt-3">
            <Link to="/" className="block px-3 text-xs font-medium text-gray-500 hover:text-eatly">
              ← Customer app
            </Link>
            <button
              onClick={logout}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-left text-sm font-medium text-gray-700 hover:border-red-300 hover:text-red-600"
            >
              Log out
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <Suspense fallback={<p className="py-10 text-center text-gray-400">Loading screen...</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
