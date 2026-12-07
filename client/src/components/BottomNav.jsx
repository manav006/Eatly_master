import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { useCart } from '../lib/cartHooks.js';

const TABS = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/search', label: 'Search', icon: '🔍' },
  { to: '/cart', label: 'Cart', icon: '🛒', needsAuth: true },
  { to: '/orders', label: 'Orders', icon: '🧾', needsAuth: true },
  { to: '/profile', label: 'Profile', icon: '👤', needsAuth: true },
];

export default function BottomNav() {
  const user = useAuthStore((state) => state.user);
  const cartQuery = useCart();
  const cartCount = cartQuery.data?.itemCount || 0;

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] print:hidden">
      <div className="mx-auto flex max-w-lg">
        {TABS.map((tab) => {
          const to = tab.needsAuth && !user ? '/login' : tab.to;
          return (
            <NavLink
              key={tab.to}
              to={to}
              end={tab.to === '/'}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                  isActive ? 'text-eatly' : 'text-gray-500'
                }`
              }
            >
              <span className="relative text-lg leading-none">
                {tab.icon}
                {tab.to === '/cart' && cartCount > 0 ? (
                  <span className="absolute -right-2.5 -top-1.5 min-w-[18px] rounded-full bg-eatly px-1 text-center text-[10px] font-bold leading-[18px] text-white">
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
