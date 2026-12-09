import { useEffect, useState } from 'react';

// The axios client fires these events when a request has no response at all
// (server down, no internet). Cached pages keep working; this banner explains
// why fresh data is missing and offers a retry.
export default function NetworkBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const onError = () => setOffline(true);
    const onOk = () => setOffline(false);
    window.addEventListener('eatly:network-error', onError);
    window.addEventListener('eatly:network-ok', onOk);
    return () => {
      window.removeEventListener('eatly:network-error', onError);
      window.removeEventListener('eatly:network-ok', onOk);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="alert"
      className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-amber-500 px-4 py-2 text-sm font-semibold text-white print:hidden"
    >
      <span>
        Can’t reach the Eatly server — if it was just started, give it a few seconds to wake up,
        then retry. Check your internet connection too.
      </span>
      <button
        onClick={() => window.location.reload()}
        className="shrink-0 rounded bg-white/20 px-3 py-1 text-xs font-bold"
      >
        Retry
      </button>
    </div>
  );
}
