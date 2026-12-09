import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import {
  updateMe,
  requestAccountDeletion,
  requestIdentifierOtp,
  verifyIdentifierOtp,
} from '../../api/users.js';
import { logout as logoutApi } from '../../api/auth.js';
import { disconnectSocket } from '../../lib/socket.js';
import { apiErrorMessage } from '../../lib/apiError.js';

const RESEND_SECONDS = 60;

// Add (or change) a login identifier. The new phone/email is only saved
// after its OTP is verified - the server enforces this and uniqueness.
function IdentifierCard({ kind, currentValue, onSaved }) {
  const isPhone = kind === 'phone';
  const [editing, setEditing] = useState(!currentValue);
  const [value, setValue] = useState('');
  const [otp, setOtp] = useState('');
  const [stage, setStage] = useState('idle');
  const [devOtp, setDevOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!currentValue) setEditing(true);
  }, [currentValue]);

  useEffect(() => {
    if (stage !== 'otp' || resendIn <= 0) return undefined;
    const timer = setTimeout(() => setResendIn((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [stage, resendIn]);

  async function sendCode() {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const data = await requestIdentifierOtp({ [kind]: value });
      if (data.phone) setValue(data.phone);
      if (data.email) setValue(data.email);
      setDevOtp(data.devOtp || '');
      setOtp('');
      setResendIn(RESEND_SECONDS);
      setStage('otp');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setError('');
    setBusy(true);
    try {
      const updated = await verifyIdentifierOtp({ [kind]: value, otp });
      onSaved(updated);
      setMessage(`${isPhone ? 'Phone number' : 'Email'} saved. You can now log in with it.`);
      setStage('idle');
      setEditing(false);
      setValue('');
      setOtp('');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6">
      <h2 className="font-semibold">
        {isPhone ? 'Phone number' : 'Email address'}
      </h2>
      {currentValue ? (
        <p className="mt-1 text-sm text-gray-600">
          Current: <span className="font-medium text-gray-900">{currentValue}</span>
        </p>
      ) : (
        <p className="mt-1 text-sm text-gray-500">Not added yet.</p>
      )}

      {message && <p className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{message}</p>}
      {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {!editing ? (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="mt-3 text-sm font-semibold text-eatly underline"
        >
          Change {isPhone ? 'phone number' : 'email'}
        </button>
      ) : stage === 'idle' ? (
        <div className="mt-3 space-y-3">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">
              {currentValue ? 'New ' : 'Add '}{isPhone ? 'mobile number' : 'email address'}
            </span>
            <input
              type={isPhone ? 'tel' : 'email'}
              inputMode={isPhone ? 'numeric' : 'email'}
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder={isPhone ? '9000000002' : 'you@example.com'}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-3 focus:border-eatly focus:outline-none"
            />
          </label>
          <button
            type="button"
            disabled={busy || !value}
            onClick={sendCode}
            className="rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
          >
            {busy ? 'Sending...' : `Send code to ${isPhone ? 'phone' : 'email'}`}
          </button>
          {currentValue && (
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="ml-3 text-sm font-medium text-gray-500 underline"
            >
              Cancel
            </button>
          )}
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-gray-600">
            Enter the 6-digit code sent to <span className="font-medium text-gray-900">{value}</span>
            {isPhone ? '.' : ' (check your spam folder if you do not see it).'}
          </p>
          {devOtp && (
            <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
              Development/demo mode: your OTP is <span className="font-semibold">{devOtp}</span>.
            </p>
          )}
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={otp}
            onChange={(event) => setOtp(event.target.value.replace(/\D/g, ''))}
            placeholder="123456"
            className="w-full rounded-lg border border-gray-300 px-3 py-3 text-center text-lg tracking-[0.4em] focus:border-eatly focus:outline-none"
          />
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={busy || otp.length !== 6}
              onClick={verify}
              className="rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
            >
              {busy ? 'Verifying...' : 'Verify and save'}
            </button>
            <button
              type="button"
              disabled={busy || resendIn > 0}
              onClick={sendCode}
              className="text-sm font-semibold text-eatly disabled:text-gray-400"
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user, setUser, refreshToken, clearSession } = useAuthStore();
  const [form, setForm] = useState({ name: '', avatarUrl: '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        avatarUrl: user.avatarUrl || '',
      });
    }
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const updated = await updateMe({ name: form.name, avatarUrl: form.avatarUrl });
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
          <dt className="text-gray-500">Account</dt>
          <dd className="col-span-2 font-medium">
            {/* Everyone is a customer first; capabilities and the admin
                flag are shown alongside. */}
            {`Customer${
              user?.capabilities?.isAdmin
                ? user.capabilities.isSuperAdmin
                  ? ' · Super admin'
                  : ' · Admin'
                : ''
            }${
              user?.capabilities?.restaurant
                ? ` · Restaurant: ${user.capabilities.restaurant.name || 'yours'} (${user.capabilities.restaurant.status || ''})`
                : ''
            }${
              user?.capabilities?.rider
                ? ` · Rider (${user.capabilities.rider.status || ''})`
                : ''
            }`}
          </dd>
        </dl>
        <p className="mt-3 text-sm">
          <Link to="/" className="font-semibold text-eatly underline">
            Switch to customer view
          </Link>
        </p>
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
        <p className="text-[11px] text-gray-400">
          Phone and email are login details, so changing them needs an OTP (cards below).
        </p>
      </form>

      <IdentifierCard kind="phone" currentValue={user?.phone || ''} onSaved={setUser} />
      <IdentifierCard kind="email" currentValue={user?.email || ''} onSaved={setUser} />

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
          <li><Link to="/demo" className="underline">Demo accounts</Link></li>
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
          Log out to sign in with another phone number or email (for example a restaurant owner).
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
