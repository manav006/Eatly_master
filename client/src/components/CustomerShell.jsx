import { Link } from 'react-router-dom';
import BottomNav from './BottomNav.jsx';
import NotificationBell from './NotificationBell.jsx';
import { useAuthStore } from '../store/authStore.js';

export default function CustomerShell({ children }) {
  const user = useAuthStore((state) => state.user);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="border-b border-gray-100 bg-white print:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-2.5">
          <Link to="/" className="text-xl font-extrabold tracking-tight text-eatly">
            eatly
          </Link>
          <div className="flex items-center gap-2">
            {user ? (
              <NotificationBell className="!bg-gray-100 hover:!bg-gray-200" />
            ) : (
              <Link to="/login" className="text-xs font-bold text-eatly">
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-lg pb-20">{children}</div>
      <BottomNav />
    </div>
  );
}
