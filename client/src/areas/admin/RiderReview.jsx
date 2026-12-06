import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { approveRider, blockRider, getRider, rejectRider } from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise } from '../../lib/format.js';

const DOC_LABELS = {
  selfie: 'Selfie',
  licence: 'Driving licence',
  vehicle_rc: 'Vehicle RC',
  id_proof: 'ID proof',
  other: 'Other document',
};

export default function RiderReview() {
  const { riderId } = useParams();
  const [rider, setRider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState('');
  const [showReject, setShowReject] = useState(false);

  useEffect(() => {
    getRider(riderId)
      .then(setRider)
      .catch((err) => setError(apiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, [riderId]);

  async function act(action) {
    setBusy(true);
    setError('');
    try {
      const updated =
        action === 'approve'
          ? await approveRider(riderId)
          : action === 'reject'
            ? await rejectRider(riderId, reason)
            : await blockRider(riderId);
      setRider(updated);
      setShowReject(false);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="py-8 text-center text-gray-400">Loading rider...</p>;
  if (error && !rider) return <div className="rounded-lg bg-red-50 px-4 py-3 text-red-700">{error}</div>;
  if (!rider) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <Link to="/admin/riders" className="text-xs font-semibold text-eatly">
          ← All riders
        </Link>
        <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-bold uppercase text-gray-600">
          {rider.kycStatus}
        </span>
      </div>

      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <section className="rounded-2xl border border-gray-200 bg-white p-5">
        <h1 className="text-xl font-bold">{rider.user?.name || 'Unnamed rider'}</h1>
        <p className="text-sm text-gray-500">
          {rider.user?.phone} {rider.user?.email ? `· ${rider.user.email}` : ''}
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
          <dt className="text-gray-500">Vehicle</dt>
          <dd className="col-span-2 font-medium">
            {rider.vehicleType} · {rider.vehicleNo}
          </dd>
          <dt className="text-gray-500">Licence</dt>
          <dd className="col-span-2 font-medium">{rider.licenseNo}</dd>
          <dt className="text-gray-500">Online</dt>
          <dd className="col-span-2 font-medium">{rider.isOnline ? 'Yes' : 'No'}</dd>
          <dt className="text-gray-500">Cash in hand</dt>
          <dd className="col-span-2 font-medium">{formatPaise(rider.cashInHand)}</dd>
          {rider.bank?.upiId ? (
            <>
              <dt className="text-gray-500">UPI</dt>
              <dd className="col-span-2 font-medium">{rider.bank.upiId}</dd>
            </>
          ) : null}
        </dl>
        {rider.rejectReason ? (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Last rejection reason: {rider.rejectReason}
          </p>
        ) : null}
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5">
        <h2 className="font-semibold">KYC documents</h2>
        {rider.kycDocs.length === 0 ? (
          <p className="mt-2 text-sm text-gray-500">No documents uploaded yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100">
            {rider.kycDocs.map((doc) => (
              <li key={doc.type} className="flex items-center justify-between gap-2 py-2 text-sm">
                <div>
                  <p className="font-medium">{DOC_LABELS[doc.type] || doc.type}</p>
                  {doc.number ? <p className="text-xs text-gray-500">{doc.number}</p> : null}
                </div>
                {doc.url ? (
                  <a
                    href={doc.url}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-eatly px-3 py-1 text-xs font-semibold text-eatly"
                  >
                    Open file
                  </a>
                ) : (
                  <span className="text-xs text-gray-400">No file</span>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-gray-400">
          Document links are temporary (about 10 minutes) for privacy.
        </p>
      </section>

      <section className="space-y-2">
        {showReject ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
            <label className="text-sm font-semibold text-red-700">Reason for rejection</label>
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. Licence photo is blurry"
              className="mt-1 w-full rounded-lg border border-red-200 px-3 py-2 text-sm"
            />
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => act('reject')}
                disabled={busy || reason.trim().length < 3}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Confirm reject
              </button>
              <button
                onClick={() => setShowReject(false)}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => act('approve')}
              disabled={busy}
              className="rounded-lg bg-green-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              Approve
            </button>
            <button
              onClick={() => setShowReject(true)}
              disabled={busy}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm font-bold text-red-600 disabled:opacity-50"
            >
              Reject
            </button>
            <button
              onClick={() => act('block')}
              disabled={busy}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-bold text-gray-700 disabled:opacity-50"
            >
              Block
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
