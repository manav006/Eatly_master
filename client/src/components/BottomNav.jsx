import { NavLink } from 'react-router-dom';
import { Home, Search, ShoppingBag, ShoppingCart, User } from 'lucide-react';
import { useAuthStore } from '../store/authStore.js';
import { useCart } from '../lib/cartHooks.js';

const TABS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/orders', label: 'Orders', icon: ShoppingBag, needsAuth: true },
  { to: '/cart', label: 'Cart', icon: ShoppingCart, needsAuth: true },
  { to: '/profile', label: 'Profile', icon: User, needsAuth: true },
];

export default function BottomNav() {
  const user = useAuthStore((state) => state.user);
  const cartQuery = useCart();
  const cartCount = cartQuery.data?.itemCount || 0;

  return (
    <nav
      aria-label="Customer"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden md:hidden"
    >
      <div className="mx-auto flex max-w-lg">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const to = tab.needsAuth && !user ? '/login' : tab.to;
          return (
            <NavLink
              key={tab.to}
              to={to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] font-semibold ${
                  isActive ? 'text-brand-600' : 'text-ink-500'
                }`
              }
            >
              <span className="relative">
                <Icon className="h-6 w-6" aria-hidden="true" />
                {tab.to === '/cart' && cartCount > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-brand-500 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                ) : null}
              </span>
              {tab.label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
