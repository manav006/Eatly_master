import { useCallback, useEffect, useState } from 'react';
import { listUsers, blockUser, unblockUser, listAccountDeletions } from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import {
  PageHeader,
  Card,
  Pagination,
  ConfirmDialog,
  AsyncSection,
} from '../../components/admin/AdminUI.jsx';

export default function AdminCustomers() {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], meta: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [deletions, setDeletions] = useState([]);
  const [deletionsError, setDeletionsError] = useState('');

  useEffect(() => {
    listAccountDeletions()
      .then(setDeletions)
      .catch(() => setDeletionsError('Could not load account deletion requests.'));
  }, []);

  const load = useCallback(async () => {
    setError('');
    try {
      setResult(await listUsers({ role: 'customer', q: q || undefined, page, limit: 10 }));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [q, page]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  async function toggleActive() {
    setBusy(true);
    setError('');
    try {
      if (target.isActive) await blockUser(target.id);
      else await unblockUser(target.id);
      setTarget(null);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <PageHeader title="Customers" subtitle="Search by name, phone or email. Blocking stops them from logging in." />

      <Card className="mb-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setQ(search.trim());
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Name, phone or email"
            className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white">
            Search
          </button>
          {q ? (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setQ('');
                setPage(1);
              }}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600"
            >
              Clear
            </button>
          ) : null}
        </form>
      </Card>

      <Card title="Account deletion requests" className="mb-4">
        {deletionsError ? (
          <p className="text-sm text-red-600">{deletionsError}</p>
        ) : deletions.length === 0 ? (
          <p className="text-sm text-gray-400">No deletion requests.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {deletions.map((entry) => (
              <li key={entry._id} className="py-2 text-sm">
                <p className="font-semibold">
                  {entry.name || 'Unnamed'}{' '}
                  <span className="text-xs font-normal text-gray-400">{entry.phone || entry.email}</span>{' '}
                  <span className="text-xs font-normal text-gray-400">({entry.role})</span>
                </p>
                <p className="text-xs text-gray-500">
                  Requested {new Date(entry.deleteRequestedAt).toLocaleString('en-IN')}
                  {entry.deleteRequestReason ? ` - "${entry.deleteRequestReason}"` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-gray-400">
          Handle these by contacting the user, then delete or anonymise data according to the
          retention rules. There is no one-click delete on purpose.
        </p>
      </Card>

      <AsyncSection
        loading={loading && !result.meta}
        error={error}
        onRetry={load}
        isEmpty={result.items.length === 0}
        emptyTitle="No customers found"
      >
        <Card>
          <ul className="divide-y divide-gray-100">
            {result.items.map((user) => (
              <li key={user._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {user.name || 'Unnamed'}{' '}
                    <span className="text-xs font-normal text-gray-400">{user.phone}</span>
                  </p>
                  <p className="truncate text-xs text-gray-500">{user.email || 'No email'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      user.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {user.isActive ? 'Active' : 'Blocked'}
                  </span>
                  <button
                    onClick={() => setTarget(user)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-bold ${
                      user.isActive
                        ? 'border-red-300 text-red-600'
                        : 'border-green-300 text-green-700'
                    }`}
                  >
                    {user.isActive ? 'Block' : 'Unblock'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Pagination meta={result.meta} onPage={setPage} />
        </Card>
      </AsyncSection>

      <ConfirmDialog
        open={Boolean(target)}
        title={target?.isActive ? 'Block this customer?' : 'Unblock this customer?'}
        message={
          target?.isActive
            ? `${target?.name || target?.email || target?.phone} will be logged out and cannot log in until unblocked.`
            : `${target?.name || target?.email || target?.phone} can log in again.`
        }
        confirmLabel={target?.isActive ? 'Block' : 'Unblock'}
        tone={target?.isActive ? 'danger' : 'primary'}
        busy={busy}
        onCancel={() => setTarget(null)}
        onConfirm={toggleActive}
      />
    </div>
  );
}
