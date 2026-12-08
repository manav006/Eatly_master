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
        <div className="flex justify-center gap-4 border-t border-gray-100 px-4 py-1.5 text-xs font-semibold text-eatly print:hidden">
          <Link to="/restaurant/register">Register your restaurant</Link>
          <Link to="/rider/register">Become a delivery partner</Link>
          <Link to="/demo">Demo accounts</Link>
        </div>
      </header>
      <div className="mx-auto max-w-lg pb-20">
        {children}
        <footer className="px-4 pb-4 pt-8 text-center text-[11px] text-gray-400 print:hidden">
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
            <Link to="/how-it-works" className="underline">How it works</Link>
            <Link to="/legal/terms" className="underline">Terms</Link>
            <Link to="/legal/privacy" className="underline">Privacy</Link>
            <Link to="/legal/refunds" className="underline">Refunds</Link>
            <Link to="/contact" className="underline">Contact</Link>
          </div>
          <p className="mt-2">Eatly · Cash on delivery</p>
        </footer>
      </div>
      <BottomNav />
    </div>
  );
}
