import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore.js';
import { updateMe } from '../../api/users.js';
import { apiErrorMessage } from '../../lib/apiError.js';

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const [form, setForm] = useState({ name: '', email: '', avatarUrl: '' });
  const [status, setStatus] = useState({ type: '', message: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({ name: user.name || '', email: user.email || '', avatarUrl: user.avatarUrl || '' });
    }
  }, [user]);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setStatus({ type: '', message: '' });
    try {
      const updated = await updateMe(form);
      setUser(updated);
      setStatus({ type: 'success', message: 'Profile saved.' });
    } catch (error) {
      setStatus({ type: 'error', message: apiErrorMessage(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="rounded-2xl border border-gray-200 bg-white p-6">
        <h1 className="text-2xl font-bold">Your profile</h1>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
          <dt className="text-gray-500">Phone</dt>
          <dd className="col-span-2 font-medium">{user?.phone}</dd>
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
    </div>
  );
}
