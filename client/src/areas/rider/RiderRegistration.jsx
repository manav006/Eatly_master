import { useState } from 'react';
import { registerRider, submitRiderKyc } from '../../api/rider.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import DocumentUpload from '../../components/DocumentUpload.jsx';

const VEHICLE_TYPES = [
  { value: 'bike', label: 'Bike' },
  { value: 'scooter', label: 'Scooter' },
  { value: 'cycle', label: 'Cycle' },
  { value: 'car', label: 'Car' },
];

const KYC_DOCUMENTS = [
  { type: 'selfie', label: 'Your photo (selfie)', required: true },
  { type: 'licence', label: 'Driving licence', required: true },
  { type: 'vehicle_rc', label: 'Vehicle RC', required: true },
  { type: 'id_proof', label: 'ID proof (Aadhaar / PAN)', required: true },
];

export default function RiderRegistration({ profile, onDone }) {
  const needsProfile = !profile;
  const [step, setStep] = useState(needsProfile ? 'details' : 'documents');
  const [details, setDetails] = useState({
    vehicleType: profile?.vehicleType || 'bike',
    vehicleNo: profile?.vehicleNo || '',
    licenseNo: profile?.licenseNo || '',
  });
  const [documents, setDocuments] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function saveDetails(event) {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await registerRider(details);
      setStep('documents');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function saveDocuments(event) {
    event.preventDefault();
    setError('');
    const missing = KYC_DOCUMENTS.filter((doc) => doc.required && !documents[doc.type]);
    if (missing.length) {
      setError(`Please upload: ${missing.map((doc) => doc.label).join(', ')}`);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        documents: Object.entries(documents).map(([type, value]) => ({ type, ...value })),
      };
      await submitRiderKyc(payload);
      onDone();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div>
        <h1 className="text-2xl font-bold">
          {needsProfile ? 'Become a delivery partner' : 'Resubmit your documents'}
        </h1>
        <p className="text-sm text-gray-500">
          {profile?.rejectReason ? `Admin note: ${profile.rejectReason}` : 'Deliver Eatly orders on your own vehicle.'}
        </p>
      </div>

      <div className="flex items-center gap-2 text-xs font-semibold">
        <span className={step === 'details' ? 'text-eatly' : 'text-gray-400'}>1. Vehicle</span>
        <span className="text-gray-300">→</span>
        <span className={step === 'documents' ? 'text-eatly' : 'text-gray-400'}>2. Documents</span>
      </div>

      {error ? (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      {step === 'details' ? (
        <form onSubmit={saveDetails} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Vehicle type</span>
            <select
              value={details.vehicleType}
              onChange={(event) => setDetails({ ...details, vehicleType: event.target.value })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"
            >
              {VEHICLE_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Vehicle number</span>
            <input
              value={details.vehicleNo}
              onChange={(event) => setDetails({ ...details, vehicleNo: event.target.value.toUpperCase() })}
              placeholder="GJ-06-AB-1234"
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">Driving licence number</span>
            <input
              value={details.licenseNo}
              onChange={(event) => setDetails({ ...details, licenseNo: event.target.value.toUpperCase() })}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2.5"
              required
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Continue to documents'}
          </button>
        </form>
      ) : (
        <form onSubmit={saveDocuments} className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5">
          {KYC_DOCUMENTS.map((doc) => (
            <DocumentUpload
              key={doc.type}
              label={doc.label}
              required={doc.required}
              value={documents[doc.type]}
              onChange={(value) => setDocuments((current) => ({ ...current, [doc.type]: value }))}
            />
          ))}
          <p className="text-xs text-gray-500">
            Documents are stored privately. Only the Eatly admin team can open them.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white disabled:opacity-60"
          >
            {saving ? 'Submitting...' : 'Submit for approval'}
          </button>
        </form>
      )}
    </div>
  );
}
