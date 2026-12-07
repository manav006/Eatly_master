import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { reorderOrder } from '../api/engagement.js';
import { formatPaise } from '../lib/format.js';
import { apiErrorMessage } from '../lib/apiError.js';

// Reorder button + warning / cart-replacement dialogs, shared by the orders
// list and the order detail page.
export default function ReorderButton({ orderId, className = '' }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [warnings, setWarnings] = useState(null);
  const [mismatch, setMismatch] = useState(false);
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: ({ replace }) => reorderOrder(orderId, replace),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      setMismatch(false);
      const next = data.warnings;
      if (next?.skippedItems?.length || next?.changedPrices?.length || next?.restaurantClosed) {
        setWarnings(next);
      } else {
        navigate('/cart');
      }
    },
    onError: (err) => {
      if (err?.response?.data?.error?.code === 'CART_RESTAURANT_MISMATCH') {
        setMismatch(true);
      } else {
        setError(apiErrorMessage(err));
      }
    },
  });

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError('');
          mutation.mutate({ replace: false });
        }}
        disabled={mutation.isPending}
        className={
          className ||
          'rounded-lg border border-eatly px-3 py-1.5 text-xs font-bold text-eatly disabled:opacity-50'
        }
      >
        {mutation.isPending ? 'Reordering…' : 'Reorder'}
      </button>

      {error ? (
        <span className="ml-2 text-[11px] font-medium text-red-600">{error}</span>
      ) : null}

      {mismatch ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5">
            <h3 className="text-base font-bold">Replace your cart?</h3>
            <p className="mt-1 text-sm text-gray-600">
              Your cart has items from another restaurant. Replacing it will remove them.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setMismatch(false)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => mutation.mutate({ replace: true })}
                disabled={mutation.isPending}
                className="rounded-lg bg-eatly px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Replace
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {warnings ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5">
            <h3 className="text-base font-bold">Check before continuing</h3>

            {warnings.restaurantClosed ? (
              <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
                This restaurant is closed right now. You can still fill your cart and order when it
                opens.
              </p>
            ) : null}

            {warnings.skippedItems?.length ? (
              <div className="mt-2">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  No longer available
                </p>
                <ul className="mt-1 list-inside list-disc text-sm text-gray-700">
                  {warnings.skippedItems.map((name, index) => (
                    <li key={`${name}-${index}`}>{name}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {warnings.changedPrices?.length ? (
              <div className="mt-2">
                <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
                  Prices changed
                </p>
                <ul className="mt-1 space-y-0.5 text-sm text-gray-700">
                  {warnings.changedPrices.map((change, index) => (
                    <li key={`${change.name}-${index}`} className="flex justify-between gap-2">
                      <span className="truncate">{change.name}</span>
                      <span className="shrink-0 text-xs">
                        <s className="text-gray-400">{formatPaise(change.oldPrice)}</s>{' '}
                        <b>{formatPaise(change.newPrice)}</b>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setWarnings(null)}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => navigate('/cart')}
                className="rounded-lg bg-eatly px-3 py-2 text-sm font-bold text-white"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
