import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSettings, updateSettings } from '../../api/admin.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise } from '../../lib/format.js';
import { SETTING_GROUPS } from '../../lib/adminConstants.js';
import { PageHeader, Card, Field, AsyncSection, toPaise, toRupees } from '../../components/admin/AdminUI.jsx';

const UNIT_LABEL = { money: '₹', km: 'km', percent: '%', minutes: 'min', seconds: 'sec' };

function toDisplay(key, unit, value) {
  if (unit === 'money') return toRupees(value);
  return String(value ?? '');
}

function toServer(unit, text) {
  const value = Number(text);
  if (!Number.isFinite(value)) return NaN;
  if (unit === 'money') return toPaise(text);
  if (unit === 'km' || unit === 'percent') return value;
  return Math.round(value);
}

function displayValue(unit, value) {
  if (unit === 'money') return formatPaise(value);
  return `${value} ${UNIT_LABEL[unit]}`;
}

export default function AdminSettings() {
  const [original, setOriginal] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [changes, setChanges] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const settings = await getSettings();
      setOriginal(settings);
      const nextForm = {};
      for (const group of SETTING_GROUPS) {
        for (const field of group.fields) {
          nextForm[field.key] = toDisplay(field.key, field.unit, settings[field.key]);
        }
      }
      setForm(nextForm);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const dirty = useMemo(() => {
    if (!original) return [];
    return SETTING_GROUPS.flatMap((group) => group.fields).filter((field) => {
      const serverValue = toServer(field.unit, form[field.key]);
      return Number.isFinite(serverValue) && serverValue !== original[field.key];
    });
  }, [form, original]);

  async function save(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    setChanges(null);
    try {
      const patch = {};
      for (const field of dirty) patch[field.key] = toServer(field.unit, form[field.key]);
      if (Object.keys(patch).length === 0) {
        setError('Nothing changed yet.');
        return;
      }
      const updated = await updateSettings(patch);

      const summary = dirty.map((field) => ({
        key: field.key,
        label: field.label,
        unit: field.unit,
        from: original[field.key],
        to: updated[field.key],
      }));
      setOriginal(updated);
      setChanges(summary);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Settings"
        subtitle="Changes apply to the next quote, order and rider search. Existing orders keep their amounts."
      />

      {error ? <div className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}
      {changes ? (
        <div className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
          <p className="font-bold">Saved. What changed:</p>
          <ul className="mt-1 list-inside list-disc">
            {changes.map((change) => (
              <li key={change.key}>
                {change.label}: {displayValue(change.unit, change.from)} → {displayValue(change.unit, change.to)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <AsyncSection loading={loading} error={!original ? '' : ''} onRetry={load}>
        {original ? (
          <form onSubmit={save} className="space-y-4">
            {SETTING_GROUPS.map((group) => (
              <Card key={group.title} title={group.title}>
                <div className="grid gap-3 sm:grid-cols-2">
                  {group.fields.map((field) => (
                    <Field
                      key={field.key}
                      label={field.label}
                      hint={
                        field.unit === 'money'
                          ? 'In rupees - saved as paise'
                          : `In ${UNIT_LABEL[field.unit]}`
                      }
                    >
                      <div className="mt-1 flex items-center gap-2">
                        {field.unit === 'money' ? (
                          <span className="text-sm font-semibold text-gray-500">₹</span>
                        ) : null}
                        <input
                          type="number"
                          step={field.unit === 'money' ? '0.01' : 'any'}
                          min="0"
                          value={form[field.key] ?? ''}
                          onChange={(event) => setForm({ ...form, [field.key]: event.target.value })}
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />
                        {field.unit !== 'money' ? (
                          <span className="shrink-0 text-xs text-gray-500">{UNIT_LABEL[field.unit]}</span>
                        ) : null}
                      </div>
                    </Field>
                  ))}
                </div>
              </Card>
            ))}

            <div className="sticky bottom-3 flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow">
              <button
                type="submit"
                disabled={saving || dirty.length === 0}
                className="rounded-lg bg-eatly px-5 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {saving ? 'Saving…' : `Save ${dirty.length ? `(${dirty.length} changed)` : ''}`}
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm(
                    Object.fromEntries(
                      SETTING_GROUPS.flatMap((group) => group.fields).map((field) => [
                        field.key,
                        toDisplay(field.key, field.unit, original[field.key]),
                      ])
                    )
                  )
                }
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600"
              >
                Reset
              </button>
              {dirty.length ? (
                <span className="text-xs text-gray-500">
                  Changed: {dirty.map((field) => field.label).join(', ')}
                </span>
              ) : null}
            </div>
          </form>
        ) : null}
      </AsyncSection>
    </div>
  );
}
