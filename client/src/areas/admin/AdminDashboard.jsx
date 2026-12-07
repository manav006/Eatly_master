import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDashboard } from '../../api/admin.js';
import { useSocketEvent } from '../../lib/socket.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise, statusLabel } from '../../lib/format.js';
import { Card, PageHeader, AsyncSection, daysAgo, dateInputValue } from '../../components/admin/AdminUI.jsx';

function Stat({ label, value, hint, to, tone = 'white' }) {
  const tones = {
    white: 'border-gray-200 bg-white',
    green: 'border-green-200 bg-green-50',
    amber: 'border-amber-200 bg-amber-50',
    red: 'border-red-200 bg-red-50',
  };
  const body = (
    <div className={`rounded-2xl border p-4 ${tones[tone]}`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-gray-900">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-gray-500">{hint}</p> : null}
    </div>
  );
  return to ? (
    <Link to={to} className="block transition hover:opacity-80">
      {body}
    </Link>
  ) : (
    body
  );
}

function BarChart({ daily }) {
  const max = Math.max(1, ...daily.map((day) => day.orders));
  return (
    <div>
      <div className="flex h-40 items-end gap-2 sm:gap-3">
        {daily.map((day) => (
          <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] font-bold text-gray-500">{day.orders}</span>
            <div
              className="w-full rounded-t bg-eatly/80 transition-all"
              style={{ height: `${(day.orders / max) * 100}%`, minHeight: day.orders ? 4 : 1 }}
              title={`${day.orders} orders · ${formatPaise(day.gmv)}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 sm:gap-3">
        {daily.map((day) => (
          <span key={day.date} className="min-w-0 flex-1 text-center text-[10px] text-gray-400">
            {day.date.slice(5)}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [range, setRange] = useState({ from: daysAgo(6), to: dateInputValue(new Date()) });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setData(await getDashboard({ from: range.from || undefined, to: range.to || undefined }));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  // Live: refresh when any order changes or a rider alert arrives.
  useSocketEvent('order:status', () => load());
  useSocketEvent('order:cancelled', () => load());
  useSocketEvent('admin:rider-alert', () => load());

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Orders, money and what needs your attention."
        actions={
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 bg-white p-2">
            <label className="text-[11px] font-semibold text-gray-500">
              From
              <input
                type="date"
                value={range.from}
                onChange={(event) => setRange((current) => ({ ...current, from: event.target.value }))}
                className="mt-0.5 block rounded-lg border border-gray-200 px-2 py-1 text-sm"
              />
            </label>
            <label className="text-[11px] font-semibold text-gray-500">
              To
              <input
                type="date"
                value={range.to}
                onChange={(event) => setRange((current) => ({ ...current, to: event.target.value }))}
                className="mt-0.5 block rounded-lg border border-gray-200 px-2 py-1 text-sm"
              />
            </label>
            <button
              onClick={() => setRange({ from: '', to: '' })}
              className="rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-600"
            >
              All time
            </button>
          </div>
        }
      />

      <AsyncSection loading={loading && !data} error={error} onRetry={load}>
        {data ? (
          <div className="space-y-5">
            {(data.restaurantsPendingApproval > 0 ||
              data.ridersPendingApproval > 0 ||
              data.ordersWaitingForRider > 0) && (
              <div className="grid gap-3 sm:grid-cols-3">
                {data.restaurantsPendingApproval > 0 ? (
                  <Stat
                    tone="amber"
                    label="Restaurants waiting for approval"
                    value={data.restaurantsPendingApproval}
                    hint="Open Restaurants → Pending"
                    to="/admin/restaurants"
                  />
                ) : null}
                {data.ridersPendingApproval > 0 ? (
                  <Stat
                    tone="amber"
                    label="Riders waiting for approval"
                    value={data.ridersPendingApproval}
                    hint="Open Riders → Pending"
                    to="/admin/riders"
                  />
                ) : null}
                {data.ordersWaitingForRider > 0 ? (
                  <Stat
                    tone="red"
                    label={`Orders with no rider (over ${data.riderAlertMin} min)`}
                    value={data.ordersWaitingForRider}
                    hint="Check the orders list"
                    to="/admin/orders"
                  />
                ) : null}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Orders in range" value={data.ordersInRange} hint={`${data.ordersToday} today`} />
              <Stat label="Delivered GMV" value={formatPaise(data.gmv)} hint="delivered order totals" />
              <Stat label="Average order" value={formatPaise(data.averageOrderValue)} />
              <Stat
                label="Cancelled + rejected"
                value={data.cancellations + data.rejections}
                hint={`${data.cancellations} cancelled · ${data.rejections} rejected`}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label="Active restaurants" value={data.activeRestaurants} to="/admin/restaurants" />
              <Stat label="Riders online" value={data.ridersOnline} to="/admin/riders" />
              <Stat label="Delivered orders" value={data.ordersByStatus?.DELIVERED || 0} />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Last 7 days (orders)">
                <BarChart daily={data.daily} />
              </Card>

              <Card title="Orders by status">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {Object.entries(data.ordersByStatus || {})
                    .filter(([, count]) => count > 0)
                    .map(([status, count]) => (
                      <div key={status} className="rounded-xl bg-gray-50 px-3 py-2">
                        <p className="text-[11px] font-semibold text-gray-500">{statusLabel(status)}</p>
                        <p className="text-lg font-bold">{count}</p>
                      </div>
                    ))}
                  {Object.values(data.ordersByStatus || {}).every((count) => count === 0) ? (
                    <p className="text-sm text-gray-500">No orders in this range.</p>
                  ) : null}
                </div>
              </Card>
            </div>
          </div>
        ) : null}
      </AsyncSection>
    </div>
  );
}
