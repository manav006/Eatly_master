import { useCallback, useEffect, useState } from 'react';
import { listAuditLogs } from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatDateTime } from '../../lib/format.js';
import {
  PageHeader,
  Card,
  Pagination,
  AsyncSection,
} from '../../components/admin/AdminUI.jsx';

const EMPTY = { action: '', targetType: '', targetId: '', from: '', to: '' };

function Details({ value }) {
  const text = JSON.stringify(value ?? {});
  return (
    <span className="block max-w-xs truncate font-mono text-[11px] text-gray-500" title={text}>
      {text}
    </span>
  );
}

export default function AdminAuditLogs() {
  const [filters, setFilters] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setResult(
        await listAuditLogs({
          page,
          limit: 20,
          action: applied.action || undefined,
          targetType: applied.targetType || undefined,
          targetId: applied.targetId || undefined,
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

  return (
    <div>
      <PageHeader
        title="Audit log"
        subtitle="Every admin write, newest first. Details hold old and new values."
      />

      <Card className="mb-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setApplied(filters);
          }}
          className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6"
        >
          <input
            value={filters.action}
            onChange={(event) => setFilters({ ...filters, action: event.target.value })}
            placeholder="Action e.g. settings.update"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            value={filters.targetType}
            onChange={(event) => setFilters({ ...filters, targetType: event.target.value })}
            placeholder="Target type e.g. coupon"
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <input
            value={filters.targetId}
            onChange={(event) => setFilters({ ...filters, targetId: event.target.value })}
            placeholder="Target id"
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
              Filter
            </button>
            <button
              type="button"
              onClick={() => {
                setFilters(EMPTY);
                setApplied(EMPTY);
                setPage(1);
              }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-600"
            >
              Clear
            </button>
          </div>
        </form>
      </Card>

      <AsyncSection
        loading={loading && !result.meta}
        error={error}
        onRetry={load}
        isEmpty={result.items.length === 0}
        emptyTitle="No audit entries match"
      >
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="py-2">When</th>
                  <th className="py-2">Admin</th>
                  <th className="py-2">Action</th>
                  <th className="py-2">Target</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {result.items.map((log) => (
                  <tr key={log._id}>
                    <td className="whitespace-nowrap py-2 text-xs text-gray-500">{formatDateTime(log.at)}</td>
                    <td className="py-2">
                      {log.admin?.name || log.admin?.email || log.admin?.phone || String(log.admin || '').slice(-6)}
                    </td>
                    <td className="py-2 font-semibold">{log.action}</td>
                    <td className="py-2 text-xs text-gray-600">
                      {log.targetType}
                      <span className="block text-[11px] text-gray-400">{log.targetId}</span>
                    </td>
                    <td className="py-2">
                      <Details value={log.details} />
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
