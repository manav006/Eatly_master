import { Link } from 'react-router-dom';
import { useCurrentLocation } from '../store/locationStore.js';

export default function LocationBar() {
  const location = useCurrentLocation();
  const shortLabel = location.label.split(',').slice(0, 2).join(',');

  return (
    <div className="flex items-center gap-2 border-b border-gray-100 bg-white px-4 py-3">
      <span className="text-lg">📍</span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-gray-400">Delivery location</p>
        <p className="truncate text-sm font-semibold text-gray-900">{shortLabel}</p>
      </div>
      <Link to="/location" className="shrink-0 rounded-full border border-eatly px-3 py-1 text-xs font-semibold text-eatly">
        Change
      </Link>
    </div>
  );
}
