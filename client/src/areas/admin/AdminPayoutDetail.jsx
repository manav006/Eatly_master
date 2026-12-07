import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPayout, markPayoutPaid } from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatDateTime, formatPaise } from '../../lib/format.js';
import {
  PageHeader,
  Card,
  Field,
  Badge,
  ConfirmDialog,
  AsyncSection,
  dateInputValue,
} from '../../components/admin/AdminUI.jsx';

export default function AdminPayoutDetail() {
  const { payoutId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ reference: '', note: '' });
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await getPayout(payoutId));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [payoutId]);

  useEffect(() => {
    load();
  }, [load]);

  async function markPaid() {
    setSaving(true);
    setError('');
    try {
      await markPayoutPaid(payoutId, {
        reference: form.reference.trim() || undefined,
        note: form.note.trim() || undefined,
      });
      setNotice('Payout marked as paid.');
      setConfirming(false);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="py-10 text-center text-gray-400">Loading payout...</p>;

  const payout = data?.payout;
  const orders = data?.orders || [];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Payout detail"
        subtitle={payout ? `${payout.partyName || payout.party} · ${payout.partyType}` : ''}
        actions={
          <Link to="/admin/payouts" className="text-sm font-semibold text-eatly">
            ← Payouts
          </Link>
        }
      />

      {error ? <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      {notice ? <div className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div> : null}

      <AsyncSection loading={false} error={payout ? '' : 'Payout not found.'} onRetry={load}>
        {payout ? (
          <div className="space-y-4">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm text-gray-500">
                    {dateInputValue(payout.periodStart)} → {dateInputValue(payout.periodEnd)} ·{' '}
                    {payout.ordersCount} orders
                  </p>
                  <p className="mt-1 text-2xl font-extrabold">{formatPaise(payout.net)}</p>
                  <p className="text-xs text-gray-500">
                    gross {formatPaise(payout.gross)} · commission {formatPaise(payout.commission)}
                  </p>
                </div>
                <Badge tone={payout.status === 'paid' ? 'green' : 'amber'}>{payout.status}</Badge>
              </div>
              {payout.status === 'paid' ? (
                <p className="mt-2 text-sm text-gray-600">
                  Paid {formatDateTime(payout.paidAt)}
                  {payout.reference ? ` · reference ${payout.reference}` : ''}
                  {payout.note ? ` · ${payout.note}` : ''}
                </p>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    setConfirming(true);
                  }}
                  className="mt-4 grid items-end gap-2 rounded-xl border border-gray-200 p-3 sm:grid-cols-3"
                >
                  <Field label="Reference" hint="Bank / UPI transaction id">
                    <input
                      value={form.reference}
                      onChange={(event) => setForm({ ...form, reference: event.target.value })}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    />
                  </Field>
                  <Field label="Note">
                    <input
                      value={form.note}
                      onChange={(event) => setForm({ ...form, note: event.target.value })}
                      className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    />
                  </Field>
                  <button
                    type="submit"
                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-bold text-white"
                  >
                    Mark as paid
                  </button>
                </form>
              )}
            </Card>

            <Card title="Included orders">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                    <tr>
                      <th className="py-2">Order</th>
                      <th className="py-2">Status</th>
                      <th className="py-2 text-right">Total</th>
                      <th className="py-2 text-right">Cash</th>
                      {payout.partyType === 'rider' ? <th className="py-2 text-right">Earning</th> : null}
                      <th className="py-2">Delivered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {orders.map((order) => (
                      <tr key={order.id}>
                        <td className="py-2 font-medium">{order.orderNo}</td>
                        <td className="py-2 text-xs text-gray-500">{order.status}</td>
                        <td className="py-2 text-right">{formatPaise(order.total)}</td>
                        <td className="py-2 text-right">{formatPaise(order.cashToCollect)}</td>
                        {payout.partyType === 'rider' ? (
                          <td className="py-2 text-right font-semibold text-green-700">
                            {formatPaise(order.earning || 0)}
                          </td>
                        ) : null}
                        <td className="py-2 text-xs text-gray-500">{formatDateTime(order.deliveredAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>
        ) : null}
      </AsyncSection>

      <ConfirmDialog
        open={confirming}
        title="Mark this payout as paid?"
        message="Only do this after you have actually sent the money. It cannot be undone."
        confirmLabel="Mark as paid"
        tone="primary"
        busy={saving}
        onCancel={() => setConfirming(false)}
        onConfirm={markPaid}
      />
    </div>
  );
}
