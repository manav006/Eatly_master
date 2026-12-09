import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AppRoutes from './routes.jsx';
import CustomerShell from './components/CustomerShell.jsx';
import NotificationBell from './components/NotificationBell.jsx';
import ProfileMenu from './components/ProfileMenu.jsx';
import NetworkBanner from './components/NetworkBanner.jsx';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import { useAuthStore } from './store/authStore.js';
import { getMe } from './api/users.js';
import { ToastProvider } from './components/ui/Toast.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30 * 1000, refetchOnWindowFocus: false, retry: 1 },
  },
});

const CUSTOMER_PATHS = ['/', '/location', '/search', '/restaurants', '/orders', '/cart', '/checkout', '/profile', '/addresses', '/favorites', '/notifications', '/legal', '/contact', '/how-it-works', '/demo'];

function isCustomerPath(pathname) {
  return CUSTOMER_PATHS.some((path) => (path === '/' ? pathname === '/' : pathname.startsWith(path)));
}

function AppInner() {
  const { user, accessToken, setUser } = useAuthStore();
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

  // Partner, ride, restaurant and rider areas bring their own shells/headers.
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/partner') ||
    pathname.startsWith('/ride') ||
    pathname.startsWith('/restaurant') ||
    pathname.startsWith('/rider')
  ) {
    return (
      <>
        <NetworkBanner />
        <AppRoutes />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-ink-900">
      <header className="border-b border-ink-100 bg-white">
        <div className="mx-auto flex min-h-16 w-full max-w-shell flex-wrap items-center gap-3 px-4 py-2">
          <Link to="/" className="flex items-center gap-2" aria-label="Eatly home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">e</span>
            <span className="text-xl font-extrabold tracking-tight">eatly</span>
          </Link>

          {/* No area/role links here: areas are reached through the profile
              menu ("Switch to") based on the account's capabilities. */}
          <nav className="ml-auto flex flex-wrap items-center gap-1.5 text-sm font-medium" aria-label="Account">
            {user ? (
              <div className="flex items-center gap-1">
                <NotificationBell className="!bg-transparent hover:!bg-ink-100" />
                <ProfileMenu />
              </div>
            ) : (
              <Link to="/login" className="flex min-h-10 items-center rounded-full bg-brand-600 px-4 py-1.5 text-sm font-bold text-white hover:bg-brand-700">
                Log in
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-shell px-4 py-8">
        <NetworkBanner />
        <AppRoutes />
      </main>

      <footer className="mx-auto w-full max-w-shell px-4 py-8 text-center text-xs text-ink-400">
        Eatly &middot; Cash on delivery
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppErrorBoundary>
        <ToastProvider>
          <AppInner />
        </ToastProvider>
      </AppErrorBoundary>
    </QueryClientProvider>
  );
}
