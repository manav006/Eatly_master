import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';

const TABS = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/search', label: 'Search', icon: '🔍' },
  { to: '/orders', label: 'Orders', icon: '🧾' },
  { to: '/profile', label: 'Profile', icon: '👤' },
];

export default function BottomNav() {
  const user = useAuthStore((state) => state.user);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex max-w-lg">
        {TABS.map((tab) => {
          const to = tab.to === '/profile' && !user ? '/login' : tab.to;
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
              <span className="text-lg leading-none">{tab.icon}</span>
              {tab.label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
