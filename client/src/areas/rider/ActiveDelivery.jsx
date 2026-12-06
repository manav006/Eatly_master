import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markDelivered, markPickedUp, markReachedRestaurant } from '../../api/rider.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise, statusLabel } from '../../lib/format.js';

function mapsLink(coordinates) {
  if (!coordinates) return null;
  const [lng, lat] = coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

export default function ActiveDelivery({ delivery, onRefresh }) {
  const queryClient = useQueryClient();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const order = delivery.order || {};
  const restaurant = order.restaurant || {};
  const customer = order.customer || {};
  const drop = order.address || {};

  function mutationOptions() {
    return {
      onSuccess: () => {
        setError('');
        onRefresh();
      },
      onError: (err) => setError(apiErrorMessage(err)),
    };
  }

  const reachedMutation = useMutation({
    mutationFn: () => markReachedRestaurant(delivery.id),
    ...mutationOptions(),
  });
  const pickedMutation = useMutation({
    mutationFn: () => markPickedUp(delivery.id),
    ...mutationOptions(),
  });
  const deliveredMutation = useMutation({
    mutationFn: () => markDelivered(delivery.id, otp),
    onSuccess: () => {
      setError('');
      setDone(true);
      queryClient.invalidateQueries({ queryKey: ['rider-active'] });
      queryClient.invalidateQueries({ queryKey: ['rider-earnings'] });
      queryClient.invalidateQueries({ queryKey: ['rider-history'] });
      onRefresh();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (done) {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center">
        <div className="text-4xl">✓</div>
        <h2 className="mt-2 text-lg font-bold text-green-800">Delivery completed</h2>
        <p className="mt-1 text-sm text-green-700">
          {formatPaise(delivery.earning || 0)} added to your earnings.
        </p>
      </div>
    );
  }

  const reached =
    delivery.status === 'reached_restaurant' || delivery.status === 'picked_up' || Boolean(delivery.reachedRestaurantAt);
  const picked = delivery.status === 'picked_up' || Boolean(delivery.pickedUpAt);
  const orderReady = ['READY', 'PICKED_UP'].includes(order.status);

  const steps = [
    {
      label: 'Go to restaurant',
      done: reached,
      action: mapsLink(restaurant.location?.coordinates) ? (
        <a
          href={mapsLink(restaurant.location?.coordinates)}
          target="_blank"
          rel="noreferrer"
          className="block rounded-lg border border-gray-300 py-2 text-center text-xs font-bold text-gray-700"
        >
          Open directions ↗
        </a>
      ) : null,
    },
    {
      label: 'Reached restaurant',
      done: reached,
      action: !reached ? (
        <button
          onClick={() => reachedMutation.mutate()}
          disabled={reachedMutation.isPending}
          className="w-full rounded-lg bg-gray-800 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {reachedMutation.isPending ? 'Saving...' : 'I reached the restaurant'}
        </button>
      ) : null,
    },
    {
      label: 'Picked up the food',
      done: picked,
      action: reached && !picked ? (
        <div>
          <button
            onClick={() => pickedMutation.mutate()}
            disabled={pickedMutation.isPending || !orderReady}
            className="w-full rounded-lg bg-purple-600 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            {pickedMutation.isPending ? 'Saving...' : 'I picked up the food'}
          </button>
          {!orderReady ? (
            <p className="mt-1 text-center text-[11px] text-gray-500">
              Waiting for the restaurant to mark it ready ({statusLabel(order.status)}).
            </p>
          ) : null}
        </div>
      ) : null,
    },
    {
      label: 'Go to customer',
      done: picked,
      action: picked && mapsLink(drop.location?.coordinates) ? (
        <a
          href={mapsLink(drop.location?.coordinates)}
          target="_blank"
          rel="noreferrer"
          className="block rounded-lg border border-gray-300 py-2 text-center text-xs font-bold text-gray-700"
        >
          Open directions ↗
        </a>
      ) : null,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Delivery in progress</h2>
          <span className="rounded-full bg-purple-100 px-2 py-1 text-[11px] font-bold text-purple-700">
            {statusLabel(delivery.status)}
          </span>
        </div>
        <p className="mt-1 text-xs text-gray-400">{order.orderNo}</p>

        <div className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-center">
          <p className="text-[11px] font-bold uppercase tracking-wide text-green-700">
            Collect cash from customer
          </p>
          <p className="text-xl font-extrabold text-green-900">{formatPaise(order.cashToCollect || 0)}</p>
        </div>

        <div className="mt-3 space-y-2">
          {steps.map((step, index) => (
            <div
              key={step.label}
              className={`rounded-xl border p-3 ${
                step.done ? 'border-green-200 bg-green-50/50' : 'border-gray-200'
              }`}
            >
              <p className="flex items-center gap-2 text-sm font-semibold">
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                    step.done ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {step.done ? '✓' : index + 1}
                </span>
                {step.label}
              </p>
              {step.action ? <div className="mt-2">{step.action}</div> : null}
            </div>
          ))}
        </div>

        {picked ? (
          <div className="mt-3 rounded-xl border border-gray-200 p-3">
            <h3 className="text-sm font-bold">Deliver to customer</h3>
            <p className="mt-1 text-sm">{customer.name || 'Customer'}</p>
            {customer.phone ? (
              <a href={`tel:${customer.phone}`} className="text-sm font-semibold text-eatly underline">
                📞 {customer.phone}
              </a>
            ) : null}
            <p className="mt-1 text-xs text-gray-500">
              {[drop.line1, drop.line2, drop.city, drop.pincode].filter(Boolean).join(', ')}
            </p>

            <label className="mt-3 block">
              <span className="text-xs font-semibold text-gray-600">
                Enter the 4-digit OTP from the customer
              </span>
              <input
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric"
                placeholder="1234"
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 text-center text-xl font-bold tracking-[0.5em]"
              />
            </label>
            <button
              onClick={() => deliveredMutation.mutate()}
              disabled={deliveredMutation.isPending || otp.length !== 4}
              className="mt-2 w-full rounded-lg bg-green-600 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {deliveredMutation.isPending ? 'Completing...' : 'Delivered & cash collected'}
            </button>
          </div>
        ) : null}

        <div className="mt-3">
          <h3 className="text-sm font-bold">Order items</h3>
          <ul className="mt-1 divide-y divide-gray-100">
            {(order.items || []).map((item, index) => (
              <li key={`${item.name}-${index}`} className="flex justify-between gap-2 py-1.5 text-sm">
                <span>
                  {item.quantity} × {item.name}
                  {item.variantName ? ` (${item.variantName})` : ''}
                  {item.addons?.length ? (
                    <span className="block text-xs text-gray-500">
                      + {item.addons.map((addon) => addon.name).join(', ')}
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
          {order.instructions ? (
            <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
              Note: “{order.instructions}”
            </p>
          ) : null}
        </div>
      </div>

      {error ? (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}
    </div>
  );
}
