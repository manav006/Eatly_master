import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { demoLogin, fetchPublicConfig } from '../api/auth.js';
import { DEMO_ACCOUNTS } from '../lib/demoAccounts.js';
import { getMe } from '../api/users.js';
import { hasExtraArea } from '../lib/areas.js';
import { useAuthStore } from '../store/authStore.js';
import { apiErrorMessage } from '../lib/apiError.js';

// Demo account documentation. Visible only in development or demo mode -
// in a production build without DEMO_MODE the server reports demoMode:false
// and this page shows a "not available" message instead of the table.
export default function DemoPage() {
  const navigate = useNavigate();
  const { setSession, setUser } = useAuthStore();
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    fetchPublicConfig().then(setConfig).catch(() => setConfig({}));
  }, []);

  const visible = Boolean(config?.demoMode || import.meta.env.DEV);
  const demoOtp = config?.demoOtp || '123456';

  async function oneClick(persona) {
    setError('');
    setBusy(persona);
    try {
      const data = await demoLogin(persona);
      setSession(data);
      let user = data.user;
      try {
        user = await getMe();
        setUser(user);
      } catch {
        // Keep the capabilities returned by demo-login.
      }
      if (!user.acceptedTermsAt) {
        navigate('/login', { replace: true });
        return;
      }
      navigate(hasExtraArea(user) ? '/where' : '/', { replace: true });
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy('');
    }
  }

  if (!config) {
    return <p className="py-10 text-center text-gray-400">Loading...</p>;
  }

  if (!visible) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-xl font-bold">Demo accounts are not available here</h1>
        <p className="mt-2 text-sm text-gray-500">
          This Eatly deployment is not running in demo mode, so demo accounts are hidden.
        </p>
        <Link to="/" className="mt-4 inline-block font-semibold text-eatly underline">
          Back to browsing restaurants
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold">Eatly demo accounts</h1>
        <p className="mt-1 text-sm text-gray-500">
          Seeded accounts created by <code>npm run seed</code>. Log in with the phone number (or email)
          and OTP <span className="font-semibold text-gray-800">{demoOtp}</span>
          {config.demoMode ? ' — or use a one-click button below.' : '.'}
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white shadow-sm">
        <table className="min-w-[640px] w-full text-left text-sm">
          <thead className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-400">
            <tr>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">OTP</th>
              <th className="px-4 py-3">Note</th>
              {config.demoMode && <th className="px-4 py-3">Log in</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {DEMO_ACCOUNTS.map((account) => (
              <tr key={account.email}>
                <td className="px-4 py-3 font-medium">{account.label}</td>
                <td className="px-4 py-3">{account.name}</td>
                <td className="px-4 py-3 whitespace-nowrap">{account.phone}</td>
                <td className="px-4 py-3">{account.email}</td>
                <td className="px-4 py-3 font-semibold">{demoOtp}</td>
                <td className="px-4 py-3 text-gray-500">{account.note}</td>
                {config.demoMode && (
                  <td className="px-4 py-3">
                    {account.persona ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => oneClick(account.persona)}
                        className="rounded-lg bg-eatly px-3 py-1.5 text-xs font-bold text-white hover:bg-eatly-dark disabled:opacity-60"
                      >
                        {busy === account.persona ? 'Logging in...' : 'Log in'}
                      </button>
                    ) : (
                      <span className="text-xs text-gray-400">Use phone + OTP</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="rounded-2xl border border-gray-200 bg-white p-4 text-sm shadow-sm">
        <h2 className="font-bold text-gray-900">How the demo walkthrough works</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-gray-600">
          <li>
            Log in as a customer and use <span className="font-semibold">Register your restaurant</span>{' '}
            in the footer (or visit <span className="font-semibold">/partner</span>). Complete the wizard — the restaurant starts as{' '}
            <span className="font-semibold">pending</span>.
          </li>
          <li>
            Approvals are done by an <span className="font-semibold">admin</span> — there is no demo
            admin login. The server owner signs in with the real emailed code for the{' '}
            <span className="font-semibold">SUPER_ADMIN_EMAIL</span> account and approves under{' '}
            <span className="font-semibold">Admin → Restaurants</span>. The same applies to new delivery
            partners: <span className="font-semibold">Become a delivery partner</span> creates a pending
            rider profile that an admin approves under <span className="font-semibold">Admin → Riders</span>.
          </li>
          <li>
            Restaurant owners open{' '}
            <Link to="/restaurant" className="font-semibold text-eatly underline">/restaurant</Link> and
            riders{' '}
            <Link to="/rider" className="font-semibold text-eatly underline">/rider</Link>; everyone can
            return to the customer home from the header menu.
          </li>
        </ol>
      </section>
    </div>
  );
}
