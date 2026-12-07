import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { cancelOrder, getOrder, listRiders, reassignRider } from '../../api/admin.js';
import { useSocketEvent } from '../../lib/socket.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatDateTime, formatPaise, statusChipClass, statusLabel } from '../../lib/format.js';
import { PageHeader, Card, ConfirmDialog, AsyncSection } from '../../components/admin/AdminUI.jsx';

const ACTIVE_STATUSES = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'RIDER_ASSIGNED'];

export default function AdminOrderDetail() {
  const { orderId } = useParams();
  const [order, setOrder] = useState(null);
  const [riders, setRiders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState(null);
  const [reason, setReason] = useState('');
  const [riderId, setRiderId] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setOrder(await getOrder(orderId));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    load();
    listRiders({ status: 'approved', limit: 50 })
      .then((res) => setRiders(res.data))
      .catch(() => {});
  }, [load]);

  useSocketEvent('order:status', (payload) => {
    if (payload?.orderId === orderId) load();
  });
  useSocketEvent('order:cancelled', (payload) => {
    if (payload?.orderId === orderId) load();
  });

  async function runDialog() {
    setBusy(true);
    setError('');
    try {
      if (dialog === 'cancel') {
        await cancelOrder(orderId, reason.trim());
        setNotice('Order cancelled.');
      } else {
        const result = await reassignRider(orderId, riderId || undefined);
        setNotice(result?.offer ? 'A rider offer was sent.' : 'Rider search restarted.');
      }
      setDialog(null);
      setReason('');
      setRiderId('');
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="py-10 text-center text-gray-400">Loading order...</p>;

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title={order ? order.orderNo : 'Order'}
        subtitle={order ? `${order.restaurant?.name || ''} · placed ${formatDateTime(order.placedAt)}` : ''}
        actions={
          <Link to="/admin/orders" className="text-sm font-semibold text-eatly">
            ← All orders
          </Link>
        }
      />

      {error ? <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      {notice ? <div className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div> : null}

      <AsyncSection loading={false} error={order ? '' : 'Order not found.'} onRetry={load}>
        {order ? (
          <div className="space-y-4">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusChipClass(order.status)}`}>
                    {statusLabel(order.status)}
                  </span>
                  <span className="text-xs text-gray-500">
                    {order.address?.label || 'Delivery'} · {order.address?.city}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={!ACTIVE_STATUSES.includes(order.status)}
                    onClick={() => setDialog('cancel')}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-bold text-red-600 disabled:opacity-40"
                  >
                    Cancel order
                  </button>
                  <button
                    disabled={!ACTIVE_STATUSES.includes(order.status) || order.status === 'PLACED'}
                    onClick={() => setDialog('reassign')}
                    className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-bold text-gray-700 disabled:opacity-40"
                  >
                    Reassign rider
                  </button>
                </div>
              </div>

              <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <p>
                  <span className="text-gray-500">Address:</span>{' '}
                  {[order.address?.line1, order.address?.line2, order.address?.city, order.address?.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </p>
                <p>
                  <span className="text-gray-500">Rider:</span>{' '}
                  {order.rider ? `${order.rider.name} · ${order.rider.phone}` : 'Not assigned'}
                </p>
                <p>
                  <span className="text-gray-500">Cash to collect:</span>{' '}
                  <span className="font-bold">{formatPaise(order.cashToCollect)}</span>
                </p>
                <p>
                  <span className="text-gray-500">Instructions:</span> {order.instructions || '—'}
                </p>
              </div>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Items">
                <ul className="divide-y divide-gray-100 text-sm">
                  {(order.items || []).map((item, index) => (
                    <li key={`${item.name}-${index}`} className="flex justify-between gap-2 py-2">
                      <div>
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
                      <span>{formatPaise(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 space-y-1 border-t border-gray-100 pt-3 text-sm">
                  {[
                    ['Subtotal', order.pricing?.subtotal],
                    ['Discount', order.pricing?.discount],
                    ['Delivery fee', order.pricing?.deliveryFee],
                    ['Packaging', order.pricing?.packagingFee],
                    ['Platform fee', order.pricing?.platformFee],
                    ['Taxes', order.pricing?.taxes],
                  ].map(([label, value]) => (
                    <div key={label} className="flex justify-between text-gray-600">
                      <span>{label}</span>
                      <span>{formatPaise(value || 0)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between font-bold">
                    <span>Total</span>
                    <span>{formatPaise(order.pricing?.total || 0)}</span>
                  </div>
                </div>
              </Card>

              <Card title="Timeline">
                <ol className="space-y-3">
                  {(order.timeline || []).map((event, index) => (
                    <li key={`${event.status}-${index}`} className="flex gap-3">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-eatly" />
                      <div>
                        <p className="text-sm font-semibold">
                          {statusLabel(event.status)}{' '}
                          <span className="text-xs font-normal text-gray-400">by {event.by}</span>
                        </p>
                        {event.note ? <p className="text-xs text-gray-500">{event.note}</p> : null}
                        <p className="text-[11px] text-gray-400">{formatDateTime(event.at)}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </Card>
            </div>
          </div>
        ) : null}
      </AsyncSection>

      <ConfirmDialog
        open={dialog === 'cancel'}
        title="Cancel this order?"
        message="The customer and restaurant are notified. This cannot be undone."
        confirmLabel="Cancel order"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={runDialog}
      >
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={2}
          maxLength={300}
          placeholder="Reason (required, shown to the customer)"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === 'reassign'}
        title="Restart rider assignment?"
        message="The current rider (if any) is released and the nearest rider is offered the order again."
        confirmLabel="Reassign"
        tone="primary"
        busy={busy}
        onCancel={() => setDialog(null)}
        onConfirm={runDialog}
      >
        <label className="block text-sm">
          <span className="font-medium text-gray-700">Prefer a rider (optional)</span>
          <select
            value={riderId}
            onChange={(event) => setRiderId(event.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          >
            <option value="">Nearest available rider</option>
            {riders.map((rider) => (
              <option key={rider.id} value={rider.id}>
                {rider.user?.name} ({rider.user?.phone}) {rider.isOnline ? '' : '- offline'}
              </option>
            ))}
          </select>
        </label>
      </ConfirmDialog>
    </div>
  );
}
