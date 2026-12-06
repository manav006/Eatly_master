import { useEffect, useState } from 'react';
import { formatPaise } from '../../lib/format.js';

function useCountdown(expiresAt) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, new Date(expiresAt).getTime() - now);
  return {
    left,
    label: `${Math.floor(left / 60000)}:${String(Math.floor((left % 60000) / 1000)).padStart(2, '0')}`,
  };
}

export default function OfferPopup({ offer, soundOn, onEnableSound, accepting, onAccept, onDecline }) {
  const countdown = useCountdown(offer.expiresAt);
  const restaurant = offer.order?.restaurant || {};
  const drop = offer.order?.dropAddress || {};

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-lg rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">New delivery offer</h2>
          <span
            className={`rounded-full px-3 py-1 text-sm font-bold ${
              countdown.left <= 10000 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
            }`}
          >
            {countdown.label}
          </span>
        </div>

        {!soundOn ? (
          <button
            onClick={onEnableSound}
            className="mt-2 w-full rounded-lg bg-gray-100 px-3 py-2 text-xs font-semibold text-gray-700"
          >
            🔔 Enable sound for new offers
          </button>
        ) : null}

        <div className="mt-4 space-y-3 text-sm">
          <div className="flex gap-3">
            <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-eatly" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Pick up</p>
              <p className="font-semibold">{restaurant.name || offer.order?.restaurantName}</p>
              <p className="text-xs text-gray-500">
                {[restaurant.address?.line1, restaurant.address?.city].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-green-600" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">Drop</p>
              <p className="font-semibold">Customer</p>
              <p className="text-xs text-gray-500">
                {[drop.line1, drop.line2, drop.city, drop.pincode].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3 text-sm">
          <span className="text-gray-500">{offer.distanceKm ?? '–'} km</span>
          <span className="font-bold text-gray-900">You earn {formatPaise(offer.earning || 0)}</span>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={onDecline}
            disabled={accepting}
            className="flex-1 rounded-xl border border-gray-300 py-3 text-sm font-bold text-gray-600 disabled:opacity-50"
          >
            Decline
          </button>
          <button
            onClick={onAccept}
            disabled={accepting || countdown.left === 0}
            className="flex-[2] rounded-xl bg-eatly py-3 text-sm font-bold text-white disabled:opacity-50"
          >
            {accepting ? 'Accepting...' : 'Accept delivery'}
          </button>
        </div>
      </div>
    </div>
  );
}
