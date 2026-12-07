import { useCallback, useEffect, useState } from 'react';
import {
  getSalesReport,
  getCancellationsReport,
  getRidersReport,
  downloadCsv,
} from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise } from '../../lib/format.js';
import {
  PageHeader,
  Card,
  Tabs,
  Field,
  AsyncSection,
  daysAgo,
  dateInputValue,
} from '../../components/admin/AdminUI.jsx';

const TABS = [
  { value: 'sales', label: 'Sales' },
  { value: 'cancellations', label: 'Cancellations' },
  { value: 'riders', label: 'Riders' },
];

function MoneyTable({ rows, columns }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="text-[11px] uppercase tracking-wide text-gray-400">
          <tr>
            {columns.map((column) => (
              <th key={column.key} className={`py-2 ${column.right ? 'text-right' : ''}`}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row, index) => (
            <tr key={row.id || row.date || row.restaurant || index}>
              {columns.map((column) => (
                <td key={column.key} className={`py-2 ${column.right ? 'text-right' : ''} ${column.bold ? 'font-semibold' : ''}`}>
                  {column.money ? formatPaise(row[column.key]) : (row[column.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function AdminReports() {
  const [tab, setTab] = useState('sales');
  const [range, setRange] = useState({ from: daysAgo(6), to: dateInputValue(new Date()) });
  const [groupBy, setGroupBy] = useState('day');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { from: range.from || undefined, to: range.to || undefined };
      if (tab === 'sales') setData(await getSalesReport({ ...params, groupBy }));
      else if (tab === 'cancellations') setData(await getCancellationsReport(params));
      else setData(await getRidersReport(params));
    } catch (err) {
      setError(apiErrorMessage(err));
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [tab, range, groupBy]);

  useEffect(() => {
    load();
  }, [load]);

  function csv() {
    const path = `/admin/reports/${tab}`;
    const params = {
      from: range.from || undefined,
      to: range.to || undefined,
      ...(tab === 'sales' ? { groupBy } : {}),
    };
    downloadCsv(path, params, `${tab}-report.csv`).catch((err) => setError(apiErrorMessage(err)));
  }

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Sales, cancellations and rider totals for a date range."
        actions={
          <button onClick={csv} className="rounded-lg border border-green-300 px-4 py-2 text-sm font-bold text-green-700">
            ⬇ Download CSV
          </button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Tabs tabs={TABS} value={tab} onChange={setTab} />
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-gray-200 bg-white p-2">
          <Field label="From">
            <input
              type="date"
              value={range.from}
              onChange={(event) => setRange({ ...range, from: event.target.value })}
              className="mt-0.5 block rounded-lg border border-gray-200 px-2 py-1 text-sm"
            />
          </Field>
          <Field label="To">
            <input
              type="date"
              value={range.to}
              onChange={(event) => setRange({ ...range, to: event.target.value })}
              className="mt-0.5 block rounded-lg border border-gray-200 px-2 py-1 text-sm"
            />
          </Field>
          <button
            onClick={() => setRange({ from: '', to: '' })}
            className="rounded-lg border border-gray-300 px-2 py-1 text-xs font-semibold text-gray-600"
          >
            All time
          </button>
          {tab === 'sales' ? (
            <Field label="Group by">
              <select
                value={groupBy}
                onChange={(event) => setGroupBy(event.target.value)}
                className="mt-0.5 block rounded-lg border border-gray-200 px-2 py-1 text-sm"
              >
                <option value="day">Day</option>
                <option value="restaurant">Restaurant</option>
              </select>
            </Field>
          ) : null}
        </div>
      </div>

      {error ? <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

      <AsyncSection loading={loading} onRetry={load} isEmpty={Array.isArray(data) && data.length === 0} emptyTitle="Nothing in this range">
        {tab === 'sales' && Array.isArray(data) ? (
          <Card title={`Sales by ${groupBy}`}>
            <MoneyTable
              rows={data}
              columns={[
                { key: groupBy === 'day' ? 'date' : 'restaurant', label: groupBy === 'day' ? 'Date' : 'Restaurant' },
                { key: 'orders', label: 'Orders', right: true },
                { key: 'subtotal', label: 'Subtotal', right: true, money: true },
                { key: 'discount', label: 'Discount', right: true, money: true },
                { key: 'deliveryFee', label: 'Delivery', right: true, money: true },
                { key: 'taxes', label: 'Taxes', right: true, money: true },
                { key: 'total', label: 'Total', right: true, money: true, bold: true },
              ]}
            />
          </Card>
        ) : null}

        {tab === 'cancellations' && data ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title={`By reason (${data.total} orders)`}>
              {data.byReason.length === 0 ? (
                <p className="text-sm text-gray-500">No cancellations in this range.</p>
              ) : (
                <ul className="divide-y divide-gray-100 text-sm">
                  {data.byReason.map((row) => (
                    <li key={row.reason} className="flex justify-between gap-2 py-2">
                      <span className="text-gray-700">{row.reason}</span>
                      <span className="font-bold">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card title="By who cancelled / rejected">
              {data.byWho.length === 0 ? (
                <p className="text-sm text-gray-500">Nothing here.</p>
              ) : (
                <ul className="divide-y divide-gray-100 text-sm">
                  {data.byWho.map((row) => (
                    <li key={row.by} className="flex justify-between gap-2 py-2">
                      <span className="capitalize text-gray-700">{row.by}</span>
                      <span className="font-bold">{row.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        ) : null}

        {tab === 'riders' && Array.isArray(data) ? (
          <Card title="Rider performance">
            <MoneyTable
              rows={data}
              columns={[
                { key: 'rider', label: 'Rider' },
                { key: 'phone', label: 'Phone' },
                { key: 'kycStatus', label: 'KYC' },
                { key: 'deliveries', label: 'Deliveries', right: true },
                { key: 'earnings', label: 'Earnings', right: true, money: true, bold: true },
                { key: 'cashInHand', label: 'Cash in hand', right: true, money: true },
              ]}
            />
          </Card>
        ) : null}
      </AsyncSection>
    </div>
  );
}
