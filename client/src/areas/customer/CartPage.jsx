import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateCartItem, removeCartItem } from '../../api/cart.js';
import { useCart } from '../../lib/cartHooks.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise } from '../../lib/format.js';
import VegIcon from '../../components/ui/VegIcon.jsx';
import Card from '../../components/ui/Card.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import CheckoutStepper from '../../components/CheckoutStepper.jsx';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

function formatMinOrder(minOrder) {
  const fallback = 9900;
  const value = minOrder > 0 ? minOrder : fallback;
  return value;
}

export default function CartPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cartQuery = useCart();
  const [error, setError] = useState('');

  function applyCart(cart) {
    queryClient.setQueryData(['cart'], cart);
    setError('');
  }

  const updateMutation = useMutation({
    mutationFn: ({ cartItemId, quantity }) =>
      quantity > 0 ? updateCartItem(cartItemId, quantity) : removeCartItem(cartItemId),
    onSuccess: applyCart,
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const removeMutation = useMutation({
    mutationFn: (cartItemId) => removeCartItem(cartItemId),
    onSuccess: applyCart,
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (cartQuery.isLoading) {
    return (
      <div className="space-y-3 px-4 py-4">
        <LineSkeleton className="h-5 w-24" />
        <LineSkeleton className="h-20 w-full rounded-xl" />
        <LineSkeleton className="h-20 w-full rounded-xl" />
        <LineSkeleton className="h-10 w-full rounded-xl" />
      </div>
    );
  }

  if (cartQuery.isError) {
    return (
      <div className="px-4 py-8">
        <ErrorState message="Could not load your cart." onRetry={() => cartQuery.refetch()} />
      </div>
    );
  }

  const cart = cartQuery.data;

  if (!cart || cart.items.length === 0) {
    return (
      <div className="px-4 py-8">
        <h1 className="mb-4 text-lg font-bold">Your cart</h1>
        <EmptyState
          title="Your cart is empty"
          message="Browse restaurants and add something tasty."
          actionLabel="Browse restaurants"
          actionTo="/"
        />
      </div>
    );
  }

  const minOrder = formatMinOrder(cart.restaurant?.minOrder);
  const minGap = Math.max(0, minOrder - cart.subtotal);
  const hasUnavailable = cart.unavailable?.length > 0;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 pb-32 lg:pb-10">
      <PageHeader title="Your cart" />
      <div className="mt-4">
        <CheckoutStepper active={0} />
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
      <div className="flex items-center justify-between rounded-card border border-ink-100 bg-white px-4 py-3 shadow-card">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{cart.restaurant?.name}</p>
          {!cart.restaurant?.isOpen ? (
            <p className="text-xs font-semibold text-red-600">
              Restaurant is closed - you can review the cart but ordering resumes later.
            </p>
          ) : null}
        </div>
        <Link
          to={`/restaurants/${cart.restaurant?.id}`}
          className="shrink-0 text-xs font-bold text-eatly"
        >
          View menu
        </Link>
      </div>

      {error ? (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      {hasUnavailable ? (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-sm font-bold text-red-700">Some items are no longer available</p>
          <p className="mt-0.5 text-xs text-red-600">Remove them to continue to checkout.</p>
          <ul className="mt-2 space-y-2">
            {cart.unavailable.map((entry) => (
              <li key={entry.cartItemId} className="flex items-center justify-between gap-2">
                <span className="text-sm text-red-700">{entry.name}</span>
                <button
                  onClick={() => removeMutation.mutate(entry.cartItemId)}
                  disabled={removeMutation.isPending}
                  className="rounded-md border border-red-300 px-2 py-1 text-xs font-bold text-red-700 disabled:opacity-60"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ul className="mt-3 divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white">
        {cart.items.map((line) => {
          const busy =
            (updateMutation.isPending || removeMutation.isPending) &&
            (updateMutation.variables?.cartItemId === line.id ||
              removeMutation.variables === line.id);
          return (
            <li key={line.id} className="flex items-start gap-3 p-3">
              <VegIcon veg={line.menuItem.isVeg} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{line.menuItem.name}</p>
                {line.variant ? (
                  <p className="text-xs text-gray-500">{line.variant.name}</p>
                ) : null}
                {line.addons?.length ? (
                  <p className="text-xs text-gray-500">
                    + {line.addons.map((addon) => addon.name).join(', ')}
                  </p>
                ) : null}
                {line.note ? (
                  <p className="mt-0.5 text-xs italic text-gray-400">"{line.note}"</p>
                ) : null}
                <p className="mt-1 text-xs text-gray-500">
                  {formatPaise(line.unitPrice)} each
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <span className="text-sm font-bold">{formatPaise(line.lineTotal)}</span>
                <div className="flex items-center rounded-lg border border-eatly">
                  <button
                    onClick={() =>
                      updateMutation.mutate({
                        cartItemId: line.id,
                        quantity: line.quantity - 1,
                      })
                    }
                    disabled={busy}
                    className="px-2.5 py-1 text-sm font-bold text-eatly disabled:opacity-50"
                    aria-label="Decrease quantity"
                  >
                    {line.quantity === 1 ? '🗑' : '−'}
                  </button>
                  <span className="w-6 text-center text-sm font-bold">{line.quantity}</span>
                  <button
                    onClick={() =>
                      updateMutation.mutate({
                        cartItemId: line.id,
                        quantity: line.quantity + 1,
                      })
                    }
                    disabled={busy || line.quantity >= 20}
                    className="px-2.5 py-1 text-sm font-bold text-eatly disabled:opacity-50"
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

        </div>

        <aside className="space-y-3 lg:sticky lg:top-24">
          <Card className="p-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-600">Item total</span>
              <span className="font-bold">{formatPaise(cart.subtotal)}</span>
            </div>
            <p className="mt-2 text-xs text-ink-400">
              Taxes, delivery fee and other charges are calculated at checkout.
            </p>
            <Button
              size="lg"
              className="mt-4 hidden w-full lg:inline-flex"
              disabled={minGap > 0 || hasUnavailable || !cart.restaurant?.isOpen}
              onClick={() => navigate('/checkout')}
            >
              Proceed to checkout
            </Button>
          </Card>

          {minGap > 0 ? (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Add <span className="font-bold">{formatPaise(minGap)}</span> more to reach the minimum
              order of {formatPaise(minOrder)}.
            </div>
          ) : null}
        </aside>
      </div>

      <div className="above-tabbar fixed inset-x-0 z-40 px-4 lg:hidden">
        <div className="mx-auto flex w-full max-w-lg items-center justify-between gap-3 rounded-xl bg-eatly px-4 py-3 shadow-lg">
          <div className="text-white">
            <p className="text-xs opacity-80">
              {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
            </p>
            <p className="text-sm font-bold">{formatPaise(cart.subtotal)}</p>
          </div>
          <button
            onClick={() => navigate('/checkout')}
            disabled={minGap > 0 || hasUnavailable || !cart.restaurant?.isOpen}
            className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-eatly disabled:opacity-60"
          >
            Proceed to Checkout
          </button>
        </div>
      </div>
    </div>
  );
}
