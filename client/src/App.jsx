import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AppRoutes from './routes.jsx';
import { useAuthStore } from './store/authStore.js';
import { getMe } from './api/users.js';
import { logout as logoutApi } from './api/auth.js';
import { areaPathForRole } from './lib/constants.js';

const AREAS = [
  { to: '/', label: 'Customer' },
  { to: '/restaurant', label: 'Restaurant' },
  { to: '/rider', label: 'Rider' },
  { to: '/admin', label: 'Admin' },
];

export default function App() {
  const { user, accessToken, refreshToken, setUser, clearSession } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!accessToken) return;
    getMe()
      .then(setUser)
      .catch(() => {});
  }, [accessToken, setUser]);

  async function handleLogout() {
    try {
      await logoutApi(refreshToken);
    } catch {
      clearSession();
    }
    clearSession();
    navigate('/login', { replace: true });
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
                <Link to="/profile" className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25">
                  {user.name || 'Profile'}
                </Link>
                <button
                  onClick={handleLogout}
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
        <AppRoutes />
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-center text-xs text-gray-400">
        Eatly &middot; Phase 2 restaurant onboarding
      </footer>
    </div>
  );
}
