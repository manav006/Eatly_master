import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  getRestaurant,
  approveRestaurant,
  rejectRestaurant,
  suspendRestaurant,
  unsuspendRestaurant,
  updateCommission,
} from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { STATUS_LABELS } from '../../lib/constants.js';
import { formatPaise } from '../../lib/format.js';
import { ConfirmDialog } from '../../components/admin/AdminUI.jsx';

export default function RestaurantReview() {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState(null);
  const [commission, setCommission] = useState('20');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState(null);

  async function load() {
    setError('');
    try {
      const data = await getRestaurant(restaurantId);
      setRestaurant(data);
      setCommission(String(data.commissionPct ?? 20));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [restaurantId]);

  async function run(action) {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await action();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="py-10 text-center text-gray-400">Loading restaurant...</p>;
  if (!restaurant) return <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/admin/restaurants" className="text-sm font-medium text-eatly">
        &larr; Back to restaurants
      </Link>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{restaurant.name}</h1>
            <p className="text-sm text-gray-500">{restaurant.description || 'No description'}</p>
          </div>
          <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold text-gray-700">
            {STATUS_LABELS[restaurant.status]}
          </span>
        </div>

        {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        {message && <div className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{message}</div>}

        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <p><span className="text-gray-500">Owner phone:</span> {restaurant.phone || '—'}</p>
          <p><span className="text-gray-500">Email:</span> {restaurant.email || '—'}</p>
          <p><span className="text-gray-500">Address:</span> {restaurant.address?.line1}, {restaurant.address?.city} {restaurant.address?.pincode}</p>
          <p><span className="text-gray-500">Pin:</span> [{restaurant.location?.coordinates?.[0]}, {restaurant.location?.coordinates?.[1]}]</p>
          <p><span className="text-gray-500">Cuisines:</span> {(restaurant.cuisines || []).join(', ') || '—'}</p>
          <p><span className="text-gray-500">Cost for two:</span> {formatPaise(restaurant.costForTwo)}</p>
          <p><span className="text-gray-500">Veg only:</span> {restaurant.isVegOnly ? 'Yes' : 'No'}</p>
          {restaurant.status === 'rejected' && (
            <p><span className="text-gray-500">Reject reason:</span> {restaurant.rejectReason || '—'}</p>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold">Documents</h2>
        <p className="mt-1 text-sm text-gray-500">Private documents open with a temporary signed link (10 minutes).</p>
        <div className="mt-3 space-y-2">
          {(restaurant.documents || []).length === 0 && <p className="text-sm text-gray-500">No documents attached.</p>}
          {restaurant.documents.map((doc) => (
            <div key={doc.type} className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-2 text-sm">
              <span className="font-medium capitalize">{doc.type.replace('_', ' ')}</span>
              <span className="text-gray-500">{doc.number || 'No number'}</span>
              {doc.url ? (
                <a href={doc.url} target="_blank" rel="noreferrer" className="font-medium text-eatly">
                  Open file
                </a>
              ) : (
                <span className="text-gray-400">{doc.hasFile ? 'File attached' : 'No file'}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold">Bank details</h2>
        <div className="mt-2 grid gap-2 text-sm sm:grid-cols-3">
          <p><span className="text-gray-500">Holder:</span> {restaurant.bank?.holderName || '—'}</p>
          <p><span className="text-gray-500">Account:</span> {restaurant.bank?.accountNoMasked || '—'}</p>
          <p><span className="text-gray-500">IFSC:</span> {restaurant.bank?.ifsc || '—'}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-lg font-bold">Decision</h2>

        <div className="mt-3 flex flex-wrap items-end gap-3">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Commission %</span>
            <input
              value={commission}
              onChange={(e) => setCommission(e.target.value)}
              className="mt-1 w-28 rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
            />
          </label>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await approveRestaurant(restaurant.id, Number(commission));
                setMessage('Restaurant approved.');
                await load();
              })
            }
            className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-60"
          >
            Approve
          </button>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                await updateCommission(restaurant.id, Number(commission));
                setMessage('Commission saved.');
                await load();
              })
            }
            className="rounded-lg border border-eatly px-4 py-2 text-sm font-semibold text-eatly disabled:opacity-60"
          >
            Save commission
          </button>
          {restaurant.status === 'suspended' ? (
            <button
              disabled={busy}
              onClick={() => setConfirm('unsuspend')}
              className="rounded-lg border border-green-300 px-4 py-2 text-sm font-medium text-green-700 disabled:opacity-60"
            >
              Unsuspend
            </button>
          ) : (
            <button
              disabled={busy}
              onClick={() => setConfirm('suspend')}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:border-gray-400 disabled:opacity-60"
            >
              Suspend
            </button>
          )}
        </div>

        <div className="mt-4">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Rejection reason</span>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              placeholder="Explain what the owner needs to fix"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
            />
          </label>
          <button
            disabled={busy || reason.trim().length < 3}
            onClick={() =>
              run(async () => {
                await rejectRestaurant(restaurant.id, reason.trim());
                setMessage('Restaurant rejected.');
                await load();
              })
            }
            className="mt-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            Reject
          </button>
        </div>
      </div>

      <button onClick={() => navigate('/admin/restaurants')} className="text-sm text-gray-500 underline">
        Back to list
      </button>

      <ConfirmDialog
        open={confirm === 'suspend'}
        title="Suspend this restaurant?"
        message="It disappears from customer search immediately and cannot take orders."
        confirmLabel="Suspend"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          run(async () => {
            await suspendRestaurant(restaurant.id);
            setConfirm(null);
            setMessage('Restaurant suspended.');
            await load();
          })
        }
      />
      <ConfirmDialog
        open={confirm === 'unsuspend'}
        title="Unsuspend this restaurant?"
        message="It becomes approved again (and stays closed until the owner opens it)."
        confirmLabel="Unsuspend"
        tone="primary"
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() =>
          run(async () => {
            await unsuspendRestaurant(restaurant.id);
            setConfirm(null);
            setMessage('Restaurant unsuspended.');
            await load();
          })
        }
      />
    </div>
  );
}
