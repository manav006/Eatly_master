import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchSearch } from '../../api/discovery.js';
import { useCurrentLocation } from '../../store/locationStore.js';
import { useDebouncedValue } from '../../lib/hooks.js';
import LocationBar from '../../components/LocationBar.jsx';
import LocationRequired from '../../components/LocationRequired.jsx';
import VegSymbol from '../../components/VegSymbol.jsx';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';
import { formatPaise } from '../../lib/format.js';

const SEARCH_TYPES = [
  { value: 'all', label: 'Both' },
  { value: 'restaurants', label: 'Restaurants' },
  { value: 'dishes', label: 'Dishes' },
];

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useCurrentLocation();
  const [text, setText] = useState(searchParams.get('q') || '');
  const [type, setType] = useState(searchParams.get('type') || 'all');
  const debouncedText = useDebouncedValue(text, 300);
  const q = debouncedText.trim();

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    if (q) next.set('q', q);
    else next.delete('q');
    if (type !== 'all') next.set('type', type);
    else next.delete('type');
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, type]);

  const query = useQuery({
    queryKey: ['search', q, type, location?.lat, location?.lng],
    queryFn: () => fetchSearch({ q, type, lat: location.lat, lng: location.lng, limit: 10 }),
    enabled: Boolean(location) && q.length >= 2,
  });

  const restaurants = query.data?.restaurants ?? [];
  const dishes = query.data?.dishes ?? [];
  const hasResults = restaurants.length > 0 || dishes.length > 0;

  if (!location) {
    return (
      <div>
        <LocationBar />
        <LocationRequired message="Pick your delivery location to search restaurants and dishes near you." />
      </div>
    );
  }

  return (
    <div>
      <div className="sticky top-0 z-30 border-b border-gray-100 bg-white px-4 py-3">
        <input
          type="search"
          autoFocus
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="Search restaurants or dishes..."
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-eatly"
        />
        <div className="mt-2 flex gap-2">
          {SEARCH_TYPES.map((option) => (
            <button
              key={option.value}
              onClick={() => setType(option.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                type === option.value ? 'bg-eatly text-white' : 'bg-gray-100 text-gray-600'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-4">
        {q.length < 2 ? (
          <p className="py-10 text-center text-sm text-gray-400">
            Start typing to search nearby restaurants and dishes.
          </p>
        ) : query.isLoading ? (
          <div className="space-y-3">
            <LineSkeleton className="h-4 w-24" />
            <LineSkeleton className="h-14 w-full" />
            <LineSkeleton className="h-14 w-full" />
            <LineSkeleton className="h-14 w-full" />
          </div>
        ) : query.isError ? (
          <ErrorState message="Search failed. Is the API running?" onRetry={() => query.refetch()} />
        ) : !hasResults ? (
          <EmptyState
            title={`No ${type === 'all' ? 'results' : type} found for "${q}"`}
            message="Check the spelling or try a cuisine like biryani or pizza."
          />
        ) : (
          <div className="space-y-6">
            {restaurants.length > 0 ? (
              <section>
                <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
                  Restaurants
                </h2>
                <ul className="space-y-2">
                  {restaurants.map((restaurant) => (
                    <li key={restaurant.id}>
                      <Link
                        to={`/restaurants/${restaurant.id}`}
                        className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm"
                      >
                        {restaurant.coverUrl ? (
                          <img
                            src={restaurant.coverUrl}
                            alt=""
                            className="h-12 w-12 rounded-lg object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="h-12 w-12 rounded-lg bg-gray-200" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{restaurant.name}</p>
                          <p className="truncate text-xs text-gray-500">
                            {(restaurant.cuisines || []).join(', ')}
                          </p>
                        </div>
                        <span className="ml-auto shrink-0 text-xs text-gray-400">
                          {restaurant.distanceKm} km
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {dishes.length > 0 ? (
              <section>
                <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-gray-500">
                  Dishes
                </h2>
                <ul className="space-y-2">
                  {dishes.map((dish) => (
                    <li key={dish.id}>
                      <Link
                        to={`/restaurants/${dish.restaurantId}`}
                        className="flex items-center gap-3 rounded-xl bg-white p-3 shadow-sm"
                      >
                        <VegSymbol isVeg={dish.isVeg} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{dish.name}</p>
                          <p className="truncate text-xs text-gray-500">{dish.restaurantName}</p>
                        </div>
                        <span className="ml-auto shrink-0 text-sm font-medium text-gray-700">
                          {formatPaise(dish.price)}
                        </span>
                        {!dish.isAvailable ? (
                          <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-500">
                            Out of stock
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
