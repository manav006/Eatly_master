const VIEWS = {
  pending: {
    icon: '⏳',
    title: 'Waiting for approval',
    message:
      'Our team is checking your documents. This usually takes a short while. You will be able to go online once approved.',
    tone: 'bg-amber-50 text-amber-800',
  },
  rejected: {
    icon: '✋',
    title: 'Documents need another look',
    message: 'Please read the reason below, fix it and resubmit.',
    tone: 'bg-red-50 text-red-700',
  },
  blocked: {
    icon: '🚫',
    title: 'Account blocked',
    message: 'Your delivery partner account is blocked. Contact Eatly support for help.',
    tone: 'bg-gray-200 text-gray-700',
  },
};

export default function RiderApprovalStatus({ profile, onResubmit }) {
  const view = VIEWS[profile.kycStatus] || VIEWS.pending;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className={`rounded-2xl p-6 ${view.tone}`}>
        <div className="text-4xl">{view.icon}</div>
        <h1 className="mt-3 text-xl font-bold">{view.title}</h1>
        <p className="mt-1 text-sm">{view.message}</p>
        {profile.kycStatus === 'rejected' && profile.rejectReason ? (
          <p className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-sm font-medium">
            Reason: {profile.rejectReason}
          </p>
        ) : null}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 text-sm">
        <h2 className="font-semibold">Your profile</h2>
        <dl className="mt-2 grid grid-cols-3 gap-2 text-gray-600">
          <dt>Vehicle</dt>
          <dd className="col-span-2 font-medium text-gray-900">
            {profile.vehicleType} · {profile.vehicleNo}
          </dd>
          <dt>Licence</dt>
          <dd className="col-span-2 font-medium text-gray-900">{profile.licenseNo}</dd>
          <dt>Documents</dt>
          <dd className="col-span-2 font-medium text-gray-900">{profile.kycDocs.length} uploaded</dd>
        </dl>
      </div>

      {profile.kycStatus === 'rejected' ? (
        <button
          onClick={onResubmit}
          className="w-full rounded-xl bg-eatly px-4 py-3 text-sm font-bold text-white"
        >
          Edit and resubmit documents
        </button>
      ) : null}
    </div>
  );
}
