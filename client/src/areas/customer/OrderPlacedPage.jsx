import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchOrder } from '../../api/cart.js';
import { formatPaise, formatDateTime, statusChipClass, statusLabel } from '../../lib/format.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { ErrorState } from '../../components/States.jsx';

export default function OrderPlacedPage() {
  const { orderId } = useParams();
  const orderQuery = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => fetchOrder(orderId),
    retry: false,
  });

  if (orderQuery.isLoading) {
    return (
      <div className="space-y-3 px-4 py-8">
        <LineSkeleton className="h-6 w-40" />
        <LineSkeleton className="h-24 w-full rounded-xl" />
      </div>
    );
  }

  if (orderQuery.isError) {
    return (
      <div className="px-4 py-8">
        <ErrorState message="Could not load this order." onRetry={() => orderQuery.refetch()} />
      </div>
    );
  }

  const order = orderQuery.data;
  const waitingForPayment = order.status === 'PAYMENT_PENDING';

  return (
    <div className="px-4 py-8 text-center">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl">
        ✓
      </div>
      <h1 className="mt-4 text-xl font-extrabold">
        {waitingForPayment ? 'Payment pending' : 'Order placed!'}
      </h1>
      <p className="mt-1 text-sm text-gray-500">
        {waitingForPayment
          ? 'Complete the payment to confirm your order.'
          : 'Your order has been sent to the restaurant.'}
      </p>

      <div className="mx-auto mt-5 max-w-md rounded-xl border border-gray-200 bg-white p-4 text-left">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">{order.orderNo}</span>
          <span
            className={`rounded-full px-2 py-1 text-[11px] font-bold ${statusChipClass(order.status)}`}
          >
            {statusLabel(order.status)}
          </span>
        </div>
        <p className="mt-1 text-sm text-gray-600">{order.restaurant?.name}</p>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="text-gray-600">
            {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
          </span>
          <span className="font-bold">{formatPaise(order.total)}</span>
        </div>
        <p className="mt-1 text-xs text-gray-400">Placed at {formatDateTime(order.placedAt)}</p>
      </div>

      <div className="mx-auto mt-5 flex max-w-md flex-col gap-2">
        <Link
          to={`/orders/${order.id}`}
          className="rounded-xl bg-eatly px-4 py-3 text-sm font-bold text-white"
        >
          Track order
        </Link>
        <Link to="/" className="rounded-xl border border-gray-300 px-4 py-3 text-sm font-bold">
          Back to home
        </Link>
      </div>
    </div>
  );
}
