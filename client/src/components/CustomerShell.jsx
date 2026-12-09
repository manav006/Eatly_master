import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AtSign, ChevronDown, Globe, MapPin, MessageCircle, Search, ShoppingCart, X } from 'lucide-react';
import BottomNav from './BottomNav.jsx';
import NotificationBell from './NotificationBell.jsx';
import ProfileMenu from './ProfileMenu.jsx';
import AreaPill from './AreaPill.jsx';
import Button from './ui/Button.jsx';
import { useAuthStore } from '../store/authStore.js';
import { useCurrentLocation } from '../store/locationStore.js';
import { fetchPublicConfig } from '../api/auth.js';
import { useCart } from '../lib/cartHooks.js';

function useDemoStrip() {
  const [demoMode, setDemoMode] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => {
    fetchPublicConfig()
      .then((config) => setDemoMode(Boolean(config.demoMode)))
      .catch(() => {});
  }, []);
  return { demoMode, dismissed, dismiss: () => setDismissed(true) };
}

export default function CustomerShell({ children }) {
  const user = useAuthStore((state) => state.user);
  const location = useCurrentLocation();
  const navigate = useNavigate();
  const cartQuery = useCart();
  const cartCount = cartQuery.data?.itemCount || 0;
  const { demoMode, dismissed, dismiss } = useDemoStrip();
  const [searchText, setSearchText] = useState('');

  function submitSearch(event) {
    event.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  }

  const locationLabel = location?.label || 'Choose location';

  return (
    <div className="min-h-screen bg-[#F7F7F5] text-ink-900">
      {demoMode && !dismissed && (
        <div className="flex items-center justify-center gap-3 bg-brand-600 px-4 py-1.5 text-center text-xs font-semibold text-white print:hidden">
          <p>
            Demo mode — you are exploring a demo. See{' '}
            <Link to="/demo" className="underline">
              demo accounts
            </Link>
          </p>
          <button type="button" onClick={dismiss} aria-label="Dismiss demo banner" className="rounded-full p-0.5 hover:bg-white/20">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/95 shadow-[0_1px_0_rgba(23,23,22,0.04)] backdrop-blur print:hidden">
        <div className="mx-auto flex h-16 w-full max-w-shell items-center gap-3 px-4">
          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Eatly home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-lg font-extrabold text-white">e</span>
            <span className="text-xl font-extrabold tracking-tight text-ink-900">eatly</span>
          </Link>

          <Link
            to="/location"
            className="hidden min-h-11 min-w-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm hover:bg-ink-50 sm:flex"
            aria-label={`Delivery location: ${locationLabel}. Change location`}
          >
            <MapPin className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span className="max-w-44 truncate font-medium text-ink-700">{locationLabel}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
          </Link>

          <form onSubmit={submitSearch} className="mx-2 hidden flex-1 md:block" role="search">
            <label className="relative block">
              <span className="sr-only">Search restaurants and dishes</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" aria-hidden="true" />
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search for restaurants or dishes"
                className="min-h-11 w-full rounded-full border border-ink-200 bg-ink-50 py-2.5 pl-11 pr-4 text-sm outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
              />
            </label>
          </form>

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:ml-0">
            <AreaPill />
            <NotificationBell className="!bg-transparent hover:!bg-ink-100" />
            <Link
              to="/cart"
              className="relative flex min-h-11 min-w-11 items-center justify-center rounded-full hover:bg-ink-100"
              aria-label={`Cart, ${cartCount} items`}
            >
              <ShoppingCart className="h-5 w-5 text-ink-700" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute right-0.5 top-0.5 min-w-5 rounded-full bg-brand-500 px-1 text-center text-[10px] font-bold leading-5 text-white">
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </Link>
            {user ? (
              <ProfileMenu />
            ) : (
              <Button to="/login" size="sm" className="ml-1 hidden sm:inline-flex">
                Log in
              </Button>
            )}
          </div>
        </div>

        <div className="px-4 pb-3 md:hidden">
          <Link
            to="/location"
            className="flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm"
            aria-label={`Delivery location: ${locationLabel}. Change location`}
          >
            <MapPin className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
            <span className="truncate font-medium text-ink-700">{locationLabel}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
          </Link>
          <form onSubmit={submitSearch} role="search">
            <label className="relative block">
              <span className="sr-only">Search restaurants and dishes</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" aria-hidden="true" />
              <input
                type="search"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
                placeholder="Search for restaurants or dishes"
                className="min-h-11 w-full rounded-full border border-ink-200 bg-ink-50 py-2.5 pl-11 pr-4 text-sm outline-none focus:border-brand-500 focus:bg-white focus:ring-2 focus:ring-brand-100"
              />
            </label>
          </form>
        </div>

        {user && (
          <span className="sr-only">
            Signed in as {user.name || user.email || user.phone}
          </span>
        )}
      </header>

      <div className="mx-auto w-full max-w-shell pb-24 md:pb-10">
        {children}

        <footer className="mt-12 border-t border-ink-100 bg-white px-4 py-10 print:hidden">
          <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
            <div className="col-span-2 md:col-span-1">
              <p className="text-lg font-extrabold text-ink-900">eatly</p>
              <p className="mt-2 max-w-xs text-sm text-ink-500">
                Fresh food from neighbourhood restaurants, delivered to your door. Cash on delivery.
              </p>
              <div className="mt-4 flex gap-2">
                {[
                  [AtSign, 'Eatly on social media (placeholder)'],
                  [Globe, 'Eatly website (placeholder)'],
                  [MessageCircle, 'Eatly community chat (placeholder)'],
                ].map(([Icon, label]) => (
                  <a
                    key={label}
                    href="#"
                    aria-label={label}
                    onClick={(event) => event.preventDefault()}
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-100 text-ink-600 hover:bg-brand-50 hover:text-brand-600"
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>

            <nav aria-label="Company">
              <h3 className="text-sm font-bold text-ink-900">Company</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-600">
                <li><Link to="/how-it-works" className="hover:text-brand-600">About</Link></li>
                <li><Link to="/contact" className="hover:text-brand-600">Contact</Link></li>
                <li><Link to="/demo" className="hover:text-brand-600">Demo accounts</Link></li>
              </ul>
            </nav>

            <nav aria-label="Legal">
              <h3 className="text-sm font-bold text-ink-900">Legal</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-600">
                <li><Link to="/legal/privacy" className="hover:text-brand-600">Privacy policy</Link></li>
                <li><Link to="/legal/terms" className="hover:text-brand-600">Terms of use</Link></li>
                <li><Link to="/legal/refunds" className="hover:text-brand-600">Refund policy</Link></li>
              </ul>
            </nav>

            <div className="grid grid-cols-2 gap-8 md:col-span-1 md:grid-cols-1">
              <nav aria-label="For restaurants">
                <h3 className="text-sm font-bold text-ink-900">For restaurants</h3>
                <ul className="mt-3 space-y-2.5 text-sm text-ink-600">
                  <li><Link to="/partner" className="hover:text-brand-600">Partner with Eatly</Link></li>
                  <li><Link to="/partner/register" className="hover:text-brand-600">Register your restaurant</Link></li>
                </ul>
              </nav>
              <nav aria-label="Deliver with us">
                <h3 className="text-sm font-bold text-ink-900">Deliver with us</h3>
                <ul className="mt-3 space-y-2.5 text-sm text-ink-600">
                  <li><Link to="/ride" className="hover:text-brand-600">Ride with Eatly</Link></li>
                  <li><Link to="/ride/register" className="hover:text-brand-600">Start earning</Link></li>
                </ul>
              </nav>
            </div>
          </div>
          <p className="mt-8 border-t border-ink-100 pt-4 text-center text-xs text-ink-400">
            © {new Date().getFullYear()} Eatly · Cash on delivery · Made for food lovers
          </p>
        </footer>
      </div>

      <BottomNav />
    </div>
  );
}
