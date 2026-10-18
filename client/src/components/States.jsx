import { Link } from 'react-router-dom';

export function EmptyState({ title, message, actionLabel, actionTo }) {
  return (
    <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-100 text-2xl">
        🍽️
      </div>
      <h3 className="text-base font-semibold text-gray-800">{title}</h3>
      {message ? <p className="mt-1 text-sm text-gray-500">{message}</p> : null}
      {actionLabel && actionTo ? (
        <Link
          to={actionTo}
          className="mt-4 inline-block rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
      <h3 className="text-base font-semibold text-red-700">Something went wrong</h3>
      <p className="mt-1 text-sm text-red-600">{message || 'Please try again.'}</p>
      {onRetry ? (
        <button
          onClick={onRetry}
          className="mt-4 rounded-lg bg-eatly px-4 py-2 text-sm font-semibold text-white"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}
