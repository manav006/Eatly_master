import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Bike, Building2, Check, ShieldCheck, UtensilsCrossed } from 'lucide-react';
import { useAuthStore } from '../store/authStore.js';
import { getMe } from '../api/users.js';
import { capabilitiesForUser, rememberArea } from '../lib/areas.js';
import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import { cn } from '../lib/cn.js';

const STATUS_TEXT = {
  pending: 'Pending approval',
  approved: 'Approved',
  rejected: 'Needs attention',
  suspended: 'Suspended',
  blocked: 'Blocked',
};

export default function WhereToPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [selected, setSelected] = useState('customer');
  const [remember, setRemember] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMe()
      .then(setUser)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [setUser]);

  if (loading && !user?.capabilities) {
    return (
      <div className="flex justify-center py-16" aria-label="Loading your areas">
        <Spinner className="h-8 w-8 text-brand-500" />
      </div>
    );
  }

  const caps = capabilitiesForUser(user);
  const hasExtra = Boolean(caps.isAdmin || caps.restaurant || caps.rider);

  if (!hasExtra) {
    return <Navigate to="/" replace />;
  }

  const options = [
    {
      area: 'customer',
      icon: UtensilsCrossed,
      title: 'Order food',
      text: 'Browse restaurants and order as a customer.',
      badge: 'Default',
    },
    ...(caps.restaurant
      ? [
          {
            area: 'restaurant',
            icon: Building2,
            title: 'Open my restaurant dashboard',
            text: `${caps.restaurant.name || 'Your restaurant'} · ${STATUS_TEXT[caps.restaurant.status] || caps.restaurant.status || ''}`,
          },
        ]
      : []),
    ...(caps.rider
      ? [
          {
            area: 'rider',
            icon: Bike,
            title: 'Open my rider dashboard',
            text: `Delivery partner · ${STATUS_TEXT[caps.rider.status] || caps.rider.status || ''}`,
          },
        ]
      : []),
    ...(caps.isAdmin
      ? [
          {
            area: 'admin',
            icon: ShieldCheck,
            title: 'Admin panel',
            text: caps.isSuperAdmin ? 'Super admin' : 'Eatly admin',
          },
        ]
      : []),
  ];

  function continueToChoice() {
    if (remember) rememberArea(user, selected);
    const paths = { customer: '/', restaurant: '/restaurant', rider: '/rider', admin: '/admin' };
    navigate(paths[selected] || '/', { replace: true });
  }

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-10">
      <h1 className="text-2xl font-extrabold text-ink-900">Where to?</h1>
      <p className="mt-1 text-sm text-ink-500">
        One account, several areas. Pick where you want to go — you can switch anytime from the
        profile menu.
      </p>

      <div className="mt-6 space-y-3" role="radiogroup" aria-label="Choose an area">
        {options.map((option) => {
          const Icon = option.icon;
          const isSelected = selected === option.area;
          return (
            <button
              key={option.area}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => setSelected(option.area)}
              className={cn(
                'flex min-h-16 w-full items-center gap-3 rounded-card border bg-white p-4 text-left shadow-card transition',
                isSelected ? 'border-brand-500 ring-2 ring-brand-100' : 'border-ink-100 hover:border-brand-300'
              )}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2 font-bold text-ink-900">
                  {option.title}
                  {option.badge && (
                    <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      {option.badge}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block truncate text-sm text-ink-500">{option.text}</span>
              </span>
              {isSelected && <Check className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink-700">
        <input
          type="checkbox"
          checked={remember}
          onChange={(event) => setRemember(event.target.checked)}
          className="h-5 w-5 rounded accent-brand-600"
        />
        Remember my choice on this device
      </label>

      <Button size="lg" className="mt-4 w-full" onClick={continueToChoice}>
        Continue
      </Button>

      <Card className="mt-6 p-4 text-sm text-ink-500">
        Just here to eat? <span className="font-semibold text-ink-800">Order food</span> is always
        one tap away from the Customer view in your profile menu.
      </Card>
    </div>
  );
}
