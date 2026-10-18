import { STATUS_LABELS } from '../../lib/constants.js';

const TONE = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  approved: 'bg-green-50 text-green-700 border-green-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  suspended: 'bg-gray-100 text-gray-700 border-gray-300',
};

export default function ApprovalStatus({ restaurant, onEdit, onRefresh }) {
  const status = restaurant.status;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-gray-500">Restaurant</p>
        <h1 className="text-2xl font-bold">{restaurant.name}</h1>
        <span className={`mt-3 inline-block rounded-full border px-3 py-1 text-sm font-semibold ${TONE[status]}`}>
          {STATUS_LABELS[status] || status}
        </span>

        {status === 'pending' && (
          <p className="mt-4 text-gray-600">
            Your restaurant is waiting for admin review. You can add documents, but orders and the menu stay locked
            until you are approved.
          </p>
        )}

        {status === 'rejected' && (
          <div className="mt-4 rounded-lg bg-red-50 p-4 text-red-700">
            <p className="font-semibold">Your registration was rejected.</p>
            {restaurant.rejectReason && <p className="mt-1 text-sm">{restaurant.rejectReason}</p>}
            <p className="mt-2 text-sm">
              Fix the details or documents below, then save to resubmit for review.
            </p>
          </div>
        )}

        {status === 'suspended' && (
          <p className="mt-4 text-gray-600">
            Your restaurant is suspended and hidden from customers. Please contact Eatly support.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2">
          {(status === 'rejected' || status === 'pending' || status === 'suspended') && (
            <button
              onClick={onEdit}
              className="rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white hover:bg-eatly-dark"
            >
              {status === 'rejected' ? 'Edit and resubmit' : 'Edit details'}
            </button>
          )}
          <button
            onClick={onRefresh}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:border-eatly"
          >
            Refresh status
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-gray-600 shadow-sm">
        <h2 className="font-semibold text-gray-800">Submitted details</h2>
        <p className="mt-2">{restaurant.address?.line1}, {restaurant.address?.city} {restaurant.address?.pincode}</p>
        <p>Cuisines: {(restaurant.cuisines || []).join(', ') || '—'}</p>
        <p>Documents attached: {(restaurant.documents || []).filter((d) => d.hasFile || d.number).length}</p>
        <p>Bank account added: {restaurant.bank?.hasAccount ? 'Yes' : 'No'}</p>
      </div>
    </div>
  );
}
