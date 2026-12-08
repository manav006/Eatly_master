import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { fetchHome, fetchRestaurants } from '../../api/discovery.js';
import { useCurrentLocation } from '../../store/locationStore.js';
import LocationBar from '../../components/LocationBar.jsx';
import PartnerLinks from '../../components/PartnerLinks.jsx';
import LocationRequired from '../../components/LocationRequired.jsx';
import RestaurantCard from '../../components/RestaurantCard.jsx';
import { RestaurantListSkeleton, ChipsSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

const PAGE_SIZE = 10;

function HorizontalRestaurants({ restaurants }) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {restaurants.map((restaurant) => (
        <div key={restaurant.id} className="w-64 shrink-0">
          <RestaurantCard restaurant={restaurant} />
        </div>
      ))}
    </div>
  );
}

export default function CustomerHome() {
  const navigate = useNavigate();
  const location = useCurrentLocation();
  const [searchText, setSearchText] = useState('');

  const homeQuery = useQuery({
    queryKey: ['home', location?.lat, location?.lng],
    queryFn: () => fetchHome({ lat: location.lat, lng: location.lng }),
    enabled: Boolean(location),
  });

  const listQuery = useInfiniteQuery({
    queryKey: ['restaurants', location?.lat, location?.lng],
    queryFn: ({ pageParam }) =>
      fetchRestaurants({ lat: location.lat, lng: location.lng, page: pageParam, limit: PAGE_SIZE }),
    initialPageParam: 1,
    enabled: Boolean(location),
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.totalPages ? lastPage.meta.page + 1 : undefined,
  });

  const restaurants = listQuery.data?.pages.flatMap((page) => page.items) ?? [];

  function submitSearch(event) {
    event.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  }

  if (!location) {
    return (
      <div>
        <LocationBar />
        <LocationRequired />
        <div className="px-4 pt-4">
          <PartnerLinks />
        </div>
      </div>
    );
  }

  return (
    <div>
      <LocationBar />

      <div className="bg-white px-4 pb-4 pt-3">
        <form onSubmit={submitSearch}>
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search for restaurants or dishes"
            className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-eatly"
          />
        </form>
      </div>

      <div className="mt-4 space-y-6 px-4">
        <PartnerLinks />

        {homeQuery.isLoading ? (
          <ChipsSkeleton />
        ) : homeQuery.isError ? (
          <ErrorState message="Could not load your feed." onRetry={() => homeQuery.refetch()} />
        ) : (homeQuery.data?.cuisineChips?.length ?? 0) > 0 ? (
          <section>
            <h2 className="mb-2 text-base font-bold">What's on your mind?</h2>
            <div className="flex flex-wrap gap-2">
              {homeQuery.data.cuisineChips.map((chip) => (
                <Link
                  key={chip.name}
                  to={`/restaurants?cuisine=${encodeURIComponent(chip.name)}`}
                  className="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:border-eatly hover:text-eatly"
                >
                  {chip.name}
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {homeQuery.data?.topRated?.length ? (
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-base font-bold">Top rated near you</h2>
              <Link to="/restaurants?sort=rating" className="text-xs font-semibold text-eatly">
                See all
              </Link>
            </div>
            <HorizontalRestaurants restaurants={homeQuery.data.topRated} />
          </section>
        ) : null}

        {homeQuery.data?.fastest?.length ? (
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-base font-bold">Fastest delivery</h2>
              <Link to="/restaurants?sort=time" className="text-xs font-semibold text-eatly">
                See all
              </Link>
            </div>
            <HorizontalRestaurants restaurants={homeQuery.data.fastest} />
          </section>
        ) : null}

        <section>
          <h2 className="mb-2 text-base font-bold">Restaurants near you</h2>
          {listQuery.isLoading ? (
            <RestaurantListSkeleton />
          ) : listQuery.isError ? (
            <ErrorState
              message="We could not reach the server. Is the API running on port 5000?"
              onRetry={() => listQuery.refetch()}
            />
          ) : restaurants.length === 0 ? (
            <EmptyState
              title="No restaurants near you"
              message={`We could not find anything within the service radius of ${location.label}. Try moving your location pin.`}
              actionLabel="Change location"
              actionTo="/location"
            />
          ) : (
            <>
              <div className="grid gap-3">
                {restaurants.map((restaurant) => (
                  <RestaurantCard key={restaurant.id} restaurant={restaurant} />
                ))}
              </div>
              {listQuery.hasNextPage ? (
                <button
                  onClick={() => listQuery.fetchNextPage()}
                  disabled={listQuery.isFetchingNextPage}
                  className="mt-4 w-full rounded-xl border border-eatly py-2.5 text-sm font-semibold text-eatly disabled:opacity-50"
                >
                  {listQuery.isFetchingNextPage ? 'Loading...' : 'Load more'}
                </button>
              ) : (
                <p className="mt-4 text-center text-xs text-gray-400">
                  That's all the restaurants within your delivery radius.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
