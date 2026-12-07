import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchOrders } from '../../api/cart.js';
import { useSocketEvent } from '../../lib/socket.js';
import { formatPaise, formatDateTime, statusChipClass, statusLabel } from '../../lib/format.js';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';
import ReorderButton from '../../components/ReorderButton.jsx';

const REORDERABLE = ['DELIVERED', 'CANCELLED', 'REJECTED'];

export default function OrdersPage() {
  const queryClient = useQueryClient();
  const ordersQuery = useQuery({
    queryKey: ['orders', 1],
    queryFn: () => fetchOrders({ page: 1, limit: 20 }),
    retry: false,
  });

  // Live status updates while the list is open.
  useSocketEvent('order:status', () => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  });
  useSocketEvent('order:cancelled', () => {
    queryClient.invalidateQueries({ queryKey: ['orders'] });
  });

  if (ordersQuery.isLoading) {
    return (
      <div className="space-y-3 px-4 py-4">
        <h1 className="text-lg font-bold">Your orders</h1>
        <LineSkeleton className="h-20 w-full rounded-xl" />
        <LineSkeleton className="h-20 w-full rounded-xl" />
        <LineSkeleton className="h-20 w-full rounded-xl" />
      </div>
    );
  }

  if (ordersQuery.isError) {
    return (
      <div className="px-4 py-8">
        <ErrorState message="Could not load your orders." onRetry={() => ordersQuery.refetch()} />
      </div>
    );
  }

  const orders = ordersQuery.data?.items ?? [];

  return (
    <div className="px-4 py-4">
      <h1 className="mb-4 text-lg font-bold">Your orders</h1>

      {orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          message="When you place your first order, it will show up here."
          actionLabel="Browse restaurants"
          actionTo="/"
        />
      ) : (
        <ul className="space-y-3">
          {orders.map((order) => (
            <li key={order.id} className="overflow-hidden rounded-xl border border-gray-200 bg-white">
              <Link
                to={`/orders/${order.id}`}
                className="block p-4 transition hover:bg-gray-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold">{order.orderNo}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-bold ${statusChipClass(order.status)}`}
                  >
                    {statusLabel(order.status)}
                  </span>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 text-sm text-gray-600">
                  <span className="truncate">{order.restaurant?.name}</span>
                  <span className="shrink-0 font-bold text-gray-900">
                    {formatPaise(order.total)}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-xs text-gray-400">
                  <span>{formatDateTime(order.placedAt)}</span>
                  <span>
                    {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                  </span>
                </div>
              </Link>
              {REORDERABLE.includes(order.status) ? (
                <div className="border-t border-gray-100 px-4 py-2">
                  <ReorderButton orderId={order.id} />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
