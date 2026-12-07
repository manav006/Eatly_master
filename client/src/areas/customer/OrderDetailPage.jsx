import { lazy, Suspense, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { cancelOrderApi, devAdvanceOrder, fetchOrder } from '../../api/cart.js';
import {
  formatDateTime,
  formatPaise,
  statusChipClass,
  statusLabel,
} from '../../lib/format.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { useOrderRoom, useSocketEvent, useSocketStatus } from '../../lib/socket.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { ErrorState } from '../../components/States.jsx';
import { Stars } from '../../components/Stars.jsx';
import ReviewSheet from '../../components/ReviewSheet.jsx';
import ReorderButton from '../../components/ReorderButton.jsx';

const TrackingMap = lazy(() => import('../../components/TrackingMap.jsx'));

const CANCELLABLE_STATUSES = ['PLACED'];
const TERMINAL_STATUSES = ['DELIVERED', 'REJECTED', 'CANCELLED'];

const TRACK_STEPS = [
  { status: 'PLACED', label: 'Order placed' },
  { status: 'ACCEPTED', label: 'Accepted by restaurant' },
  { status: 'PREPARING', label: 'Preparing your food' },
  { status: 'READY', label: 'Ready for pickup' },
  { status: 'PICKED_UP', label: 'Picked up' },
  { status: 'DELIVERED', label: 'Delivered' },
];

function StepTracker({ order }) {
  if (TERMINAL_STATUSES.includes(order.status)) {
    const rejected = order.status === 'REJECTED';
    return (
      <div
        className={`rounded-xl px-4 py-3 text-sm ${
          rejected ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'
        }`}
      >
        <p className="font-bold">{rejected ? 'Order rejected' : 'Order cancelled'}</p>
        <p className="mt-0.5">
          {order.rejectReason || order.cancelReason || 'No reason was given.'}
        </p>
      </div>
    );
  }

  const currentIndex = TRACK_STEPS.findIndex((step) => step.status === order.status);

  return (
    <ol>
      {TRACK_STEPS.map((step, index) => {
        const done = index < currentIndex;
        const current = index === currentIndex;
        return (
          <li key={step.status} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  done
                    ? 'bg-green-600 text-white'
                    : current
                      ? 'bg-eatly text-white'
                      : 'bg-gray-200 text-gray-500'
                }`}
              >
                {done ? '✓' : index + 1}
              </span>
              {index < TRACK_STEPS.length - 1 ? (
                <span className={`w-0.5 flex-1 ${done ? 'bg-green-500' : 'bg-gray-200'}`} />
              ) : null}
            </div>
            <p
              className={`pb-4 text-sm ${
                current ? 'font-bold text-gray-900' : done ? 'text-gray-700' : 'text-gray-400'
              }`}
            >
              {step.label}
              {current ? <span className="ml-2 text-xs font-normal text-eatly">now</span> : null}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [riderPosition, setRiderPosition] = useState(null);
  const [reviewOpen, setReviewOpen] = useState(false);

  const orderQuery = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => fetchOrder(orderId),
    retry: false,
  });

  const socketStatus = useSocketStatus(true);
  useOrderRoom(orderId, true);

  function refreshOrder() {
    queryClient.invalidateQueries({ queryKey: ['order', orderId] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  }

  useSocketEvent('order:status', (payload) => {
    if (payload?.orderId === orderId) refreshOrder();
  });
  useSocketEvent('order:cancelled', (payload) => {
    if (payload?.orderId === orderId) refreshOrder();
  });
  useSocketEvent('order:rider-location', (payload) => {
    if (payload?.orderId === orderId) {
      setRiderPosition({ lat: payload.lat, lng: payload.lng });
    }
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrderApi(orderId, 'Cancelled by customer'),
    onSuccess: (order) => {
      queryClient.setQueryData(['order', orderId], order);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setError('');
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const devMutation = useMutation({
    mutationFn: () => devAdvanceOrder(orderId),
    onSuccess: (order) => {
      queryClient.setQueryData(['order', orderId], order);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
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
  const hasRider = Boolean(order.rider);
  const canSimulate = import.meta.env.DEV && !hasRider && ['READY', 'PICKED_UP'].includes(order.status);
  const isActive = !TERMINAL_STATUSES.includes(order.status);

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
        <div className="flex items-center gap-2">
          <span
            className={`flex items-center gap-1 text-[11px] font-medium ${
              socketStatus === 'connected' ? 'text-green-600' : 'text-gray-400'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                socketStatus === 'connected' ? 'bg-green-500' : 'bg-gray-300'
              }`}
            />
            {socketStatus === 'connected' ? 'Live' : 'Offline'}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusChipClass(order.status)}`}>
            {statusLabel(order.status)}
          </span>
        </div>
      </div>

      <h1 className="mt-3 text-lg font-extrabold">{order.orderNo}</h1>
      <p className="text-sm text-gray-500">
        {order.restaurant?.name} · placed {formatDateTime(order.placedAt)}
      </p>

      {error ? (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      <section className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Order tracking</h2>
        <div className="mt-3">
          <StepTracker order={order} />
        </div>
        {order.prepTimeMin && ['ACCEPTED', 'PREPARING'].includes(order.status) ? (
          <p className="rounded-lg bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-800">
            The restaurant is preparing your food. Estimated prep time: {order.prepTimeMin} min.
          </p>
        ) : null}
      </section>

      {hasRider ? (
        <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                Your delivery partner
              </p>
              <p className="text-sm font-bold">{order.rider.name || 'Rider'}</p>
              <p className="text-xs text-gray-500">
                {[order.rider.vehicleType, order.rider.vehicleNo].filter(Boolean).join(' · ')}
              </p>
            </div>
            {order.rider.phone ? (
              <a
                href={`tel:${order.rider.phone}`}
                className="rounded-full border border-eatly px-3 py-1.5 text-xs font-bold text-eatly"
              >
                📞 Call
              </a>
            ) : null}
          </div>
          <div className="mt-3">
            <Suspense fallback={<div className="h-56 w-full rounded-xl bg-gray-100" />}>
              <TrackingMap
                restaurantLocation={order.restaurant?.location}
                customerLocation={order.address?.location}
                riderPosition={riderPosition}
              />
            </Suspense>
            <p className="mt-1 text-[11px] text-gray-400">
              {riderPosition
                ? 'Your rider moves on the map as they travel.'
                : 'The rider’s position appears here once they start moving.'}
            </p>
          </div>
        </section>
      ) : null}

      {isActive ? (
        <section className="mt-3 rounded-xl border border-green-200 bg-green-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-green-700">
                Cash to pay on delivery
              </p>
              <p className="text-xl font-extrabold text-green-900">
                {formatPaise(order.cashToCollect)}
              </p>
            </div>
            {order.deliveryOtp ? (
              <div className="rounded-lg bg-white px-3 py-2 text-center ring-1 ring-green-200">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-green-700">
                  Delivery OTP
                </p>
                <p className="text-lg font-extrabold tracking-[0.3em] text-green-900">
                  {order.deliveryOtp}
                </p>
              </div>
            ) : null}
          </div>
          {order.deliveryOtp ? (
            <p className="mt-2 text-xs text-green-800">
              Share this OTP with the delivery partner when your food arrives.
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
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

      {canSimulate ? (
        <button
          onClick={() => devMutation.mutate()}
          disabled={devMutation.isPending}
          className="mt-4 w-full rounded-xl border border-dashed border-purple-300 bg-purple-50 px-4 py-3 text-sm font-bold text-purple-700 disabled:opacity-60"
        >
          {devMutation.isPending
            ? 'Simulating…'
            : order.status === 'READY'
              ? 'Dev: simulate pickup'
              : 'Dev: simulate delivery'}
        </button>
      ) : null}

      {order.status === 'DELIVERED' ? (
        <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Your rating</h2>
            <Link
              to={`/orders/${orderId}/invoice`}
              className="rounded-lg border border-eatly px-3 py-1.5 text-xs font-bold text-eatly"
            >
              View invoice
            </Link>
          </div>
          {order.review ? (
            <div className="mt-2">
              <p className="text-sm font-semibold text-green-700">Thanks for rating</p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className="text-xs text-gray-500">
                  Food <Stars value={order.review.restaurantRating} className="text-sm" />
                </span>
                {order.review.riderRating ? (
                  <span className="text-xs text-gray-500">
                    Delivery <Stars value={order.review.riderRating} className="text-sm" />
                  </span>
                ) : null}
              </div>
              {order.review.comment ? (
                <p className="mt-1 text-sm text-gray-600">{order.review.comment}</p>
              ) : null}
            </div>
          ) : order.reviewWindowOpen ? (
            <button
              onClick={() => setReviewOpen(true)}
              className="mt-2 w-full rounded-xl bg-eatly px-4 py-3 text-sm font-bold text-white"
            >
              Rate your order
            </button>
          ) : null}
        </section>
      ) : null}

      {['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status) ? (
        <div className="mt-4">
          <ReorderButton orderId={orderId} className="w-full rounded-xl border border-eatly px-4 py-3 text-sm font-bold text-eatly disabled:opacity-60" />
        </div>
      ) : null}

      {canCancel ? (
        <button
          onClick={handleCancel}
          disabled={cancelMutation.isPending}
          className="mt-4 w-full rounded-xl border border-red-300 px-4 py-3 text-sm font-bold text-red-600 disabled:opacity-60"
        >
          {cancelMutation.isPending ? 'Cancelling…' : 'Cancel order'}
        </button>
      ) : null}

      <ReviewSheet order={order} open={reviewOpen} onClose={() => setReviewOpen(false)} />
    </div>
  );
}
