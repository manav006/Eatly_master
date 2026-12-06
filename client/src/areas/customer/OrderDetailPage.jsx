import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cancelOrderApi, fetchOrder } from '../../api/cart.js';
import {
  formatDateTime,
  formatPaise,
  statusChipClass,
  statusLabel,
} from '../../lib/format.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { ErrorState } from '../../components/States.jsx';

const CANCELLABLE_STATUSES = ['PLACED'];

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');

  const orderQuery = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => fetchOrder(orderId),
    retry: false,
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrderApi(orderId, 'Cancelled by customer'),
    onSuccess: (order) => {
      queryClient.setQueryData(['order', orderId], order);
      setError('');
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-3 px-4 py-4">
        <LineSkeleton className="h-5 w-40" />
        <LineSkeleton className="h-28 w-full rounded-xl" />
        <LineSkeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (orderQuery.isError) {
    const status = orderQuery.error?.response?.status;
    return (
      <div className="px-4 py-8">
        <ErrorState
          message={status === 404 ? 'Order not found.' : 'Could not load this order.'}
          onRetry={() => orderQuery.refetch()}
        />
        <button onClick={() => navigate('/orders')} className="mt-4 w-full text-sm font-semibold text-eatly">
          Back to orders
        </button>
      </div>
    );
  }

  const order = orderQuery.data;
  const canCancel = CANCELLABLE_STATUSES.includes(order.status);

  function handleCancel() {
    const confirmed = window.confirm('Cancel this order? This cannot be undone.');
    if (confirmed) cancelMutation.mutate();
  }

  return (
    <div className="px-4 py-4 pb-8">
      <div className="flex items-center justify-between">
        <button onClick={() => navigate('/orders')} className="text-xl" aria-label="Back">
          ←
        </button>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${statusChipClass(order.status)}`}
        >
          {statusLabel(order.status)}
        </span>
      </div>

      <h1 className="mt-3 text-lg font-extrabold">{order.orderNo}</h1>
      <p className="text-sm text-gray-500">
        {order.restaurant?.name} · placed {formatDateTime(order.placedAt)}
      </p>

      {error ? (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}
      {order.cancelReason ? (
        <div className="mt-3 rounded-lg bg-gray-100 px-3 py-2 text-sm text-gray-600">
          Cancelled: {order.cancelReason}
        </div>
      ) : null}

      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Items</h2>
        <ul className="mt-2 divide-y divide-gray-100">
          {order.items.map((item, index) => (
            <li key={`${item.name}-${index}`} className="flex items-start justify-between gap-3 py-2 text-sm">
              <div className="min-w-0">
                <p className="font-medium">
                  {item.quantity} × {item.name}
                  {item.variantName ? ` (${item.variantName})` : ''}
                </p>
                {item.addons?.length ? (
                  <p className="text-xs text-gray-500">
                    + {item.addons.map((addon) => addon.name).join(', ')}
                  </p>
                ) : null}
              </div>
              <span className="shrink-0 font-medium">{formatPaise(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Bill details</h2>
        <div className="mt-2 space-y-1.5 text-sm">
          <div className="flex justify-between text-gray-600">
            <span>Item total</span>
            <span>{formatPaise(order.pricing.subtotal)}</span>
          </div>
          {order.pricing.discount > 0 ? (
            <div className="flex justify-between font-semibold text-green-700">
              <span>Coupon {order.couponCode ? `(${order.couponCode})` : 'discount'}</span>
              <span>− {formatPaise(order.pricing.discount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-gray-600">
            <span>Delivery fee</span>
            <span>{order.pricing.deliveryFee === 0 ? 'Free' : formatPaise(order.pricing.deliveryFee)}</span>
          </div>
          {order.pricing.packagingFee > 0 ? (
            <div className="flex justify-between text-gray-600">
              <span>Packaging</span>
              <span>{formatPaise(order.pricing.packagingFee)}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-gray-600">
            <span>Platform fee</span>
            <span>{order.pricing.platformFee === 0 ? 'Free' : formatPaise(order.pricing.platformFee)}</span>
          </div>
          <div className="flex justify-between text-gray-600">
            <span>Taxes (GST)</span>
            <span>{formatPaise(order.pricing.taxes)}</span>
          </div>
          <div className="flex justify-between border-t border-gray-100 pt-2 font-bold">
            <span>Total</span>
            <span>{formatPaise(order.pricing.total)}</span>
          </div>
          <p className="text-xs text-gray-400">
            Cash on Delivery ·{' '}
            {order.cashCollectedAt
              ? `cash collected on ${formatDateTime(order.cashCollectedAt)}`
              : `${formatPaise(order.cashToCollect)} to pay when it arrives`}
          </p>
        </div>
      </section>

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Delivery address</h2>
        <p className="mt-1 text-sm text-gray-600">
          {[order.address?.line1, order.address?.line2, order.address?.city, order.address?.pincode]
            .filter(Boolean)
            .join(', ')}
        </p>
        {order.instructions ? (
          <p className="mt-1 text-xs italic text-gray-400">"{order.instructions}"</p>
        ) : null}
      </section>

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Timeline</h2>
        <ol className="mt-3 space-y-3">
          {(order.timeline || []).map((event, index) => (
            <li key={`${event.status}-${index}`} className="flex gap-3">
              <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-eatly" />
              <div>
                <p className="text-sm font-semibold">{statusLabel(event.status)}</p>
                {event.note ? <p className="text-xs text-gray-500">{event.note}</p> : null}
                <p className="text-[11px] text-gray-400">{formatDateTime(event.at)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {canCancel ? (
        <button
          onClick={handleCancel}
          disabled={cancelMutation.isPending}
          className="mt-4 w-full rounded-xl border border-red-300 px-4 py-3 text-sm font-bold text-red-600 disabled:opacity-60"
        >
          {cancelMutation.isPending ? 'Cancelling…' : 'Cancel order'}
        </button>
      ) : null}
    </div>
  );
}
