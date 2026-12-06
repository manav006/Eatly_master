import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listRestaurants } from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { STATUS_LABELS } from '../../lib/constants.js';

const TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'rejected', label: 'Rejected' },
];

const STATUS_TONE = {
  pending: 'bg-amber-100 text-amber-700',
  approved: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
  suspended: 'bg-gray-200 text-gray-700',
};

export default function AdminHome() {
  const [status, setStatus] = useState('pending');
  const [restaurants, setRestaurants] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listRestaurants({ status, page, limit: 10 })
      .then((res) => {
        if (!active) return;
        setRestaurants(res.data);
        setMeta(res.meta);
      })
      .catch((err) => active && setError(apiErrorMessage(err)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [status, page]);

  function changeTab(value) {
    setStatus(value);
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Restaurants</h1>
        <p className="text-sm text-gray-500">Review registrations and manage approved or suspended outlets.</p>
        <Link to="/admin/riders" className="mt-2 inline-block text-sm font-semibold text-eatly">
          Delivery partners →
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => changeTab(tab.value)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${
              status === tab.value ? 'bg-eatly text-white' : 'bg-white text-gray-600 border border-gray-200'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="space-y-3">
        {loading && <p className="text-gray-400">Loading...</p>}
        {!loading && restaurants.length === 0 && <p className="text-gray-500">No restaurants in this list.</p>}

        {restaurants.map((restaurant) => (
          <Link
            key={restaurant.id}
            to={`/admin/restaurants/${restaurant.id}`}
            className="block rounded-2xl border border-gray-200 bg-white p-4 transition hover:border-eatly"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{restaurant.name}</p>
                <p className="truncate text-sm text-gray-500">
                  {restaurant.address?.city} · {(restaurant.cuisines || []).join(', ') || 'No cuisines'}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  STATUS_TONE[restaurant.status]
                }`}
              >
                {STATUS_LABELS[restaurant.status]}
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
