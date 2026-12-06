import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getRiderEarnings } from '../../api/rider.js';
import { formatPaise, formatDateTime } from '../../lib/format.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

export default function RiderEarnings() {
  const earningsQuery = useQuery({
    queryKey: ['rider-earnings'],
    queryFn: getRiderEarnings,
    retry: false,
  });

  if (earningsQuery.isLoading) {
    return (
      <div className="mx-auto max-w-lg space-y-3">
        <LineSkeleton className="h-24 w-full rounded-2xl" />
        <LineSkeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  if (earningsQuery.isError) {
    return (
      <div className="mx-auto max-w-lg">
        <ErrorState message="Could not load your earnings." onRetry={() => earningsQuery.refetch()} />
      </div>
    );
  }

  const earnings = earningsQuery.data;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div>
        <Link to="/rider" className="text-xs font-semibold text-eatly">
          ← Back
        </Link>
        <h1 className="text-xl font-extrabold">Earnings</h1>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-green-600 p-4 text-white">
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-80">Today</p>
          <p className="mt-1 text-2xl font-extrabold">{formatPaise(earnings.todayPaise)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">This week</p>
          <p className="mt-1 text-2xl font-extrabold">{formatPaise(earnings.weekPaise)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">All time</p>
          <p className="mt-1 text-xl font-extrabold">{formatPaise(earnings.allTimePaise)}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
            Cash in hand
          </p>
          <p className="mt-1 text-xl font-extrabold text-amber-800">
            {formatPaise(earnings.cashInHand)}
          </p>
        </div>
      </div>

      <p className="rounded-lg bg-gray-100 px-3 py-2 text-xs text-gray-600">
        Cash in hand is the money you collected from customers. Hand it to Eatly at settlement.
      </p>

      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Per-delivery earnings</h2>
        {earnings.deliveries.length === 0 ? (
          <div className="mt-2">
            <EmptyState title="No deliveries yet" message="Complete your first delivery to see earnings." />
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100 text-sm">
            {earnings.deliveries.map((delivery) => (
              <li key={delivery.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">{delivery.orderNo}</p>
                  <p className="text-xs text-gray-400">
                    {formatDateTime(delivery.deliveredAt)} · {delivery.distanceKm} km
                  </p>
                </div>
                <span className="font-bold text-green-700">+{formatPaise(delivery.earning)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
