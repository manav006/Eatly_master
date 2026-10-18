import { useState } from 'react';
import { registerRestaurant, updateMyRestaurant, attachDocuments } from '../../api/restaurant.js';
import { DOCUMENT_TYPES } from '../../lib/constants.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { rupeesToPaise, paiseToRupees } from '../../lib/format.js';
import ImageUpload from '../../components/ImageUpload.jsx';
import DocumentUpload from '../../components/DocumentUpload.jsx';

const STEPS = ['Details', 'Address', 'Documents', 'Review'];

function initialForm(restaurant) {
  return {
    name: restaurant?.name || '',
    description: restaurant?.description || '',
    phone: restaurant?.phone || '',
    email: restaurant?.email || '',
    cuisines: (restaurant?.cuisines || []).join(', '),
    costForTwo: restaurant ? paiseToRupees(restaurant.costForTwo) : '',
    isVegOnly: restaurant?.isVegOnly || false,
    logoUrl: restaurant?.logoUrl || '',
    coverUrl: restaurant?.coverUrl || '',
    line1: restaurant?.address?.line1 || '',
    city: restaurant?.address?.city || 'Vadodara',
    pincode: restaurant?.address?.pincode || '',
    lat: restaurant?.location?.coordinates?.[1] ? String(restaurant.location.coordinates[1]) : '22.3072',
    lng: restaurant?.location?.coordinates?.[0] ? String(restaurant.location.coordinates[0]) : '73.1812',
  };
}

function initialDocs(restaurant) {
  const map = {};
  for (const doc of restaurant?.documents || []) {
    map[doc.type] = { number: doc.number || '', publicId: '', format: '', hasFile: doc.hasFile };
  }
  return map;
}

