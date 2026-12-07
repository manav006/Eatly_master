import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { listOrders } from '../../api/admin.js';
import { useSocketEvent } from '../../lib/socket.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatDateTime, formatPaise, statusChipClass, statusLabel } from '../../lib/format.js';
import { ORDER_STATUS_OPTIONS } from '../../lib/adminConstants.js';
import {
  PageHeader,
  Card,
  Pagination,
  AsyncSection,
} from '../../components/admin/AdminUI.jsx';

export default function AdminOrders() {
  const [filters, setFilters] = useState({ status: '', orderNo: '', customerPhone: '', from: '', to: '' });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setResult(
        await listOrders({
          page,
          limit: 10,
          status: applied.status || undefined,
          orderNo: applied.orderNo || undefined,
          customerPhone: applied.customerPhone || undefined,
          from: applied.from || undefined,
          to: applied.to || undefined,
        })
      );
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useSocketEvent('order:status', () => load());
  useSocketEvent('order:cancelled', () => load());

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setApplied(filters);
  }

  return (
    <div>
      <PageHeader title="Orders" subtitle="Every order, searchable. Updates live." />

      <Card className="mb-4">
        <form onSubmit={applyFilters} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
          <select
            value={filters.status}
            onChange={(event) => setFilters({ ...filters, status: event.target.value })}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Any status</option>
            {ORDER_STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {statusLabel(option)}
              </option>
            ))}
          </select>
          <input
            value={filters.orderNo}
            onChange={(event) => setFilters({ ...filters, orderNo: event.target.value })}
            placeholder="Order number"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            value={filters.customerPhone}
            onChange={(event) => setFilters({ ...filters, customerPhone: event.target.value })}
            placeholder="Customer phone"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={filters.from}
            onChange={(event) => setFilters({ ...filters, from: event.target.value })}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={filters.to}
            onChange={(event) => setFilters({ ...filters, to: event.target.value })}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button type="submit" className="flex-1 rounded-lg bg-eatly px-3 py-2 text-sm font-bold text-white">
              Search
            </button>
            <button
              type="button"
              onClick={() => {
                const empty = { status: '', orderNo: '', customerPhone: '', from: '', to: '' };
                setFilters(empty);
                setApplied(empty);
                setPage(1);
              }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-600"
            >
              Clear
            </button>
          </div>
        </form>
      </Card>

      <AsyncSection loading={loading && !result.meta} error={error} onRetry={load} isEmpty={result.items.length === 0} emptyTitle="No orders match">
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="py-2">Order</th>
                  <th className="py-2">Restaurant</th>
                  <th className="py-2">Status</th>
                  <th className="py-2 text-right">Total</th>
                  <th className="py-2">Placed</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {result.items.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50">
                    <td className="py-2 font-semibold">{order.orderNo}</td>
                    <td className="py-2 text-gray-600">{order.restaurant?.name || '—'}</td>
                    <td className="py-2">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${statusChipClass(order.status)}`}>
                        {statusLabel(order.status)}
                      </span>
                    </td>
                    <td className="py-2 text-right font-medium">{formatPaise(order.total)}</td>
                    <td className="py-2 text-xs text-gray-500">{formatDateTime(order.placedAt)}</td>
                    <td className="py-2 text-right">
                      <Link to={`/admin/orders/${order.id}`} className="text-xs font-bold text-eatly">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={result.meta} onPage={setPage} />
        </Card>
      </AsyncSection>
    </div>
  );
}
