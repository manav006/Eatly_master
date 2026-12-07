import { useCallback, useEffect, useState } from 'react';
import {
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  listRestaurants,
} from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise, formatDateTime } from '../../lib/format.js';
import {
  PageHeader,
  Card,
  Field,
  Badge,
  Pagination,
  ConfirmDialog,
  AsyncSection,
  toPaise,
  toRupees,
  dateInputValue,
} from '../../components/admin/AdminUI.jsx';

const EMPTY_FORM = {
  code: '',
  type: 'percent',
  value: '',
  maxDiscount: '',
  minOrder: '',
  validFrom: '',
  validTo: '',
  usageLimit: '0',
  perUserLimit: '0',
  restaurant: '',
  isActive: true,
};

function formFromCoupon(coupon) {
  return {
    code: coupon.code,
    type: coupon.type,
    value: coupon.type === 'percent' ? String(coupon.value) : toRupees(coupon.value),
    maxDiscount: coupon.maxDiscount ? toRupees(coupon.maxDiscount) : '',
    minOrder: coupon.minOrder ? toRupees(coupon.minOrder) : '',
    validFrom: coupon.validFrom ? dateInputValue(coupon.validFrom) : '',
    validTo: coupon.validTo ? dateInputValue(coupon.validTo) : '',
    usageLimit: String(coupon.usageLimit ?? 0),
    perUserLimit: String(coupon.perUserLimit ?? 0),
    restaurant: coupon.restaurant || '',
    isActive: coupon.isActive,
  };
}

