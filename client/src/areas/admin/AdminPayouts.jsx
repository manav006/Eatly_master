import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  generatePayouts,
  listPayouts,
  listRiders,
  getCashLedger,
  recordCashDeposit,
  downloadCsv,
} from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatDateTime, formatPaise } from '../../lib/format.js';
import {
  PageHeader,
  Card,
  Tabs,
  Field,
  Badge,
  Pagination,
  ConfirmDialog,
  AsyncSection,
  daysAgo,
  dateInputValue,
  toPaise,
} from '../../components/admin/AdminUI.jsx';

function PayoutsTab() {
  const [filters, setFilters] = useState({ partyType: '', status: '' });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [range, setRange] = useState({
    partyType: 'restaurant',
    periodStart: daysAgo(7),
    periodEnd: dateInputValue(new Date()),
  });
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setResult(
        await listPayouts({
          page,
          limit: 10,
          partyType: applied.partyType || undefined,
          status: applied.status || undefined,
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

  async function generate(event) {
    event.preventDefault();
    setGenerating(true);
    setError('');
    setNotice('');
    try {
      const created = await generatePayouts({
        partyType: range.partyType,
        periodStart: `${range.periodStart}T00:00:00+05:30`,
        periodEnd: `${range.periodEnd}T23:59:59.999+05:30`,
      });
      setNotice(
        created.length
          ? `Created ${created.length} pending payout(s) worth ${formatPaise(created.reduce((sum, item) => sum + item.net, 0))}.`
          : 'Nothing new to pay for that period (everything was already included in a payout).'
      );
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  }

  function csv() {
    downloadCsv(
      '/admin/payouts',
      { partyType: applied.partyType || undefined, status: applied.status || undefined },
      'payouts.csv'
    ).catch((err) => setError(apiErrorMessage(err)));
  }

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      {notice ? <div className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div> : null}

      <Card title="Generate payouts">
        <form onSubmit={generate} className="grid items-end gap-3 sm:grid-cols-4">
          <Field label="Pay">
            <select
              value={range.partyType}
              onChange={(event) => setRange({ ...range, partyType: event.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="restaurant">Restaurants</option>
              <option value="rider">Riders</option>
            </select>
          </Field>
          <Field label="Period start">
            <input
              type="date"
              value={range.periodStart}
              onChange={(event) => setRange({ ...range, periodStart: event.target.value })}
              required
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </Field>
          <Field label="Period end">
            <input
              type="date"
              value={range.periodEnd}
              onChange={(event) => setRange({ ...range, periodEnd: event.target.value })}
              required
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            />
          </Field>
          <button
            type="submit"
            disabled={generating}
            className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
          >
            {generating ? 'Generating…' : 'Generate'}
          </button>
        </form>
        <p className="mt-2 text-xs text-gray-500">
          Only delivered orders/deliveries that are not already in another payout are included.
          Running it again for the same period pays nothing twice.
        </p>
      </Card>

      <Card
        title="Payout records"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.partyType}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, partyType: event.target.value });
                setApplied({ ...filters, partyType: event.target.value });
              }}
              className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
            >
              <option value="">All parties</option>
              <option value="restaurant">Restaurants</option>
              <option value="rider">Riders</option>
            </select>
            <select
              value={filters.status}
              onChange={(event) => {
                setPage(1);
                setFilters({ ...filters, status: event.target.value });
                setApplied({ ...filters, status: event.target.value });
              }}
              className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs"
            >
              <option value="">Any status</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
            </select>
            <button onClick={csv} className="rounded-lg border border-green-300 px-3 py-1.5 text-xs font-bold text-green-700">
              ⬇ CSV
            </button>
          </div>
        }
      >
        <AsyncSection
          loading={loading && !result.meta}
          onRetry={load}
          isEmpty={result.items.length === 0}
          emptyTitle="No payouts yet"
          emptyMessage="Generate one above first."
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="py-2">Party</th>
                  <th className="py-2">Period</th>
                  <th className="py-2 text-right">Gross</th>
                  <th className="py-2 text-right">Commission</th>
                  <th className="py-2 text-right">Net</th>
                  <th className="py-2">Status</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {result.items.map((payout) => (
                  <tr key={payout.id}>
                    <td className="py-2">
                      <p className="font-semibold">{payout.partyName || payout.party}</p>
                      <p className="text-[11px] capitalize text-gray-400">{payout.partyType}</p>
                    </td>
                    <td className="py-2 text-xs text-gray-500">
                      {dateInputValue(payout.periodStart)} → {dateInputValue(payout.periodEnd)}
                    </td>
                    <td className="py-2 text-right">{formatPaise(payout.gross)}</td>
                    <td className="py-2 text-right">{formatPaise(payout.commission)}</td>
                    <td className="py-2 text-right font-bold">{formatPaise(payout.net)}</td>
                    <td className="py-2">
                      <Badge tone={payout.status === 'paid' ? 'green' : 'amber'}>{payout.status}</Badge>
                    </td>
                    <td className="py-2 text-right">
                      <Link to={`/admin/payouts/${payout.id}`} className="text-xs font-bold text-eatly">
                        Open
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={result.meta} onPage={setPage} />
        </AsyncSection>
      </Card>
    </div>
  );
}

function RiderCashTab() {
  const [riders, setRiders] = useState([]);
  const [riderId, setRiderId] = useState('');
  const [ledger, setLedger] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deposit, setDeposit] = useState({ amount: '', reference: '', note: '' });
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    listRiders({ limit: 50 })
      .then((res) => {
        setRiders(res.data);
        if (res.data[0]) setRiderId(res.data[0].id);
      })
      .catch((err) => setError(apiErrorMessage(err)));
  }, []);

  const load = useCallback(async () => {
    if (!riderId) return;
    setLoading(true);
    setError('');
    try {
      setLedger(await getCashLedger(riderId));
    } catch (err) {
      setError(apiErrorMessage(err));
      setLedger(null);
    } finally {
      setLoading(false);
    }
  }, [riderId]);

  useEffect(() => {
    load();
  }, [load]);

  async function saveDeposit() {
    setSaving(true);
    setError('');
    try {
      const result = await recordCashDeposit(riderId, {
        amount: toPaise(deposit.amount),
        reference: deposit.reference.trim() || undefined,
        note: deposit.note.trim() || undefined,
      });
      setNotice(`Deposit recorded. Cash in hand is now ${formatPaise(result.cashInHand)}.`);
      setDeposit({ amount: '', reference: '', note: '' });
      setConfirming(false);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
      setConfirming(false);
    } finally {
      setSaving(false);
    }
  }

  const selectedRider = riders.find((rider) => rider.id === riderId);

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      {notice ? <div className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div> : null}

      <Card title="Rider cash ledger">
        <Field label="Rider">
          <select
            value={riderId}
            onChange={(event) => setRiderId(event.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm sm:w-96"
          >
            {riders.map((rider) => (
              <option key={rider.id} value={rider.id}>
                {rider.user?.name} ({rider.user?.phone}) · {formatPaise(rider.cashInHand)} in hand
              </option>
            ))}
          </select>
        </Field>

        {loading ? (
          <p className="mt-3 text-sm text-gray-400">Loading ledger…</p>
        ) : ledger ? (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap gap-3 text-sm">
              <span className="rounded-lg bg-green-50 px-3 py-1.5 font-bold text-green-800">
                Cash in hand: {formatPaise(ledger.rider.cashInHand)}
              </span>
              <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-gray-700">
                Collected: {formatPaise(ledger.totals.collected)}
              </span>
              <span className="rounded-lg bg-gray-100 px-3 py-1.5 text-gray-700">
                Deposited: {formatPaise(ledger.totals.deposited)}
              </span>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault();
                setConfirming(true);
              }}
              className="grid items-end gap-2 rounded-xl border border-gray-200 p-3 sm:grid-cols-4"
            >
              <Field label="Deposit amount (₹)">
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={deposit.amount}
                  onChange={(event) => setDeposit({ ...deposit, amount: event.target.value })}
                  required
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Reference">
                <input
                  value={deposit.reference}
                  onChange={(event) => setDeposit({ ...deposit, reference: event.target.value })}
                  placeholder="UPI / receipt no."
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </Field>
              <Field label="Note">
                <input
                  value={deposit.note}
                  onChange={(event) => setDeposit({ ...deposit, note: event.target.value })}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </Field>
              <button type="submit" className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white">
                Record deposit
              </button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                  <tr>
                    <th className="py-2">When</th>
                    <th className="py-2">Type</th>
                    <th className="py-2">Detail</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {ledger.entries.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-3 text-gray-500">
                        No cash movements yet.
                      </td>
                    </tr>
                  ) : null}
                  {ledger.entries.map((entry, index) => (
                    <tr key={`${entry.type}-${index}`}>
                      <td className="py-2 text-xs text-gray-500">{formatDateTime(entry.at)}</td>
                      <td className="py-2">
                        <Badge tone={entry.type === 'deposit' ? 'blue' : 'green'}>{entry.type}</Badge>
                      </td>
                      <td className="py-2 text-gray-600">
                        {entry.orderNo || entry.note}
                        {entry.reference ? <span className="text-xs text-gray-400"> · {entry.reference}</span> : null}
                      </td>
                      <td className={`py-2 text-right font-semibold ${entry.amount < 0 ? 'text-blue-700' : 'text-green-700'}`}>
                        {entry.amount < 0 ? '-' : '+'}
                        {formatPaise(Math.abs(entry.amount))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Card>

      <ConfirmDialog
        open={confirming}
        title="Record this cash deposit?"
        message={`${selectedRider?.user?.name || 'The rider'} hands in ${deposit.amount ? formatPaise(toPaise(deposit.amount)) : ''}. Their cash in hand goes down by that amount and can never go below zero.`}
        confirmLabel="Record deposit"
        tone="primary"
        busy={saving}
        onCancel={() => setConfirming(false)}
        onConfirm={saveDeposit}
      />
    </div>
  );
}

export default function AdminPayouts() {
  const [tab, setTab] = useState('payouts');
  return (
    <div>
      <PageHeader
        title="Payouts & cash"
        subtitle="Bookkeeping only - pay people outside the app, then record it here."
      />
      <div className="mb-4">
        <Tabs
          tabs={[
            { value: 'payouts', label: 'Payouts' },
            { value: 'cash', label: 'Rider cash' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </div>
      {tab === 'payouts' ? <PayoutsTab /> : <RiderCashTab />}
    </div>
  );
}
