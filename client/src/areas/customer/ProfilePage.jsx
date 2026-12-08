import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import { updateMe, requestAccountDeletion } from '../../api/users.js';
import { logout as logoutApi } from '../../api/auth.js';
import { disconnectSocket } from '../../lib/socket.js';
import { apiErrorMessage } from '../../lib/apiError.js';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, setUser, refreshToken, clearSession } = useAuthStore();
  const [form, setForm] = useState({ name: '', email: '', phone: '', avatarUrl: '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        avatarUrl: user.avatarUrl || '',
      });
    }
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const payload = {
        name: form.name,
        email: form.email,
        avatarUrl: form.avatarUrl,
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      };
      const updated = await updateMe(payload);
      setUser(updated);
      setStatus({ type: 'success', message: 'Profile saved.' });
    } catch (error) {
      setStatus({ type: 'error', message: apiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      if (refreshToken) await logoutApi(refreshToken);
    } catch {
      // Even if the server call fails, clear the local session.
    } finally {
      clearSession();
      disconnectSocket();
      setLoggingOut(false);
      navigate('/login', { replace: true });
    }
  }

  async function handleDeleteRequest() {
    const confirmed = window.confirm(
      'Request deletion of your Eatly account? Support will contact you. Orders required for tax records may be kept.'
    );
    if (!confirmed) return;
    setDeleteBusy(true);
    setDeleteStatus('');
    try {
      const result = await requestAccountDeletion();
      setUser({ ...user, deleteRequestedAt: result.requestedAt });
      setDeleteStatus(
        `Request received on ${new Date(result.requestedAt).toLocaleDateString('en-IN')}. Our team will contact you.`
      );
    } catch (error) {
      setDeleteStatus(error?.response?.data?.error?.message || 'Could not send the request. Please try again.');
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <h1 className="text-2xl font-bold">Your profile</h1>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <dt className="text-gray-500">Phone</dt>
          <dd className="col-span-2 font-medium">{user?.phone || 'Not added'}</dd>
          <dt className="text-gray-500">Email</dt>
          <dd className="col-span-2 font-medium">{user?.email || 'Not added'}</dd>
          <dt className="text-gray-500">Role</dt>
          <dd className="col-span-2 font-medium">{user?.role}</dd>
        </dl>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-gray-200 bg-white p-6">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Name</span>
          <input
            type="text"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 focus:border-eatly focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Email</span>
          <input
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 focus:border-eatly focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Phone number (optional)</span>
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            value={form.phone}
            onChange={(event) => setForm({ ...form, phone: event.target.value })}
            placeholder="9000000002"
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 focus:border-eatly focus:outline-none"
          />
          <span className="mt-0.5 block text-[11px] text-gray-400">
            Add a phone number to also log in by SMS later.
          </span>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Avatar URL</span>
          <input
            type="url"
            value={form.avatarUrl}
            onChange={(event) => setForm({ ...form, avatarUrl: event.target.value })}
            placeholder="https://..."
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 focus:border-eatly focus:outline-none"
          />
        </label>

        {status.message && (
          <p
            className={`rounded-lg px-3 py-2 text-sm ${
              status.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
            }`}
          >
            {status.message}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-lg bg-eatly px-4 py-3 font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save profile'}
        </button>
      </form>

      <Link to="/addresses" className="block rounded-2xl border border-gray-200 bg-white p-6 hover:border-eatly">
        <h2 className="font-semibold">Saved addresses</h2>
        <p className="text-sm text-gray-500">Add and manage your delivery addresses.</p>
      </Link>

      <Link to="/favorites" className="block rounded-2xl border border-gray-200 bg-white p-6 hover:border-eatly">
        <h2 className="font-semibold">Favourites</h2>
        <p className="text-sm text-gray-500">Restaurants you saved with the heart button.</p>
      </Link>

      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="font-semibold">Legal &amp; help</h2>
        <ul className="mt-2 space-y-1 text-sm text-eatly">
          <li><Link to="/legal/terms" className="underline">Terms of Use</Link></li>
          <li><Link to="/legal/privacy" className="underline">Privacy Policy</Link></li>
          <li><Link to="/legal/refunds" className="underline">Cancellation and Refunds</Link></li>
          <li><Link to="/contact" className="underline">Contact &amp; support</Link></li>
          <li><Link to="/how-it-works" className="underline">How Eatly works</Link></li>
        </ul>
      </div>

      <div className="rounded-2xl border border-red-200 bg-white p-6">
        <h2 className="font-semibold text-red-700">Delete my account</h2>
        <p className="mt-1 text-sm text-gray-500">
          Send a deletion request. An admin reviews it first because some order records must be
          kept for tax and legal reasons.
        </p>
        {user?.deleteRequestedAt ? (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            A deletion request was sent on{' '}
            {new Date(user.deleteRequestedAt).toLocaleDateString('en-IN')}.
          </p>
        ) : null}
        {deleteStatus ? (
          <p className="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">{deleteStatus}</p>
        ) : null}
        <button
          onClick={handleDeleteRequest}
          disabled={deleteBusy || Boolean(user?.deleteRequestedAt)}
          className="mt-3 w-full rounded-lg border border-red-300 px-4 py-3 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          {deleteBusy ? 'Sending request...' : 'Request account deletion'}
        </button>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="font-semibold">Switch account</h2>
        <p className="mt-1 text-sm text-gray-500">
          Log out to sign in with another phone number (for example a restaurant owner).
        </p>
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="mt-3 w-full rounded-lg border border-red-300 px-4 py-3 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
        >
          {loggingOut ? 'Logging out...' : 'Log out'}
        </button>
      </div>
    </div>
  );
}