export default function AdminCoupons() {
  const [result, setResult] = useState({ items: [], meta: null });
  const [restaurants, setRestaurants] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null); // null = form closed, {} = new, {id} = edit
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setResult(await listCoupons({ page, limit: 10 }));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    setLoading(true);
    load();
  }, [load]);

  useEffect(() => {
    listRestaurants({ limit: 50 })
      .then((res) => setRestaurants(res.data))
      .catch(() => {});
  }, []);

  function openCreate() {
    setEditing({});
    setForm(EMPTY_FORM);
    setNotice('');
  }

  function openEdit(coupon) {
    setEditing({ id: coupon.id });
    setForm(formFromCoupon(coupon));
    setNotice('');
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        code: form.code.trim(),
        type: form.type,
        value: form.type === 'percent' ? Number(form.value) : toPaise(form.value),
        maxDiscount: form.maxDiscount === '' ? null : toPaise(form.maxDiscount),
        minOrder: form.minOrder === '' ? 0 : toPaise(form.minOrder),
        validFrom: form.validFrom ? new Date(form.validFrom).toISOString() : null,
        validTo: form.validTo ? new Date(form.validTo).toISOString() : null,
        usageLimit: Number(form.usageLimit || 0),
        perUserLimit: Number(form.perUserLimit || 0),
        restaurant: form.restaurant || null,
        isActive: form.isActive,
      };
      if (editing.id) await updateCoupon(editing.id, payload);
      else await createCoupon(payload);
      setNotice(editing.id ? 'Coupon updated.' : 'Coupon created.');
      setEditing(null);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(coupon) {
    setError('');
    try {
      await updateCoupon(coupon.id, { isActive: !coupon.isActive });
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function confirmDelete() {
    setSaving(true);
    setError('');
    try {
      const outcome = await deleteCoupon(toDelete.id);
      setNotice(
        outcome.deactivated
          ? 'The coupon was used before, so it was deactivated instead of deleted.'
          : 'Coupon deleted.'
      );
      setToDelete(null);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Coupons"
        subtitle="Discount codes. A used coupon is deactivated, not deleted, so old orders keep their history."
        actions={
          <button onClick={openCreate} className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white">
            + New coupon
          </button>
        }
      />

      {error ? <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      {notice ? <div className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div> : null}

      {editing ? (
        <Card title={editing.id ? 'Edit coupon' : 'New coupon'} className="mb-4">
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Code" hint="Stored uppercase">
              <input
                value={form.code}
                onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
                required
                minLength={2}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Type">
              <select
                value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="percent">Percent off</option>
                <option value="flat">Flat amount off</option>
              </select>
            </Field>
            <Field label={form.type === 'percent' ? 'Value (%)' : 'Value (₹)'}>
              <input
                type="number"
                min="1"
                step={form.type === 'percent' ? '1' : '0.01'}
                value={form.value}
                onChange={(event) => setForm({ ...form, value: event.target.value })}
                required
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Max discount (₹)" hint="Optional cap for percent coupons">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.maxDiscount}
                onChange={(event) => setForm({ ...form, maxDiscount: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Minimum order (₹)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.minOrder}
                onChange={(event) => setForm({ ...form, minOrder: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Restaurant" hint="Leave empty for all restaurants">
              <select
                value={form.restaurant}
                onChange={(event) => setForm({ ...form, restaurant: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="">All restaurants</option>
                {restaurants.map((restaurant) => (
                  <option key={restaurant.id} value={restaurant.id}>
                    {restaurant.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Valid from">
              <input
                type="date"
                value={form.validFrom}
                onChange={(event) => setForm({ ...form, validFrom: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Valid to">
              <input
                type="date"
                value={form.validTo}
                onChange={(event) => setForm({ ...form, validTo: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Total usage limit" hint="0 = unlimited">
              <input
                type="number"
                min="0"
                value={form.usageLimit}
                onChange={(event) => setForm({ ...form, usageLimit: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Per-customer limit" hint="0 = unlimited">
              <input
                type="number"
                min="0"
                value={form.perUserLimit}
                onChange={(event) => setForm({ ...form, perUserLimit: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <label className="flex items-center gap-2 self-end text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
              />
              Active
            </label>

            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-eatly px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
              >
                {saving ? 'Saving…' : editing.id ? 'Save changes' : 'Create coupon'}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-gray-300 px-5 py-2 text-sm font-semibold text-gray-600"
              >
                Close
              </button>
            </div>
          </form>
        </Card>
      ) : null}

      <AsyncSection
        loading={loading && !result.meta}
        error={loading ? '' : ''}
        onRetry={load}
        isEmpty={result.items.length === 0}
        emptyTitle="No coupons yet"
        emptyMessage="Create your first coupon with the button above."
      >
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-wide text-gray-400">
                <tr>
                  <th className="py-2">Code</th>
                  <th className="py-2">Discount</th>
                  <th className="py-2">Min order</th>
                  <th className="py-2">Valid</th>
                  <th className="py-2">Used</th>
                  <th className="py-2">Status</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {result.items.map((coupon) => (
                  <tr key={coupon.id}>
                    <td className="py-2 font-bold">{coupon.code}</td>
                    <td className="py-2">
                      {coupon.type === 'percent' ? `${coupon.value}%` : formatPaise(coupon.value)}
                      {coupon.maxDiscount ? (
                        <span className="text-xs text-gray-400"> up to {formatPaise(coupon.maxDiscount)}</span>
                      ) : null}
                    </td>
                    <td className="py-2">{formatPaise(coupon.minOrder)}</td>
                    <td className="py-2 text-xs text-gray-500">
                      {coupon.validFrom ? formatDateTime(coupon.validFrom) : 'any time'}
                      {' → '}
                      {coupon.validTo ? formatDateTime(coupon.validTo) : 'no end'}
                    </td>
                    <td className="py-2">{coupon.usedCount}</td>
                    <td className="py-2">
                      <Badge tone={coupon.isActive ? 'green' : 'gray'}>
                        {coupon.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-2">
                      <div className="flex justify-end gap-2 text-xs font-bold">
                        <button onClick={() => toggleActive(coupon)} className="text-gray-600 underline">
                          {coupon.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button onClick={() => openEdit(coupon)} className="text-eatly">
                          Edit
                        </button>
                        <button onClick={() => setToDelete(coupon)} className="text-red-600">
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={result.meta} onPage={setPage} />
        </Card>
      </AsyncSection>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`Delete coupon ${toDelete?.code || ''}?`}
        message={
          toDelete?.usedCount > 0
            ? 'This coupon has been used, so it will be deactivated instead of deleted.'
            : 'It has never been used and will be removed.'
        }
        confirmLabel="Delete"
        busy={saving}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
