import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Clock, MapPin, RotateCcw, Search } from 'lucide-react';
import { fetchHome, fetchRestaurants } from '../../api/discovery.js';
import { fetchOrders } from '../../api/cart.js';
import { useCurrentLocation } from '../../store/locationStore.js';
import { useAuthStore } from '../../store/authStore.js';
import LocationBar from '../../components/LocationBar.jsx';
import LocationRequired from '../../components/LocationRequired.jsx';
import RestaurantCard from '../../components/RestaurantCard.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';
import FoodImage from '../../components/ui/FoodImage.jsx';
import Button from '../../components/ui/Button.jsx';
import { SkeletonCard } from '../../components/ui/Skeleton.jsx';
import { cn } from '../../lib/cn.js';

const PAGE_SIZE = 12;

function HorizontalRestaurants({ restaurants }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
      {restaurants.map((restaurant) => (
        <div key={restaurant.id} className="w-64 shrink-0 sm:w-72">
          <RestaurantCard restaurant={restaurant} />
        </div>
      ))}
    </div>
  );
}

function BannerCarousel({ banners }) {
  const navigate = useNavigate();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!banners?.length) return undefined;
    const timer = setInterval(() => setIndex((value) => (value + 1) % banners.length), 5000);
    return () => clearInterval(timer);
  }, [banners?.length]);

  if (!banners?.length) return null;
  const banner = banners[index % banners.length];

  function openBanner() {
    if (banner.linkType === 'restaurant' && banner.linkTarget) {
      navigate(`/restaurants/${banner.linkTarget}`);
    } else if (banner.linkType === 'coupon') {
      navigate('/cart');
    }
  }

  return (
    <section aria-label="Offers" className="relative overflow-hidden rounded-card shadow-card">
      <button type="button" onClick={openBanner} className="block w-full text-left" aria-label={banner.title}>
        <div className="relative h-36 w-full sm:h-44">
          <FoodImage src={banner.imageUrl} alt="" className="absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-900/60 via-ink-900/25 to-transparent" />
          <div className="absolute inset-y-0 left-0 flex max-w-md flex-col justify-center p-5">
            <p className="text-xl font-extrabold text-white drop-shadow sm:text-2xl">{banner.title}</p>
            {banner.linkType === 'coupon' && banner.linkTarget && (
              <span className="mt-2 w-fit rounded-md bg-white px-2 py-0.5 text-xs font-bold text-brand-700">
                Code: {banner.linkTarget}
              </span>
            )}
          </div>
        </div>
      </button>
      {banners.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous offer"
            onClick={() => setIndex((value) => (value - 1 + banners.length) % banners.length)}
            className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Next offer"
            onClick={() => setIndex((value) => (value + 1) % banners.length)}
            className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 shadow hover:bg-white"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((item, dotIndex) => (
              <button
                key={item.id || dotIndex}
                type="button"
                aria-label={`Show offer ${dotIndex + 1}`}
                onClick={() => setIndex(dotIndex)}
                className={`h-2 rounded-full transition-all ${dotIndex === index % banners.length ? 'w-6 bg-white' : 'w-2 bg-white/50'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function OrderAgainRow() {
  const user = useAuthStore((state) => state.user);
  const enabled = Boolean(user);
  const ordersQuery = useQuery({
    queryKey: ['orders', 'again'],
    queryFn: () => fetchOrders({ limit: 20 }),
    enabled,
    retry: false,
  });

  if (!enabled || !ordersQuery.data?.items?.length) return null;

  const seen = new Set();
  const repeats = [];
  for (const order of ordersQuery.data.items) {
    const restaurant = order.restaurant;
    if (!restaurant || typeof restaurant !== 'object' || !restaurant.id || seen.has(restaurant.id)) continue;
    seen.add(restaurant.id);
    repeats.push(order);
    if (repeats.length >= 8) break;
  }
  if (!repeats.length) return null;

  return (
    <section>
      <h2 className="mb-2 text-lg font-bold text-ink-900">Order it again</h2>
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
        {repeats.map((order) => (
          <div
            key={order.id}
            className="flex w-60 shrink-0 items-center gap-3 rounded-card border border-ink-100 bg-white p-3 shadow-card"
          >
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
              <FoodImage src={order.restaurant.logoUrl} alt="" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-ink-900">{order.restaurant.name}</p>
              <p className="text-xs text-ink-500">Last order {order.orderNo}</p>
              <Link
                to={`/orders/${order.id}`}
                className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reorder
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FilterChip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition',
        active
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-ink-200 bg-white text-ink-700 hover:border-brand-400 hover:text-brand-700'
      )}
    >
      {children}
    </button>
  );
}

export default function CustomerHome() {
  const navigate = useNavigate();
  const location = useCurrentLocation();
  const [searchText, setSearchText] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [ratingOnly, setRatingOnly] = useState(false);
  const [sort, setSort] = useState('relevance');

  const homeQuery = useQuery({
    queryKey: ['home', location?.lat, location?.lng],
    queryFn: () => fetchHome({ lat: location.lat, lng: location.lng }),
    enabled: Boolean(location),
  });

  const listQuery = useInfiniteQuery({
    queryKey: ['restaurants', location?.lat, location?.lng, vegOnly, ratingOnly, sort],
    queryFn: ({ pageParam }) =>
      fetchRestaurants({
        lat: location.lat,
        lng: location.lng,
        page: pageParam,
        limit: PAGE_SIZE,
        ...(vegOnly ? { veg: true } : {}),
        ...(ratingOnly ? { rating: 4 } : {}),
        sort,
      }),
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

  const hero = (
    <section className="overflow-hidden rounded-b-[28px] bg-gradient-to-br from-brand-600 via-brand-500 to-brand-400 px-4 pb-8 pt-8 text-white sm:rounded-card sm:mx-4 sm:mt-4 sm:px-8">
      <p className="text-sm font-semibold uppercase tracking-wide text-white/80">Eatly</p>
      <h1 className="mt-1 max-w-lg text-3xl font-extrabold leading-tight sm:text-4xl">
        Good food from near you, delivered fast.
      </h1>
      <p className="mt-2 max-w-md text-sm text-white/85">
        Order from neighbourhood restaurants and pay cash on delivery.
      </p>
      <form onSubmit={submitSearch} className="mt-5 flex max-w-xl gap-2" role="search">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search restaurants or dishes</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" aria-hidden="true" />
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search for a dish or restaurant"
            className="min-h-12 w-full rounded-full bg-white py-3 pl-11 pr-4 text-base text-ink-900 outline-none focus:ring-4 focus:ring-white/40"
          />
        </label>
        <Button type="submit" variant="secondary" size="lg" className="hidden shrink-0 rounded-full sm:inline-flex">
          Search
        </Button>
      </form>
      <Link to="/location" className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-white/90 hover:text-white">
        <MapPin className="h-4 w-4" aria-hidden="true" />
        {location ? `Delivering to ${location.label}` : 'Choose your delivery location'}
      </Link>
    </section>
  );

  if (!location) {
    return (
      <div>
        {hero}
        <div className="mx-auto max-w-lg px-4">
          <LocationBar />
          <LocationRequired />
        </div>
      </div>
    );
  }

  const fastOnly = sort === 'time';

  return (
    <div>
      {hero}

      <div className="space-y-8 px-4 pt-6">
        <BannerCarousel banners={homeQuery.data?.banners} />

        {(homeQuery.data?.cuisineChips?.length ?? 0) > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-bold text-ink-900">What&apos;s on your mind?</h2>
            <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-1">
              {homeQuery.data.cuisineChips.map((chip) => (
                <Link
                  key={chip.name}
                  to={`/restaurants?cuisine=${encodeURIComponent(chip.name)}`}
                  className="flex w-20 shrink-0 flex-col items-center gap-2"
                >
                  <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-brand-100 to-amber-100 text-2xl font-extrabold text-brand-700 shadow-card">
                    {chip.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="w-full truncate text-center text-xs font-semibold text-ink-700">{chip.name}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <OrderAgainRow />

        {homeQuery.data?.topRated?.length ? (
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-lg font-bold text-ink-900">Top restaurants near you</h2>
              <Link to="/restaurants?sort=rating" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                See all
              </Link>
            </div>
            <HorizontalRestaurants restaurants={homeQuery.data.topRated} />
          </section>
        ) : null}

        {homeQuery.data?.fastest?.length ? (
          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-lg font-bold text-ink-900">Fastest delivery</h2>
              <Link to="/restaurants?sort=time" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
                See all
              </Link>
            </div>
            <HorizontalRestaurants restaurants={homeQuery.data.fastest} />
          </section>
        ) : null}

        <section>
          <h2 className="text-lg font-bold text-ink-900">All restaurants near you</h2>

          <div className="sticky top-16 z-30 -mx-4 mt-3 border-y border-ink-100 bg-[#F7F7F5]/95 px-4 py-2.5 backdrop-blur md:top-[64px]">
            <div className="flex flex-wrap items-center gap-2">
              <FilterChip active={vegOnly} onClick={() => setVegOnly((value) => !value)}>
                Veg only
              </FilterChip>
              <FilterChip active={ratingOnly} onClick={() => setRatingOnly((value) => !value)}>
                Rating 4.0+
              </FilterChip>
              <FilterChip active={fastOnly} onClick={() => setSort((value) => (value === 'time' ? 'relevance' : 'time'))}>
                <Clock className="h-4 w-4" aria-hidden="true" />
                Fast delivery
              </FilterChip>
              <label className="ml-auto flex items-center gap-2 text-sm font-medium text-ink-600">
                Sort
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  className="min-h-10 rounded-full border border-ink-200 bg-white px-3 py-2 text-sm font-semibold text-ink-800 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                  aria-label="Sort restaurants"
                >
                  <option value="relevance">Relevance</option>
                  <option value="rating">Rating</option>
                  <option value="time">Delivery time</option>
                  <option value="cost">Cost for two</option>
                </select>
              </label>
            </div>
          </div>

          {listQuery.isLoading ? (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Loading restaurants">
              {Array.from({ length: 8 }).map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
          ) : listQuery.isError ? (
            <div className="mt-4">
              <ErrorState
                message="We could not reach the server. Is the API running on port 5000?"
                onRetry={() => listQuery.refetch()}
              />
            </div>
          ) : restaurants.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="No restaurants near you"
                message={`We could not find anything within the service radius of ${location.label}. Try moving your location pin.`}
                actionLabel="Change location"
                actionTo="/location"
              />
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {restaurants.map((restaurant) => (
                  <RestaurantCard key={restaurant.id} restaurant={restaurant} />
                ))}
              </div>
              {listQuery.hasNextPage ? (
                <Button
                  variant="secondary"
                  size="lg"
                  className="mt-5 w-full"
                  loading={listQuery.isFetchingNextPage}
                  disabled={listQuery.isFetchingNextPage}
                  onClick={() => listQuery.fetchNextPage()}
                >
                  Load more restaurants
                </Button>
              ) : (
                <p className="mt-5 text-center text-xs text-ink-400">
                  That&apos;s all the restaurants within your delivery radius.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
