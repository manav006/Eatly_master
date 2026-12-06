import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchRestaurants } from '../../api/discovery.js';
import { useCurrentLocation } from '../../store/locationStore.js';
import LocationBar from '../../components/LocationBar.jsx';
import LocationRequired from '../../components/LocationRequired.jsx';
import FilterSortBar from '../../components/FilterSortBar.jsx';
import RestaurantCard from '../../components/RestaurantCard.jsx';
import { RestaurantListSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

const PAGE_SIZE = 10;

export default function RestaurantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useCurrentLocation();
  const cuisine = searchParams.get('cuisine') || '';

  const [filters, setFilters] = useState({ veg: false, rating4Plus: false });
  const [sort, setSort] = useState(searchParams.get('sort') || 'relevance');

  const query = useInfiniteQuery({
    queryKey: [
      'restaurants',
      location?.lat,
      location?.lng,
      cuisine,
      filters.veg,
      filters.rating4Plus,
      sort,
    ],
    queryFn: ({ pageParam }) =>
      fetchRestaurants({
        lat: location.lat,
        lng: location.lng,
        cuisine: cuisine || undefined,
        veg: filters.veg ? 'true' : undefined,
        rating: filters.rating4Plus ? '4' : undefined,
        sort,
        page: pageParam,
        limit: PAGE_SIZE,
      }),
    initialPageParam: 1,
    enabled: Boolean(location),
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.totalPages ? lastPage.meta.page + 1 : undefined,
  });

  const restaurants = query.data?.pages.flatMap((page) => page.items) ?? [];

  function clearCuisine() {
    const next = new URLSearchParams(searchParams);
    next.delete('cuisine');
    setSearchParams(next);
  }

  return (
    <div>
      <LocationBar />

      {!location ? (
        <LocationRequired />
      ) : (
        <>
          {cuisine ? (
            <div className="flex items-center gap-2 bg-white px-4 pb-3">
              <span className="rounded-full bg-eatly/10 px-3 py-1 text-xs font-semibold text-eatly">
                {cuisine}
              </span>
              <button onClick={clearCuisine} className="text-xs font-medium text-gray-500 underline">
                Clear
              </button>
            </div>
          ) : null}

          <FilterSortBar
            filters={filters}
            onChange={setFilters}
            sort={sort}
            onSortChange={setSort}
          />

          <div className="px-4 py-4">
            {query.isLoading ? (
              <RestaurantListSkeleton />
            ) : query.isError ? (
              <ErrorState message="Could not load restaurants." onRetry={() => query.refetch()} />
            ) : restaurants.length === 0 ? (
              <EmptyState
                title="No restaurants match"
                message="Try removing a filter or changing your location."
                actionLabel="Change location"
                actionTo="/location"
              />
            ) : (
              <>
                <p className="mb-3 text-xs text-gray-500">
                  {query.data.pages[0].meta.total} restaurant
                  {query.data.pages[0].meta.total === 1 ? '' : 's'} within{' '}
                  {query.data.pages[0].meta.serviceRadiusKm} km
                </p>
                <div className="grid gap-3">
                  {restaurants.map((restaurant) => (
                    <RestaurantCard key={restaurant.id} restaurant={restaurant} />
                  ))}
                </div>
                {query.hasNextPage ? (
                  <button
                    onClick={() => query.fetchNextPage()}
                    disabled={query.isFetchingNextPage}
                    className="mt-4 w-full rounded-xl border border-eatly py-2.5 text-sm font-semibold text-eatly disabled:opacity-50"
                  >
                    {query.isFetchingNextPage ? 'Loading...' : 'Load more'}
                  </button>
                ) : null}
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
