import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listAddresses } from '../../api/users.js';
import {
  fetchQuote,
  placeOrderApi,
  validateCouponApi,
  verifyPaymentApi,
} from '../../api/cart.js';
import { useCart } from '../../lib/cartHooks.js';
import { useAuthStore } from '../../store/authStore.js';
import { openRazorpayCheckout } from '../../lib/razorpay.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise } from '../../lib/format.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { ErrorState } from '../../components/States.jsx';

function BillRow({ label, value, highlight }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className={highlight ? 'font-semibold text-green-700' : 'text-gray-600'}>{label}</span>
      <span className={highlight ? 'font-bold text-green-700' : 'font-medium'}>
        {value === 0 ? 'Free' : formatPaise(value)}
      </span>
    </div>
  );
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const cartQuery = useCart();

  const [addressId, setAddressId] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [instructions, setInstructions] = useState('');
  const [error, setError] = useState('');
  const [paymentError, setPaymentError] = useState('');

  const addressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: listAddresses,
    retry: false,
  });

  const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data]);

  useEffect(() => {
    if (!addressId && addresses.length) {
      const preferred = addresses.find((address) => address.isDefault) || addresses[0];
      setAddressId(String(preferred._id));
    }
  }, [addresses, addressId]);

  const quoteQuery = useQuery({
    queryKey: ['quote', addressId, appliedCoupon],
    queryFn: () =>
      fetchQuote({
        addressId,
        couponCode: appliedCoupon || undefined,
      }),
    enabled: Boolean(addressId) && Boolean(cartQuery.data),
    retry: false,
    staleTime: 0,
  });

  const couponMutation = useMutation({
    mutationFn: (code) => validateCouponApi(code),
    onSuccess: (coupon) => {
      setAppliedCoupon(coupon.code);
      setError('');
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const placeMutation = useMutation({
    mutationFn: (payload) => placeOrderApi(payload),
    onSuccess: async (result) => {
      setError('');
      setPaymentError('');
      queryClient.invalidateQueries({ queryKey: ['cart'] });

      if (result.order.status !== 'PAYMENT_PENDING') {
        queryClient.setQueryData(['cart'], null);
        navigate(`/orders/placed/${result.order.id}`, { replace: true });
        return;
      }

      try {
        const checkoutResponse = await openRazorpayCheckout({
          keyId: result.payment.keyId,
          orderId: result.payment.orderId,
          amount: result.payment.amount,
          name: result.order.restaurant?.name,
          email: user?.email || '',
          phone: user?.phone || '',
        });
        await verifyPaymentApi(result.order.id, checkoutResponse);
        queryClient.setQueryData(['cart'], null);
        navigate(`/orders/placed/${result.order.id}`, { replace: true });
      } catch (paymentErr) {
        if (paymentErr?.message === 'PAYMENT_DISMISSED') {
          setPaymentError(
            'You closed the payment window, so the order was not placed. You can try again below - your cart is safe.'
          );
        } else {
          setPaymentError(
            apiErrorMessage(paymentErr) + ' Your cart is safe, you can try again below.'
          );
        }
        queryClient.invalidateQueries({ queryKey: ['cart'] });
      }
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const cart = cartQuery.data;
  const quote = quoteQuery.data;

  useEffect(() => {
    if (!cartQuery.isLoading && !cart) {
      navigate('/cart', { replace: true });
    }
  }, [cart, cartQuery.isLoading, navigate]);

  useEffect(() => {
    const code = quoteQuery.error?.response?.data?.error?.code;
    if (code && code.startsWith('COUPON_') && appliedCoupon) {
      setError(apiErrorMessage(quoteQuery.error));
      setAppliedCoupon('');
      setCouponInput('');
    }
  }, [quoteQuery.error, appliedCoupon]);

  if (cartQuery.isLoading || !cart) {
    return (
      <div className="space-y-3 px-4 py-4">
        <LineSkeleton className="h-5 w-32" />
        <LineSkeleton className="h-24 w-full rounded-xl" />
        <LineSkeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  function handlePlaceOrder() {
    if (!addressId) {
      setError('Choose a delivery address first.');
      return;
    }
    placeMutation.mutate({
      addressId,
      paymentMethod: quote && !quote.codEnabled ? 'online' : paymentMethod,
      couponCode: appliedCoupon || undefined,
      instructions: instructions.trim() || undefined,
    });
  }

  return (
    <div className="px-4 py-4 pb-32">
      <h1 className="text-lg font-bold">Checkout</h1>

      {error ? (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}
      {paymentError ? (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {paymentError}
        </div>
      ) : null}

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Deliver to</h2>
          <Link to="/addresses" className="text-xs font-bold text-eatly">
            Manage addresses
          </Link>
        </div>
        {addressesQuery.isLoading ? (
          <p className="mt-2 text-sm text-gray-400">Loading addresses...</p>
        ) : addresses.length === 0 ? (
          <div className="mt-2">
            <p className="text-sm text-gray-600">No delivery address yet.</p>
            <Link
              to="/addresses"
              className="mt-2 inline-block rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white"
            >
              Add an address
            </Link>
          </div>
        ) : (
          <ul className="mt-2 space-y-2">
            {addresses.map((address) => (
              <li key={String(address._id)}>
                <label
                  className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm ${
                    addressId === String(address._id)
                      ? 'border-eatly bg-eatly/5'
                      : 'border-gray-200'
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    checked={addressId === String(address._id)}
                    onChange={() => setAddressId(String(address._id))}
                    className="mt-0.5 accent-eatly"
                  />
                  <span>
                    <span className="font-semibold">{address.label}</span>
                    <span className="block text-xs text-gray-500">
                      {[address.line1, address.line2, address.city, address.pincode]
                        .filter(Boolean)
                        .join(', ')}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Coupon</h2>
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={couponInput}
            onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
            placeholder="e.g. WELCOME10"
            disabled={Boolean(appliedCoupon)}
            className="flex-1 rounded-lg border border-gray-200 px-3 py-2 text-sm uppercase outline-none focus:border-eatly disabled:bg-gray-50"
          />
          {appliedCoupon ? (
            <button
              onClick={() => {
                setAppliedCoupon('');
                setCouponInput('');
              }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-bold text-gray-600"
            >
              Remove
            </button>
          ) : (
            <button
              onClick={() => {
                const code = couponInput.trim();
                if (code) couponMutation.mutate(code);
              }}
              disabled={couponMutation.isPending || !couponInput.trim()}
              className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
            >
              {couponMutation.isPending ? 'Checking…' : 'Apply'}
            </button>
          )}
        </div>
        {appliedCoupon ? (
          <p className="mt-2 text-xs font-semibold text-green-700">
            {appliedCoupon} applied
            {quote?.pricing?.discount ? ` - you saved ${formatPaise(quote.pricing.discount)}` : ''}
          </p>
        ) : null}
      </section>

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Payment method</h2>
        <div className="mt-2 space-y-2">
          <label
            className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${
              paymentMethod === 'cod' ? 'border-eatly bg-eatly/5' : 'border-gray-200'
            } ${quote && !quote.codEnabled ? 'opacity-50' : ''}`}
          >
            <input
              type="radio"
              name="payment"
              checked={paymentMethod === 'cod'}
              onChange={() => setPaymentMethod('cod')}
              disabled={Boolean(quote && !quote.codEnabled)}
              className="accent-eatly"
            />
            <span>
              <span className="font-semibold">Cash on Delivery</span>
              {quote && !quote.codEnabled ? (
                <span className="block text-xs text-gray-400">Currently unavailable</span>
              ) : null}
            </span>
          </label>
          <label
            className={`flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm ${
              paymentMethod === 'online' ? 'border-eatly bg-eatly/5' : 'border-gray-200'
            }`}
          >
            <input
              type="radio"
              name="payment"
              checked={paymentMethod === 'online'}
              onChange={() => setPaymentMethod('online')}
              className="accent-eatly"
            />
            <span>
              <span className="font-semibold">Pay online (Razorpay)</span>
              <span className="block text-xs text-gray-400">UPI, card, netbanking</span>
            </span>
          </label>
        </div>
        <input
          type="text"
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          maxLength={200}
          placeholder="Instructions for the restaurant (optional)"
          className="mt-3 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-eatly"
        />
      </section>

      <section className="mt-3 rounded-xl border border-gray-200 bg-white p-4">
        <h2 className="text-sm font-bold">Bill details</h2>
        {quoteQuery.isLoading ? (
          <p className="mt-2 text-sm text-gray-400">Calculating...</p>
        ) : quoteQuery.isError ? (
          <div className="mt-2">
            <p className="text-sm font-semibold text-red-700">{apiErrorMessage(quoteQuery.error)}</p>
            <button
              onClick={() => quoteQuery.refetch()}
              className="mt-2 text-xs font-bold text-eatly underline"
            >
              Retry
            </button>
          </div>
        ) : quote ? (
          <div className="mt-3 space-y-2">
            <BillRow label="Item total" value={quote.pricing.subtotal} />
            {quote.pricing.discount > 0 ? (
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-green-700">
                  Coupon discount ({quote.coupon?.code || ''})
                </span>
                <span className="font-bold text-green-700">
                  − {formatPaise(quote.pricing.discount)}
                </span>
              </div>
            ) : null}
            <BillRow label="Delivery fee" value={quote.pricing.deliveryFee} />
            {quote.pricing.packagingFee > 0 ? (
              <BillRow label="Packaging" value={quote.pricing.packagingFee} />
            ) : null}
            <BillRow label="Platform fee" value={quote.pricing.platformFee} />
            <BillRow label="Taxes (GST)" value={quote.pricing.taxes} />
            <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-sm font-bold">
              <span>To pay</span>
              <span>{formatPaise(quote.pricing.total)}</span>
            </div>
            <p className="text-xs text-gray-400">
              {quote.distanceKm} km away · estimated {quote.etaMinutes} min
            </p>
          </div>
        ) : null}
      </section>

      <div className="fixed inset-x-0 bottom-14 z-40 px-4">
        <button
          onClick={handlePlaceOrder}
          disabled={
            placeMutation.isPending ||
            !addressId ||
            quoteQuery.isLoading ||
            Boolean(quoteQuery.error) ||
            Boolean(quote && !quote.isMinOrderMet) ||
            Boolean(quote && !quote.restaurant?.isOpen)
          }
          className="mx-auto flex w-full max-w-lg items-center justify-between rounded-xl bg-eatly px-4 py-3 text-sm font-bold text-white shadow-lg disabled:opacity-60"
        >
          <span>
            {placeMutation.isPending
              ? 'Placing order…'
              : quote && !quote.isMinOrderMet
                ? 'Minimum order not met'
                : quote && !quote.restaurant?.isOpen
                  ? 'Restaurant is closed'
                  : 'Place order'}
          </span>
          <span>{quote ? formatPaise(quote.pricing.total) : ''}</span>
        </button>
      </div>
    </div>
  );
}
