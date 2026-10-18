import { useState } from 'react';
import { updateHours } from '../../api/restaurant.js';
import { WEEKDAYS, defaultHours } from '../../lib/constants.js';
import { apiErrorMessage } from '../../lib/apiError.js';

function normalize(hours) {
  const map = new Map((hours || []).map((entry) => [entry.day, entry]));
  return WEEKDAYS.map(
    (day) => map.get(day) || { day, open: '09:00', close: '22:00', isClosed: false }
  );
}

export default function HoursEditor({ initialHours }) {
  const [hours, setHours] = useState(() => (initialHours?.length ? normalize(initialHours) : defaultHours()));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function update(day, patch) {
    setHours((prev) => prev.map((entry) => (entry.day === day ? { ...entry, ...patch } : entry)));
  }

  async function handleSave() {
    setError('');
    setMessage('');
    setSaving(true);
    try {
      await updateHours(hours);
      setMessage('Opening hours saved.');
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold">Opening hours</h2>
      <p className="mt-1 text-sm text-gray-500">Set your weekly timings. Tick "Closed" for a day off.</p>

      {message && <div className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{message}</div>}
      {error && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      <div className="mt-4 space-y-2">
        {hours.map((entry) => (
          <div key={entry.day} className="flex flex-wrap items-center gap-3 text-sm">
            <span className="w-24 font-medium capitalize text-gray-700">{entry.day}</span>
            <input
              type="time"
              value={entry.open}
              disabled={entry.isClosed}
              onChange={(e) => update(entry.day, { open: e.target.value })}
              className="rounded-lg border border-gray-300 px-2 py-1 disabled:opacity-40"
            />
            <span className="text-gray-400">to</span>
            <input
              type="time"
              value={entry.close}
              disabled={entry.isClosed}
              onChange={(e) => update(entry.day, { close: e.target.value })}
              className="rounded-lg border border-gray-300 px-2 py-1 disabled:opacity-40"
            />
            <label className="flex items-center gap-1 text-gray-600">
              <input
                type="checkbox"
                checked={entry.isClosed}
                onChange={(e) => update(entry.day, { isClosed: e.target.checked })}
              />
              Closed
            </label>
          </div>
        ))}
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="mt-4 rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white hover:bg-eatly-dark disabled:opacity-60"
      >
        {saving ? 'Saving...' : 'Save hours'}
      </button>
    </section>
  );
}
