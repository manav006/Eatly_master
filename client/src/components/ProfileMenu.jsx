import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Bell,
  Bike,
  Building2,
  Check,
  ChevronDown,
  Heart,
  LogOut,
  MapPinHouse,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore.js';
import { useLogout } from '../lib/useLogout.js';
import { areasForUser, AREA_PATHS, currentAreaForPath } from '../lib/areas.js';
import Avatar from './ui/Avatar.jsx';

const AREA_ICONS = {
  customer: MapPinHouse,
  rider: Bike,
  restaurant: Building2,
  admin: ShoppingBag,
};

function MenuLink({ to, icon: Icon, label, onClick }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700"
    >
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      {label}
    </Link>
  );
}

// Profile dropdown used by every shell. The customer site uses the minimal
// variant (Profile, Orders, Log out only); the partner, rider and admin
// shells also get "Switch to" areas and "Work with Eatly" links.
export default function ProfileMenu({ align = 'right', minimal = false }) {
  const user = useAuthStore((state) => state.user);
  const logout = useLogout();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onClick(event) {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  if (!user) return null;

  const areas = areasForUser(user);
  const currentArea = currentAreaForPath(pathname);
  const close = () => setOpen(false);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex min-h-11 items-center gap-2 rounded-full py-1 pl-1 pr-2 text-sm font-semibold text-ink-800 hover:bg-ink-100"
      >
        <Avatar name={user.name || user.email || 'Profile'} src={user.avatarUrl} size="sm" />
        <span className="hidden max-w-32 truncate sm:block">{user.name || 'Profile'}</span>
        <ChevronDown className="h-4 w-4 text-ink-500" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute top-[calc(100%+8px)] z-50 w-72 max-w-[90vw] rounded-card border border-ink-100 bg-white p-2 shadow-pop ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="border-b border-ink-100 px-3 py-2.5">
            <p className="truncate text-sm font-bold text-ink-900">{user.name || 'Your account'}</p>
            <p className="truncate text-xs text-ink-500">{user.email || user.phone || ''}</p>
          </div>

          <div className="py-1">
            <MenuLink to="/profile" icon={User} label="Profile" onClick={close} />
            <MenuLink to="/orders" icon={ShoppingBag} label="Orders" onClick={close} />
            {!minimal && (
              <>
                <MenuLink to="/favorites" icon={Heart} label="Favourites" onClick={close} />
                <MenuLink to="/notifications" icon={Bell} label="Notifications" onClick={close} />
              </>
            )}
          </div>

          {!minimal && (
            <>
              <div className="border-t border-ink-100 py-1">
                <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-ink-400">Switch to</p>
                {areas.map((area) => {
                  const Icon = AREA_ICONS[area] || User;
                  const labels = {
                    customer: 'Customer view',
                    rider: 'Rider dashboard',
                    restaurant: 'Restaurant dashboard',
                    admin: 'Admin panel',
                  };
                  return (
                    <Link
                      key={area}
                      to={AREA_PATHS[area]}
                      onClick={close}
                      className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-700 hover:bg-brand-50 hover:text-brand-700"
                    >
                      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="flex-1">{labels[area]}</span>
                      {currentArea === area && <Check className="h-4 w-4 text-brand-600" aria-hidden="true" />}
                    </Link>
                  );
                })}
              </div>

              {(!areas.includes('restaurant') || !areas.includes('rider')) && (
                <div className="border-t border-ink-100 py-1">
                  <p className="px-3 pb-1 pt-2 text-[11px] font-bold uppercase tracking-wide text-ink-400">
                    Work with Eatly
                  </p>
                  {!areas.includes('restaurant') && (
                    <MenuLink to="/partner" icon={Building2} label="Partner with Eatly" onClick={close} />
                  )}
                  {!areas.includes('rider') && (
                    <MenuLink to="/ride" icon={Bike} label="Ride with Eatly" onClick={close} />
                  )}
                </div>
              )}
            </>
          )}

          <div className="border-t border-ink-100 pt-1">
            <button
              type="button"
              onClick={async () => {
                close();
                await logout();
              }}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-semibold text-red-600 hover:bg-red-50"
            >
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
