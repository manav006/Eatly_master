import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppRoutes from './routes.jsx';
import CustomerShell from './components/CustomerShell.jsx';
import NotificationBell from './components/NotificationBell.jsx';
import NetworkBanner from './components/NetworkBanner.jsx';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import { useAuthStore } from './store/authStore.js';
import { getMe } from './api/users.js';
import { useLogout } from './lib/useLogout.js';
import { areaPathForRole } from './lib/constants.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30 * 1000, refetchOnWindowFocus: false, retry: 1 },
  },
});

const AREAS = [
  { to: '/', label: 'Customer' },
  { to: '/restaurant', label: 'Restaurant' },
  { to: '/rider', label: 'Rider' },
  { to: '/admin', label: 'Admin' },
];

const CUSTOMER_PATHS = ['/', '/location', '/search', '/restaurants', '/orders', '/cart', '/checkout', '/profile', '/addresses', '/favorites', '/notifications', '/legal', '/contact', '/how-it-works', '/demo'];

function isCustomerPath(pathname) {
  return CUSTOMER_PATHS.some((path) => (path === '/' ? pathname === '/' : pathname.startsWith(path)));
}

function AppInner() {
  const { user, accessToken, setUser } = useAuthStore();
  const logout = useLogout();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!accessToken) return;
    getMe()
      .then(setUser)
      .catch(() => {});
  }, [accessToken, setUser]);

  if (isCustomerPath(pathname)) {
    return (
      <CustomerShell>
        <NetworkBanner />
        <AppRoutes />
      </CustomerShell>
    );
  }

  // The admin area brings its own layout (sidebar, menu, logout).
  if (pathname.startsWith('/admin')) {
    return (
      <>
        <NetworkBanner />
        <AppRoutes />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-eatly text-white shadow">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link to={user ? areaPathForRole(user.role) : '/'} className="text-2xl font-extrabold tracking-tight">
            eatly
          </Link>

          <nav className="flex flex-wrap items-center gap-2 text-sm font-medium">
            {AREAS.map((area) => (
              <Link
                key={area.to}
                to={area.to}
                className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25"
              >
                {area.label}
              </Link>
            ))}

            {user ? (
              <div className="flex items-center gap-2">
                <NotificationBell />
                <Link to="/profile" className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">
                  {user.name || 'Profile'}
                </Link>
                <button
                  onClick={logout}
                  className="rounded-full bg-white px-3 py-1 font-semibold text-eatly hover:bg-gray-100"
                >
                  Log out
                </button>
              </div>
            ) : (
              <Link to="/login" className="rounded-full bg-white px-3 py-1 font-semibold text-eatly hover:bg-gray-100">
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <NetworkBanner />
        <AppRoutes />
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-center text-xs text-gray-400">
        Eatly &middot; Customer app (Phase 4)
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppErrorBoundary>
        <AppInner />
      </AppErrorBoundary>
    </QueryClientProvider>
  );
}