export default function RegistrationWizard({ restaurant = null, onDone }) {
  const editing = Boolean(restaurant);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(initialForm(restaurant));
  const [docs, setDocs] = useState(initialDocs(restaurant));
  const [bank, setBank] = useState({
    holderName: restaurant?.bank?.holderName || '',
    accountNo: '',
    ifsc: restaurant?.bank?.ifsc || '',
    upiId: restaurant?.bank?.upiId || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function set(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function setDoc(type, patch) {
    setDocs((prev) => ({ ...prev, [type]: { ...prev[type], ...patch } }));
  }

  function useMyLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      set('lat', String(pos.coords.latitude));
      set('lng', String(pos.coords.longitude));
    });
  }

  function buildPayload() {
    return {
      name: form.name,
      description: form.description,
      phone: form.phone,
      email: form.email,
      address: { line1: form.line1, city: form.city, pincode: form.pincode },
      location: [Number(form.lng), Number(form.lat)],
      cuisines: form.cuisines,
      costForTwo: rupeesToPaise(form.costForTwo),
      isVegOnly: form.isVegOnly,
      logoUrl: form.logoUrl,
      coverUrl: form.coverUrl,
    };
  }

  function buildDocumentsPayload() {
    const documentsList = DOCUMENT_TYPES.map((docType) => {
      const entry = docs[docType.value] || {};
      return {
        type: docType.value,
        number: entry.number || '',
        publicId: entry.publicId || undefined,
        format: entry.format || undefined,
      };
    }).filter((doc) => doc.number || doc.publicId || docs[doc.type]?.hasFile);

    const bankPayload = bank.accountNo
      ? {
          holderName: bank.holderName,
          accountNo: bank.accountNo,
          ifsc: bank.ifsc,
          upiId: bank.upiId,
        }
      : undefined;

    return { documents: documentsList, bank: bankPayload };
  }

  async function handleSubmit() {
    setError('');
    setSubmitting(true);
    try {
      if (editing) {
        await updateMyRestaurant(buildPayload());
      } else {
        await registerRestaurant(buildPayload());
      }

      const docPayload = buildDocumentsPayload();
      const hasFssai = docPayload.documents.some((doc) => doc.type === 'fssai');
      if (hasFssai) {
        await attachDocuments(docPayload);
      }

      onDone?.();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold sm:text-2xl">
          {editing ? 'Edit restaurant details' : 'Register your restaurant'}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          {editing
            ? 'Update your details and resubmit. Saving a rejected restaurant sends it back for review.'
            : 'Four quick steps. An admin reviews your details before you can go live.'}
        </p>

        <ol className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={`rounded-full px-3 py-1 ${
                index === step ? 'bg-eatly text-white' : 'bg-gray-100 text-gray-500'
              }`}
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>

        {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

        {step === 0 && (
          <div className="mt-5 space-y-3">
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Restaurant name</span>
              <input
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                required
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Description</span>
              <textarea
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                rows={2}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Phone</span>
                <input
                  value={form.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Email</span>
                <input
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Cuisines (comma separated)</span>
              <input
                value={form.cuisines}
                onChange={(e) => set('cuisines', e.target.value)}
                placeholder="North Indian, Chinese"
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Cost for two (₹)</span>
              <input
                value={form.costForTwo}
                onChange={(e) => set('costForTwo', e.target.value)}
                inputMode="numeric"
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={form.isVegOnly}
                onChange={(e) => set('isVegOnly', e.target.checked)}
              />
              Pure vegetarian restaurant
            </label>
            <ImageUpload label="Logo" value={form.logoUrl} onChange={(url) => set('logoUrl', url)} />
            <ImageUpload label="Cover photo" value={form.coverUrl} onChange={(url) => set('coverUrl', url)} />
          </div>
        )}

        {step === 1 && (
          <div className="mt-5 space-y-3">
            <label className="block">
              <span className="text-sm font-medium text-gray-700">Address line</span>
              <input
                value={form.line1}
                onChange={(e) => set('line1', e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">City</span>
                <input
                  value={form.city}
                  onChange={(e) => set('city', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Pincode</span>
                <input
                  value={form.pincode}
                  onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))}
                  maxLength={6}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Latitude</span>
                <input
                  value={form.lat}
                  onChange={(e) => set('lat', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-sm font-medium text-gray-700">Longitude</span>
                <input
                  value={form.lng}
                  onChange={(e) => set('lng', e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={useMyLocation}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium hover:border-eatly"
            >
              Use my current location
            </button>
            <p className="rounded-lg bg-gray-50 p-3 text-xs text-gray-500">
              This is your map pin: [{form.lng}, {form.lat}] (longitude, latitude).
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="mt-5 space-y-3">
            <p className="text-sm text-gray-500">
              FSSAI is required. Documents are stored privately and are never shown as public links.
            </p>
            {DOCUMENT_TYPES.map((docType) => (
              <div key={docType.value} className="space-y-2">
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">
                    {docType.label} number {docType.required && <span className="text-red-500">*</span>}
                  </span>
                  <input
                    value={docs[docType.value]?.number || ''}
                    onChange={(e) => setDoc(docType.value, { number: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-eatly focus:outline-none"
                  />
                </label>
                <DocumentUpload
                  label={`${docType.label} file`}
                  required={docType.required}
                  value={docs[docType.value]?.publicId}
                  format={docs[docType.value]?.format}
                  onChange={(result) => setDoc(docType.value, result)}
                />
              </div>
            ))}

            <div className="rounded-lg border border-gray-200 p-3">
              <h3 className="text-sm font-semibold text-gray-700">Bank account (for payouts)</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <input
                  placeholder="Account holder name"
                  value={bank.holderName}
                  onChange={(e) => setBank({ ...bank, holderName: e.target.value })}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
                />
                <input
                  placeholder="Account number"
                  value={bank.accountNo}
                  onChange={(e) => setBank({ ...bank, accountNo: e.target.value })}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
                />
                <input
                  placeholder="IFSC (e.g. SBIN0001234)"
                  value={bank.ifsc}
                  onChange={(e) => setBank({ ...bank, ifsc: e.target.value.toUpperCase() })}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
                />
                <input
                  placeholder="UPI ID (optional)"
                  value={bank.upiId}
                  onChange={(e) => setBank({ ...bank, upiId: e.target.value })}
                  className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-eatly focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-5 space-y-3 text-sm">
            <div className="rounded-lg bg-gray-50 p-4">
              <p className="font-semibold text-gray-800">{form.name || '(no name)'}</p>
              <p className="text-gray-600">
                {form.line1}, {form.city} {form.pincode}
              </p>
              <p className="text-gray-600">Cuisines: {form.cuisines || '—'}</p>
              <p className="text-gray-600">Cost for two: ₹{form.costForTwo || 0}</p>
              <p className="text-gray-600">
                Pin: [{form.lng}, {form.lat}]
              </p>
              <p className="mt-2 text-gray-600">
                FSSAI: {docs.fssai?.number || (docs.fssai?.publicId ? 'file attached' : '—')}
              </p>
            </div>
            <p className="text-gray-500">
              {editing
                ? 'Saving will send your restaurant back for admin review.'
                : 'After submitting, your restaurant status becomes pending until an admin approves it.'}
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium disabled:opacity-40"
          >
            Back
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white hover:bg-eatly-dark"
            >
              Next
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmit}
              className="rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : editing ? 'Save and resubmit' : 'Submit for review'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
