import { useEffect, useState } from 'react';
import { listAddresses, createAddress, updateAddress, deleteAddress } from '../../api/users.js';
import { useLocationStore } from '../../store/locationStore.js';
import { apiErrorMessage } from '../../lib/apiError.js';

function emptyForm(deliveryLocation) {
  return {
    label: 'Home',
    line1: '',
    line2: '',
    landmark: '',
    city: '',
    pincode: '',
    lat: deliveryLocation ? String(deliveryLocation.lat) : '',
    lng: deliveryLocation ? String(deliveryLocation.lng) : '',
    isDefault: false,
  };
}

export default function AddressesPage() {
  const deliveryLocation = useLocationStore((state) => state.location);
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(() => emptyForm(deliveryLocation));
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listAddresses()
      .then(setAddresses)
      .catch((err) => setError(apiErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  function resetForm() {
    setForm(emptyForm(deliveryLocation));
    setEditingId(null);
  }

  function startEdit(address) {
    setEditingId(address._id);
    setForm({
      label: address.label || 'Home',
      line1: address.line1 || '',
      line2: address.line2 || '',
      landmark: address.landmark || '',
      city: address.city || '',
      pincode: address.pincode || '',
      lat: String(address.location?.coordinates?.[1] ?? ''),
      lng: String(address.location?.coordinates?.[0] ?? ''),
      isDefault: Boolean(address.isDefault),
    });
  }

  function useGps() {
    if (!navigator.geolocation) {
      setError('Your browser does not support GPS. Enter the coordinates manually.');
      return;
    }
    setGpsBusy(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsBusy(false);
        setForm((current) => ({
          ...current,
          lat: position.coords.latitude.toFixed(6),
          lng: position.coords.longitude.toFixed(6),
        }));
      },
      () => {
        setGpsBusy(false);
        setError('Location permission was denied. Allow it in the browser or enter the coordinates manually.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  function useDeliveryLocation() {
    if (!deliveryLocation) return;
    setForm((current) => ({
      ...current,
      lat: String(deliveryLocation.lat),
      lng: String(deliveryLocation.lng),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      setError(
        'Enter a valid latitude (-90 to 90) and longitude (-180 to 180). If you are not sure, use the location buttons above.'
      );
      return;
    }
    setSaving(true);
    const payload = {
      label: form.label,
      line1: form.line1,
      line2: form.line2,
      landmark: form.landmark,
      city: form.city,
      pincode: form.pincode,
      location: { type: 'Point', coordinates: [lng, lat] },
      isDefault: form.isDefault,
    };
    try {
      const updated = editingId
        ? await updateAddress(editingId, payload)
        : await createAddress(payload);
      setAddresses(updated);
      resetForm();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(addressId) {
    setError('');
    try {
      const updated = await deleteAddress(addressId);
      setAddresses(updated);
      if (editingId === addressId) resetForm();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function makeDefault(addressId) {
    setError('');
    try {
      const updated = await updateAddress(addressId, { isDefault: true });
      setAddresses(updated);
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Saved addresses</h1>

      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="space-y-3">
        {loading && <p className="text-gray-400">Loading...</p>}
        {!loading && addresses.length === 0 && <p className="text-gray-500">No addresses yet. Add one below.</p>}
        {addresses.map((address) => (
          <div key={address._id} className="rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {address.label}
                  {address.isDefault && (
                    <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                      Default
                    </span>
                  )}
                </p>
                <p className="text-sm text-gray-600">
                  {[address.line1, address.line2, address.landmark, address.city, address.pincode]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              {!address.isDefault && (
                <button
                  onClick={() => makeDefault(address._id)}
                  className="rounded-lg border border-gray-300 px-3 py-1 font-medium hover:border-eatly"
                >
                  Set default
                </button>
              )}
              <button
                onClick={() => startEdit(address)}
                className="rounded-lg border border-gray-300 px-3 py-1 font-medium hover:border-eatly"
              >
                Edit
              </button>
              <button
                onClick={() => handleDelete(address._id)}
                className="rounded-lg border border-red-200 px-3 py-1 font-medium text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-semibold">{editingId ? 'Edit address' : 'Add a new address'}</h2>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Label</span>
            <input
              type="text"
              value={form.label}
              onChange={(event) => setForm({ ...form, label: event.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Pincode</span>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={form.pincode}
              onChange={(event) => setForm({ ...form, pincode: event.target.value.replace(/\D/g, '') })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
              required
            />
          </label>
        </div>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">Address line 1</span>
          <input
            type="text"
            value={form.line1}
            onChange={(event) => setForm({ ...form, line1: event.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
            required
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Address line 2</span>
            <input
              type="text"
              value={form.line2}
              onChange={(event) => setForm({ ...form, line2: event.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Landmark</span>
            <input
              type="text"
              value={form.landmark}
              onChange={(event) => setForm({ ...form, landmark: event.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">City</span>
          <input
            type="text"
            value={form.city}
            onChange={(event) => setForm({ ...form, city: event.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
            required
          />
        </label>

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={useGps}
              disabled={gpsBusy}
              className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium hover:border-eatly disabled:opacity-60"
            >
              {gpsBusy ? 'Finding you...' : '📍 Use my current location'}
            </button>
            {deliveryLocation ? (
              <button
                type="button"
                onClick={useDeliveryLocation}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium hover:border-eatly"
              >
                Use selected delivery location
              </button>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-gray-500">
            The coordinates decide the delivery distance. Set them to where this address really is.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Latitude</span>
            <input
              type="text"
              value={form.lat}
              onChange={(event) => setForm({ ...form, lat: event.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Longitude</span>
            <input
              type="text"
              value={form.lng}
              onChange={(event) => setForm({ ...form, lng: event.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
              required
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-sm text-gray-700">
          <input
            type="checkbox"
            checked={form.isDefault}
            onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
          />
          Make this my default address
        </label>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-eatly px-4 py-2 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
          >
            {saving ? 'Saving...' : editingId ? 'Update address' : 'Add address'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-gray-300 px-4 py-2 font-medium"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
