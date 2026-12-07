import { useEffect } from 'react';
import { LineSkeleton } from '../Skeletons.jsx';
import { EmptyState, ErrorState } from '../States.jsx';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {subtitle ? <p className="mt-0.5 text-sm text-gray-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Card({ title, actions, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5 ${className}`}>
      {title || actions ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title ? <h2 className="text-base font-bold text-gray-900">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={`rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
            value === tab.value
              ? 'bg-eatly text-white'
              : 'border border-gray-200 bg-white text-gray-600 hover:border-eatly'
          }`}
        >
          {tab.label}
          {tab.count !== undefined ? (
            <span
              className={`ml-1.5 rounded-full px-1.5 text-[10px] ${
                value === tab.value ? 'bg-white/25' : 'bg-gray-100'
              }`}
            >
              {tab.count}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ meta, onPage }) {
  if (!meta || meta.pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-center gap-3 text-sm">
      <button
        disabled={meta.page <= 1}
        onClick={() => onPage(meta.page - 1)}
        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
      >
        Previous
      </button>
      <span className="text-gray-500">
        Page {meta.page} of {meta.pages} · {meta.total} total
      </span>
      <button
        disabled={meta.page >= meta.pages}
        onClick={() => onPage(meta.page + 1)}
        className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
      >
        Next
      </button>
    </div>
  );
}

export function Badge({ tone = 'gray', children }) {
  const tones = {
    gray: 'bg-gray-100 text-gray-600',
    green: 'bg-green-100 text-green-700',
    red: 'bg-red-100 text-red-700',
    amber: 'bg-amber-100 text-amber-700',
    blue: 'bg-blue-100 text-blue-700',
    purple: 'bg-purple-100 text-purple-700',
  };
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${tones[tone] || tones.gray}`}>
      {children}
    </span>
  );
}

export function Field({ label, hint, error, children }) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-gray-700">{label}</span>
      {children}
      {hint ? <span className="mt-0.5 block text-[11px] text-gray-400">{hint}</span> : null}
      {error ? <span className="mt-0.5 block text-[11px] text-red-600">{error}</span> : null}
    </label>
  );
}

export function AsyncSection({
  loading,
  error,
  onRetry,
  isEmpty = false,
  emptyTitle = 'Nothing here yet',
  emptyMessage,
  children,
}) {
  if (loading) {
    return (
      <div className="space-y-2">
        <LineSkeleton className="h-8 w-full rounded-lg" />
        <LineSkeleton className="h-8 w-full rounded-lg" />
        <LineSkeleton className="h-8 w-2/3 rounded-lg" />
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (isEmpty) return <EmptyState title={emptyTitle} message={emptyMessage} />;
  return children;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
  children,
}) {
  useEffect(() => {
    if (!open) return undefined;
    function onKey(event) {
      if (event.key === 'Escape' && !busy) onCancel();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        {message ? <p className="mt-1 text-sm text-gray-600">{message}</p> : null}
        {children ? <div className="mt-3">{children}</div> : null}
        <div className="mt-4 flex justify-end gap-2">
          <button
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={busy}
            className={`rounded-lg px-4 py-2 text-sm font-bold text-white disabled:opacity-50 ${
              tone === 'danger' ? 'bg-red-600 hover:bg-red-700' : 'bg-eatly hover:bg-eatly-dark'
            }`}
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// Money helpers for forms: display rupees, send integer paise.
export function toPaise(rupees) {
  const value = Number(rupees);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}

export function toRupees(paise) {
  return String(Number(paise || 0) / 100);
}

export function dateInputValue(date) {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function datetimeInputValue(date) {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${dateInputValue(date)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Today - N days as YYYY-MM-DD, for default report ranges.
export function daysAgo(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return dateInputValue(d);
}
