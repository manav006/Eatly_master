import { Link } from 'react-router-dom';
import { formatPaise } from '../lib/format.js';
import FavoriteButton from './FavoriteButton.jsx';

export default function RestaurantCard({ restaurant, showDistance = true }) {
  const {
    id,
    name,
    cuisines,
    coverUrl,
    ratingAvg,
    ratingCount,
    etaMinutes,
    distanceKm,
    costForTwo,
    isVegOnly,
    isOpen,
  } = restaurant;

  return (
    <Link
      to={`/restaurants/${id}`}
      className="block overflow-hidden rounded-xl bg-white shadow-sm transition hover:shadow-md"
    >
      <div className="relative h-36 w-full bg-gray-200">
        {coverUrl ? (
          <img src={coverUrl} alt={name} className="h-full w-full object-cover" loading="lazy" />
        ) : null}
        {!isOpen ? (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-gray-800">
              Currently closed
            </span>
          </div>
        ) : null}
        {isVegOnly ? (
          <span className="absolute left-2 top-2 rounded bg-green-600 px-2 py-0.5 text-[11px] font-bold text-white">
            PURE VEG
          </span>
        ) : null}
        <FavoriteButton restaurantId={id} className="absolute right-2 top-2" />
      </div>

      <div className="p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-base font-semibold text-gray-900">{name}</h3>
          {ratingAvg > 0 ? (
            <span className="flex shrink-0 items-center gap-1 rounded bg-green-600 px-1.5 py-0.5 text-xs font-bold text-white">
              ★ {ratingAvg.toFixed(1)}
            </span>
          ) : null}
        </div>
        <p className="mt-1 truncate text-sm text-gray-500">{(cuisines || []).join(', ')}</p>
        <div className="mt-2 flex items-center gap-3 text-xs text-gray-600">
          {etaMinutes != null ? <span>{etaMinutes} min</span> : null}
          {showDistance && distanceKm != null ? <span>{distanceKm} km</span> : null}
          {costForTwo ? <span>{formatPaise(costForTwo)} for two</span> : null}
          {ratingCount > 0 ? <span className="ml-auto text-gray-400">{ratingCount} ratings</span> : null}
        </div>
      </div>
    </Link>
  );
}
