import { Link } from 'react-router-dom';
import { Clock, MapPin, Wallet } from 'lucide-react';
import { formatPaise } from '../lib/format.js';
import FavoriteButton from './FavoriteButton.jsx';
import FoodImage from './ui/FoodImage.jsx';
import RatingBadge from './ui/RatingBadge.jsx';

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
    offer,
  } = restaurant;

  return (
    <Link
      to={`/restaurants/${id}`}
      className="group block overflow-hidden rounded-card border border-ink-100 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-ink-100">
        <FoodImage src={coverUrl} alt={name} className="transition duration-300 group-hover:scale-[1.03]" />
        {!isOpen ? (
          <div className="absolute inset-0 flex items-center justify-center bg-ink-900/55">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-ink-800">
              Currently closed
            </span>
          </div>
        ) : null}
        {isVegOnly ? (
          <span className="absolute left-3 top-3 rounded-md bg-green-700 px-2 py-0.5 text-[11px] font-bold text-white shadow">
            PURE VEG
          </span>
        ) : null}
        {offer ? (
          <span className="absolute bottom-3 left-3 rounded-md bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white shadow">
            {offer}
          </span>
        ) : null}
        <FavoriteButton restaurantId={id} className="absolute right-3 top-3" />
      </div>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-base font-bold text-ink-900">{name}</h3>
          <RatingBadge rating={ratingAvg} />
        </div>
        <p className="mt-1 truncate text-sm text-ink-500">{(cuisines || []).join(', ')}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-ink-600">
          {etaMinutes != null ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
              {etaMinutes} min
            </span>
          ) : null}
          {showDistance && distanceKm != null ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
              {distanceKm} km
            </span>
          ) : null}
          {costForTwo ? (
            <span className="inline-flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />
              {formatPaise(costForTwo)} for two
            </span>
          ) : null}
          {ratingCount > 0 ? <span className="text-ink-400">{ratingCount} ratings</span> : null}
        </div>
      </div>
    </Link>
  );
}
