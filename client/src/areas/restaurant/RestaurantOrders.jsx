import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  listRestaurantOrders,
  acceptRestaurantOrder,
  rejectRestaurantOrder,
  markRestaurantOrderPreparing,
  markRestaurantOrderReady,
} from '../../api/restaurant.js';
import { useSocketEvent, useSocketStatus } from '../../lib/socket.js';
import { useAlarm } from '../../lib/useAlarm.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatDateTime, formatPaise, statusChipClass, statusLabel } from '../../lib/format.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

const ACCEPT_TIMES = [10, 15, 20, 30, 45];
const REJECT_REASONS = [
  'Items out of stock',
  'Too busy right now',
  'Restaurant closed',
  'Cannot deliver to this address',
];
const TERMINAL_STATUSES = ['DELIVERED', 'REJECTED', 'CANCELLED'];

const TABS = [
  { id: 'new', label: 'New' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'ready', label: 'Ready' },
  { id: 'history', label: 'History' },
];

function Countdown({ placedAt, minutes }) {
  const deadline = new Date(placedAt).getTime() + minutes * 60 * 1000;
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = Math.max(0, deadline - now);
  const mm = Math.floor(left / 60000);
  const ss = Math.floor((left % 60000) / 1000);
  const urgent = left <= 60000;

  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
        urgent ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
      }`}
    >
      {left === 0 ? 'Accept time over' : `${mm}:${String(ss).padStart(2, '0')} to accept`}
    </span>
  );
}

function OrderCard({ order, tab, acceptTimeoutMin, onAccept, onReject, onPreparing, onReady, busy }) {
  const [showReject, setShowReject] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECT_REASONS[0]);
  const [customReason, setCustomReason] = useState('');

  const isNew = order.status === 'PLACED';
  const isAccepted = order.status === 'ACCEPTED';
  const isPreparing = order.status === 'PREPARING';

  return (
    <article className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold">{order.orderNo}</p>
          <p className="text-xs text-gray-400">{formatDateTime(order.placedAt)}</p>
        </div>
        <div className="flex items-center gap-2">
          {isNew ? <Countdown placedAt={order.placedAt} minutes={acceptTimeoutMin} /> : null}
          <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${statusChipClass(order.status)}`}>
            {statusLabel(order.status)}
          </span>
        </div>
      </div>

      <ul className="mt-3 divide-y divide-gray-100 border-y border-gray-100">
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
            <span className="shrink-0 text-gray-700">{formatPaise(item.lineTotal)}</span>
          </li>
        ))}
      </ul>

      {order.instructions ? (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Note: “{order.instructions}”
        </p>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="rounded-lg bg-green-50 px-2 py-1 font-bold text-green-800">
          Collect cash {formatPaise(order.cashToCollect)} on delivery
        </span>
        <span className="text-gray-500">
          {[order.address?.line1, order.address?.city].filter(Boolean).join(', ')}
        </span>
      </div>

      {order.rejectReason ? (
        <p className="mt-2 text-xs text-red-600">Rejected: {order.rejectReason}</p>
      ) : null}
      {order.cancelReason ? (
        <p className="mt-2 text-xs text-gray-500">Cancelled: {order.cancelReason}</p>
      ) : null}
      {order.prepTimeMin && !TERMINAL_STATUSES.includes(order.status) ? (
        <p className="mt-2 text-xs font-semibold text-purple-700">
          Prep time: {order.prepTimeMin} min
        </p>
      ) : null}

      {order.rider ? (
        <div className="mt-2 rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-800">
          <p className="font-semibold">
            Rider: {order.rider.name}{' '}
            {order.rider.phone ? (
              <a href={`tel:${order.rider.phone}`} className="underline">
                {order.rider.phone}
              </a>
            ) : null}
          </p>
          <p>
            {order.delivery?.status === 'picked_up'
              ? 'Picked up - on the way to the customer'
              : order.delivery?.reachedRestaurantAt || order.delivery?.status === 'reached_restaurant'
                ? 'Reached the restaurant'
                : 'On the way to the restaurant'}
          </p>
        </div>
      ) : null}

      {tab !== 'history' ? (
        <div className="mt-3 space-y-2">
          {isNew ? (
            <div className="flex flex-wrap gap-2">
              {ACCEPT_TIMES.map((minutes) => (
                <button
                  key={minutes}
                  onClick={() => onAccept(order.id, minutes)}
                  disabled={busy}
                  className="rounded-lg bg-eatly px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  Accept · {minutes} min
                </button>
              ))}
            </div>
          ) : null}

          {isAccepted ? (
            <button
              onClick={() => onPreparing(order.id)}
              disabled={busy}
              className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Start preparing
            </button>
          ) : null}

          {isPreparing ? (
            <button
              onClick={() => onReady(order.id)}
              disabled={busy}
              className="w-full rounded-lg bg-cyan-600 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              Mark ready for pickup
            </button>
          ) : null}

          {order.status === 'READY' ? (
            <p className="rounded-lg bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-800">
              Food is ready. Waiting for pickup.
            </p>
          ) : null}

          {isNew ? (
            showReject ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                <p className="text-xs font-bold text-red-700">Why are you rejecting?</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {REJECT_REASONS.map((reason) => (
                    <button
                      key={reason}
                      onClick={() => setRejectReason(reason)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        rejectReason === reason
                          ? 'bg-red-600 text-white'
                          : 'bg-white text-red-700 ring-1 ring-red-200'
                      }`}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
                <input
                  value={customReason}
                  onChange={(event) => setCustomReason(event.target.value)}
                  placeholder="Or type your own reason"
                  maxLength={200}
                  className="mt-2 w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs outline-none focus:border-red-400"
                />
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => onReject(order.id, customReason.trim() || rejectReason)}
                    disabled={busy}
                    className="rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
                  >
                    Confirm reject
                  </button>
                  <button
                    onClick={() => setShowReject(false)}
                    className="rounded-lg border border-gray-300 px-3 py-2 text-xs font-semibold text-gray-600"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowReject(true)}
                disabled={busy}
                className="w-full rounded-lg border border-red-300 py-2 text-xs font-bold text-red-600 disabled:opacity-50"
              >
                Reject order
              </button>
            )
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export default function RestaurantOrders({ restaurant }) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('new');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [error, setError] = useState('');
  const [busyOrderId, setBusyOrderId] = useState('');

  const liveQuery = useQuery({
    queryKey: ['restaurant-orders', 'live'],
    queryFn: () => listRestaurantOrders({ limit: 50 }),
    refetchInterval: 30000,
    retry: false,
  });

  const historyQuery = useQuery({
    queryKey: ['restaurant-orders', 'history', fromDate, toDate],
    queryFn: () =>
      listRestaurantOrders({
        limit: 50,
        from: fromDate || undefined,
        to: toDate ? `${toDate}T23:59:59` : undefined,
      }),
    enabled: tab === 'history',
    retry: false,
  });

  const liveOrders = liveQuery.data?.items ?? [];
  const groups = {
    new: liveOrders.filter((order) => order.status === 'PLACED'),
    preparing: liveOrders.filter((order) => ['ACCEPTED', 'PREPARING'].includes(order.status)),
    ready: liveOrders.filter((order) => order.status === 'READY'),
  };
  const acceptTimeoutMin = liveQuery.data?.meta?.acceptTimeoutMin || 3;

  const alarm = useAlarm(groups.new.length > 0);
  const socketStatus = useSocketStatus(true);

  function refreshAll() {
    queryClient.invalidateQueries({ queryKey: ['restaurant-orders'] });
  }

  useSocketEvent('order:new', refreshAll);
  useSocketEvent('order:status', refreshAll);
  useSocketEvent('order:cancelled', refreshAll);
  useSocketEvent('connect', refreshAll);

  function mutationOptions() {
    return {
      onSuccess: () => {
        setError('');
        setBusyOrderId('');
        refreshAll();
      },
      onError: (err) => {
        setBusyOrderId('');
        setError(apiErrorMessage(err));
      },
    };
  }

  const acceptMutation = useMutation({
    mutationFn: ({ orderId, prepTimeMin }) => acceptRestaurantOrder(orderId, prepTimeMin),
    ...mutationOptions(),
  });
  const rejectMutation = useMutation({
    mutationFn: ({ orderId, reason }) => rejectRestaurantOrder(orderId, reason),
    ...mutationOptions(),
  });
  const preparingMutation = useMutation({
    mutationFn: (orderId) => markRestaurantOrderPreparing(orderId),
    ...mutationOptions(),
  });
  const readyMutation = useMutation({
    mutationFn: (orderId) => markRestaurantOrderReady(orderId),
    ...mutationOptions(),
  });

  const busy = acceptMutation.isPending || rejectMutation.isPending || preparingMutation.isPending || readyMutation.isPending;

  function handleAccept(orderId, prepTimeMin) {
    setBusyOrderId(orderId);
    acceptMutation.mutate({ orderId, prepTimeMin });
  }
  function handleReject(orderId, reason) {
    setBusyOrderId(orderId);
    rejectMutation.mutate({ orderId, reason });
  }
  function handlePreparing(orderId) {
    setBusyOrderId(orderId);
    preparingMutation.mutate(orderId);
  }
  function handleReady(orderId) {
    setBusyOrderId(orderId);
    readyMutation.mutate(orderId);
  }

  const historyOrders = (historyQuery.data?.items ?? []).filter((order) =>
    TERMINAL_STATUSES.includes(order.status)
  );

  const visibleOrders =
    tab === 'history'
      ? historyOrders
      : tab === 'new'
        ? groups.new
        : tab === 'preparing'
          ? groups.preparing
          : groups.ready;

  const activeQuery = tab === 'history' ? historyQuery : liveQuery;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to="/restaurant" className="text-xs font-semibold text-eatly">
            ← Back to dashboard
          </Link>
          <h1 className="text-2xl font-bold">Live orders</h1>
          <p className="text-sm text-gray-500">{restaurant.name}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                socketStatus === 'connected'
                  ? 'bg-green-500'
                  : socketStatus === 'error'
                    ? 'bg-red-500'
                    : 'bg-gray-400'
              }`}
            />
            {socketStatus === 'connected' ? 'Live' : socketStatus === 'error' ? 'Offline' : 'Connecting'}
          </span>
          {alarm.soundOn ? (
            <button
              onClick={alarm.disable}
              className="rounded-full border border-gray-300 px-3 py-1 text-xs font-semibold text-gray-600"
            >
              🔔 Sound on
            </button>
          ) : (
            <button
              onClick={alarm.enable}
              className="rounded-full bg-eatly px-3 py-1 text-xs font-semibold text-white"
            >
              Enable sound
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto rounded-xl bg-gray-100 p-1">
        {TABS.map((item) => {
          const count =
            item.id === 'new'
              ? groups.new.length
              : item.id === 'preparing'
                ? groups.preparing.length
                : item.id === 'ready'
                  ? groups.ready.length
                  : 0;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold ${
                tab === item.id ? 'bg-white text-eatly shadow-sm' : 'text-gray-500'
              }`}
            >
              {item.label}
              {count > 0 ? (
                <span className="ml-1 rounded-full bg-eatly px-1.5 py-0.5 text-[10px] text-white">{count}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      {tab === 'history' ? (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 bg-white p-3">
          <label className="text-xs font-medium text-gray-600">
            From
            <input
              type="date"
              value={fromDate}
              onChange={(event) => setFromDate(event.target.value)}
              className="mt-1 block rounded-lg border border-gray-200 px-2 py-1.5 text-sm"
            />
          </label>
          <label className="text-xs font-medium text-gray-600">
            To
            <input
              type="date"
              value={toDate}
              onChange={(event) => setToDate(event.target.value)}
              className="mt-1 block rounded-lg border border-gray-200 px-2 py-1.5 text-sm"
            />
          </label>
          <button
            onClick={() => {
              setFromDate('');
              setToDate('');
            }}
            className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-600"
          >
            Clear
          </button>
        </div>
      ) : null}

      {activeQuery.isLoading ? (
        <div className="space-y-3">
          <LineSkeleton className="h-24 w-full rounded-xl" />
          <LineSkeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : activeQuery.isError ? (
        <ErrorState message="Could not load orders." onRetry={() => activeQuery.refetch()} />
      ) : visibleOrders.length === 0 ? (
        <EmptyState
          title={tab === 'history' ? 'No past orders' : 'No orders here'}
          message={
            tab === 'history'
              ? 'Delivered, rejected and cancelled orders will appear here.'
              : 'New orders arrive here in real time.'
          }
        />
      ) : (
        <div className="space-y-3">
          {visibleOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              tab={tab}
              acceptTimeoutMin={acceptTimeoutMin}
              busy={busy && busyOrderId === order.id}
              onAccept={handleAccept}
              onReject={handleReject}
              onPreparing={handlePreparing}
              onReady={handleReady}
            />
          ))}
        </div>
      )}
    </div>
  );
}
