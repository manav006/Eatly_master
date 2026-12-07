import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listRiders } from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';

const TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'rejected', label: 'Rejected' },
];

const STATUS_TONE = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  blocked: 'bg-gray-200 text-gray-700',
};

export default function AdminRiders() {
  const [status, setStatus] = useState('pending');
  const [riders, setRiders] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listRiders({ status, page, limit: 10 })
      .then((res) => {
        if (!active) return;
        setRiders(res.data);
        setMeta(res.meta);
      })
      .catch((err) => active && setError(apiErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [status, page]);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Delivery partners</h1>
          <p className="text-sm text-gray-500">Review KYC, approve, reject or block riders.</p>
        </div>
        <Link to="/admin/restaurants" className="text-xs font-semibold text-eatly">
          ← Restaurants
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => {
              setStatus(tab.value);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              status === tab.value ? 'bg-eatly text-white' : 'border border-gray-200 bg-white text-gray-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="space-y-3">
        {loading && <p className="text-gray-400">Loading...</p>}
        {!loading && riders.length === 0 && <p className="text-gray-500">No riders in this list.</p>}

        {riders.map((rider) => (
          <Link
            key={rider.id}
            to={`/admin/riders/${rider.id}`}
            className="block rounded-2xl border border-gray-200 bg-white p-4 transition hover:border-eatly"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{rider.user?.name || 'Unnamed rider'}</p>
                <p className="truncate text-sm text-gray-500">
                  {rider.user?.phone} · {rider.vehicleType} {rider.vehicleNo}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  STATUS_TONE[rider.kycStatus]
                }`}
              >
                {rider.kycStatus}
              </span>
            </div>
          </Link>
        ))}
      </div>

      {meta.pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-gray-300 px-3 py-1 disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-gray-500">
            Page {meta.page} of {meta.pages}
          </span>
          <button
            disabled={page >= meta.pages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-gray-300 px-3 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}
