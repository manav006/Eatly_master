import { useQuery } from '@tanstack/react-query';
import { fetchFavorites } from '../../api/engagement.js';
import { useCurrentLocation } from '../../store/locationStore.js';
import RestaurantCard from '../../components/RestaurantCard.jsx';
import { RestaurantListSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

export default function FavoritesPage() {
  const location = useCurrentLocation();
  const favoritesQuery = useQuery({
    queryKey: ['favorites', location?.lat, location?.lng],
    queryFn: () =>
      fetchFavorites(location ? { lat: location.lat, lng: location.lng } : {}),
    retry: false,
  });

  const items = favoritesQuery.data || [];

  return (
    <div className="px-4 py-4">
      <h1 className="mb-1 text-lg font-bold">Your favourites</h1>
      <p className="mb-4 text-xs text-gray-500">Restaurants you saved with the heart button.</p>

      {favoritesQuery.isLoading ? (
        <RestaurantListSkeleton count={3} />
      ) : favoritesQuery.isError ? (
        <ErrorState
          message="Could not load your favourites."
          onRetry={() => favoritesQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No favourites yet"
          message="Tap the heart on a restaurant to save it here."
          actionLabel="Browse restaurants"
          actionTo="/"
        />
      ) : (
        <div className="grid gap-3">
          {items.map((restaurant) => (
            <RestaurantCard key={String(restaurant.id)} restaurant={restaurant} />
          ))}
        </div>
      )}
    </div>
  );
}
