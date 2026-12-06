import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { listRiderDeliveries } from '../../api/rider.js';
import { formatPaise, formatDateTime, statusChipClass, statusLabel } from '../../lib/format.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

const FILTERS = [
  { value: '', label: 'All' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function RiderHistory() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const historyQuery = useQuery({
    queryKey: ['rider-history', status, page],
    queryFn: () => listRiderDeliveries({ status: status || undefined, page, limit: 10 }),
    retry: false,
  });

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div>
        <Link to="/rider" className="text-xs font-semibold text-eatly">
          ← Back
        </Link>
        <h1 className="text-xl font-extrabold">Delivery history</h1>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((filter) => (
          <button
            key={filter.value}
            onClick={() => {
              setStatus(filter.value);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              status === filter.value ? 'bg-eatly text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200'
            }`}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {historyQuery.isLoading ? (
        <div className="space-y-2">
          <LineSkeleton className="h-16 w-full rounded-xl" />
          <LineSkeleton className="h-16 w-full rounded-xl" />
        </div>
      ) : historyQuery.isError ? (
        <ErrorState message="Could not load your deliveries." onRetry={() => historyQuery.refetch()} />
      ) : (historyQuery.data?.items ?? []).length === 0 ? (
        <EmptyState title="No deliveries" message="Deliveries you finish will appear here." />
      ) : (
        <ul className="space-y-2">
          {historyQuery.data.items.map((delivery) => (
            <li key={delivery.id} className="rounded-xl border border-gray-200 bg-white p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{delivery.order?.orderNo || delivery.order}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusChipClass(delivery.status)}`}>
                  {statusLabel(delivery.status)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs text-gray-500">
                <span>{formatDateTime(delivery.deliveredAt || delivery.pickedUpAt || delivery.assignedAt)}</span>
                <span>
                  {delivery.distanceKm} km · <span className="font-bold text-green-700">{formatPaise(delivery.earning || 0)}</span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {historyQuery.data?.meta?.totalPages > 1 ? (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            className="rounded-lg border border-gray-300 px-3 py-1 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-gray-500">
            Page {historyQuery.data.meta.page} of {historyQuery.data.meta.totalPages}
          </span>
          <button
            disabled={page >= historyQuery.data.meta.totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-lg border border-gray-300 px-3 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
