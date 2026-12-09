import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getRiderMe } from '../../api/rider.js';
import { getMe } from '../../api/users.js';
import { useAuthStore } from '../../store/authStore.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import RiderRegistration from './RiderRegistration.jsx';
import RiderApprovalStatus from './RiderApprovalStatus.jsx';
import RiderDashboard from './RiderDashboard.jsx';
import RiderEarnings from './RiderEarnings.jsx';
import RiderHistory from './RiderHistory.jsx';

export default function RiderHome() {
  const { pathname } = useLocation();
  const [profile, setProfile] = useState(undefined);
  const [resubmitting, setResubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const setUser = useAuthStore((state) => state.setUser);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await getRiderMe();
      setProfile(data);
      // Refresh capabilities so the rider area appears without re-login.
      getMe().then(setUser).catch(() => {});
    } catch (err) {
      if (err?.response?.status === 404) {
        setProfile(null);
      } else {
        setError(apiErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <p className="py-10 text-center text-gray-400">Loading your rider profile...</p>;
  }

  if (error) {
    return (
      <div className="mx-auto max-w-lg rounded-lg bg-red-50 px-4 py-3 text-red-700">
        {error}
        <button onClick={load} className="ml-3 underline">
          Retry
        </button>
      </div>
    );
  }

  if (!profile || resubmitting) {
    return (
      <RiderRegistration
        profile={resubmitting ? profile : null}
        onDone={async () => {
          setResubmitting(false);
          await load();
        }}
      />
    );
  }

  if (profile.kycStatus === 'approved') {
    if (pathname.startsWith('/rider/earnings')) return <RiderEarnings />;
    if (pathname.startsWith('/rider/history')) return <RiderHistory />;
    return <RiderDashboard profile={profile} onRefresh={load} />;
  }

  return (
    <RiderApprovalStatus
      profile={profile}
      onResubmit={() => setResubmitting(true)}
    />
  );
}
