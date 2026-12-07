import { useCallback, useEffect, useState } from 'react';
import {
  listBanners,
  createBanner,
  updateBanner,
  deleteBanner,
  listRestaurants,
} from '../../api/admin.js';
import { uploadImage } from '../../api/uploads.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import {
  PageHeader,
  Card,
  Field,
  Badge,
  Pagination,
  ConfirmDialog,
  AsyncSection,
  dateInputValue,
} from '../../components/admin/AdminUI.jsx';

const EMPTY_FORM = {
  title: '',
  imageUrl: '',
  linkType: 'none',
  linkTarget: '',
  startsAt: '',
  endsAt: '',
  sortOrder: '0',
  isActive: true,
};

export default function AdminBanners() {
  const [result, setResult] = useState({ items: [], meta: null });
  const [restaurants, setRestaurants] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setResult(await listBanners({ page, limit: 10 }));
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

  function openEdit(banner) {
    setEditing(banner ? { id: banner.id } : {});
    setForm(
      banner
        ? {
            title: banner.title,
            imageUrl: banner.imageUrl,
            linkType: banner.linkType,
            linkTarget: banner.linkTarget || '',
            startsAt: dateInputValue(banner.startsAt),
            endsAt: dateInputValue(banner.endsAt),
            sortOrder: String(banner.sortOrder ?? 0),
            isActive: banner.isActive,
          }
        : EMPTY_FORM
    );
    setNotice('');
  }

  async function handleImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const uploaded = await uploadImage(file);
      setForm((current) => ({ ...current, imageUrl: uploaded.url }));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        title: form.title.trim(),
        imageUrl: form.imageUrl.trim(),
        linkType: form.linkType,
        linkTarget: form.linkType === 'none' ? '' : form.linkTarget.trim(),
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        sortOrder: Number(form.sortOrder || 0),
        isActive: form.isActive,
      };
      if (editing.id) await updateBanner(editing.id, payload);
      else await createBanner(payload);
      setNotice(editing.id ? 'Banner updated.' : 'Banner created.');
      setEditing(null);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(banner) {
    setError('');
    try {
      await updateBanner(banner.id, { isActive: !banner.isActive });
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function confirmDelete() {
    setSaving(true);
    try {
      await deleteBanner(toDelete.id);
      setNotice('Banner deleted.');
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
        title="Banners"
        subtitle="Shown on the customer home screen while active and inside the date window."
        actions={
          <button onClick={() => openEdit(null)} className="rounded-lg bg-eatly px-4 py-2 text-sm font-bold text-white">
            + New banner
          </button>
        }
      />

      {error ? <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      {notice ? <div className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div> : null}

      {editing ? (
        <Card title={editing.id ? 'Edit banner' : 'New banner'} className="mb-4">
          <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
            <Field label="Title">
              <input
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
                required
                minLength={2}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Sort order" hint="Lower numbers show first">
              <input
                type="number"
                min="0"
                value={form.sortOrder}
                onChange={(event) => setForm({ ...form, sortOrder: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>

            <div className="sm:col-span-2">
              <span className="text-sm font-medium text-gray-700">Image</span>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt="Banner preview" className="h-20 w-40 rounded-lg border object-cover" />
                ) : (
                  <div className="flex h-20 w-40 items-center justify-center rounded-lg border border-dashed text-xs text-gray-400">
                    No image
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImage}
                    className="block w-full text-sm text-gray-500 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-700 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white"
                  />
                  <input
                    value={form.imageUrl}
                    onChange={(event) => setForm({ ...form, imageUrl: event.target.value })}
                    placeholder="or paste an image URL"
                    className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                  {uploading ? <p className="mt-1 text-xs text-gray-500">Uploading…</p> : null}
                </div>
              </div>
            </div>

            <Field label="Link type">
              <select
                value={form.linkType}
                onChange={(event) => setForm({ ...form, linkType: event.target.value, linkTarget: '' })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              >
                <option value="none">No link</option>
                <option value="restaurant">Open a restaurant</option>
                <option value="coupon">Coupon code</option>
              </select>
            </Field>
            {form.linkType === 'restaurant' ? (
              <Field label="Restaurant">
                <select
                  value={form.linkTarget}
                  onChange={(event) => setForm({ ...form, linkTarget: event.target.value })}
                  required
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="">Choose a restaurant</option>
                  {restaurants.map((restaurant) => (
                    <option key={restaurant.id} value={restaurant.id}>
                      {restaurant.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : form.linkType === 'coupon' ? (
              <Field label="Coupon code">
                <input
                  value={form.linkTarget}
                  onChange={(event) => setForm({ ...form, linkTarget: event.target.value.toUpperCase() })}
                  required
                  placeholder="WELCOME10"
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                />
              </Field>
            ) : null}

            <Field label="Starts at" hint="Empty = show straight away">
              <input
                type="date"
                value={form.startsAt}
                onChange={(event) => setForm({ ...form, startsAt: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>
            <Field label="Ends at" hint="Empty = never expires">
              <input
                type="date"
                value={form.endsAt}
                onChange={(event) => setForm({ ...form, endsAt: event.target.value })}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
              />
            </Field>

            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) => setForm({ ...form, isActive: event.target.checked })}
              />
              Active
            </label>

            <div className="flex gap-2 sm:col-span-2">
              <button
                type="submit"
                disabled={saving || uploading || !form.imageUrl}
                className="rounded-lg bg-eatly px-5 py-2 text-sm font-bold text-white disabled:opacity-60"
              >
                {saving ? 'Saving…' : editing.id ? 'Save changes' : 'Create banner'}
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
        onRetry={load}
        isEmpty={result.items.length === 0}
        emptyTitle="No banners yet"
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {result.items.map((banner) => (
            <Card key={banner.id}>
              <img src={banner.imageUrl} alt="" className="h-28 w-full rounded-lg object-cover" />
              <div className="mt-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{banner.title}</p>
                  <p className="text-xs text-gray-500">
                    {banner.linkType === 'none' ? 'No link' : `${banner.linkType}: ${banner.linkTarget}`}
                  </p>
                  <p className="text-[11px] text-gray-400">
                    {banner.startsAt ? dateInputValue(banner.startsAt) : 'always'} →{' '}
                    {banner.endsAt ? dateInputValue(banner.endsAt) : 'no end'} · sort {banner.sortOrder}
                  </p>
                </div>
                <Badge tone={banner.isActive ? 'green' : 'gray'}>
                  {banner.isActive ? 'Active' : 'Off'}
                </Badge>
              </div>
              <div className="mt-2 flex gap-3 text-xs font-bold">
                <button onClick={() => toggleActive(banner)} className="text-gray-600 underline">
                  {banner.isActive ? 'Deactivate' : 'Activate'}
                </button>
                <button onClick={() => openEdit(banner)} className="text-eatly">
                  Edit
                </button>
                <button onClick={() => setToDelete(banner)} className="text-red-600">
                  Delete
                </button>
              </div>
            </Card>
          ))}
        </div>
        <Pagination meta={result.meta} onPage={setPage} />
      </AsyncSection>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={`Delete banner "${toDelete?.title || ''}"?`}
        message="Customers stop seeing it immediately."
        confirmLabel="Delete"
        busy={saving}
        onCancel={() => setToDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
