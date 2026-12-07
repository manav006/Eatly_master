import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore.js';
import { addFavorite, fetchFavorites, removeFavorite } from '../api/engagement.js';

// A lightweight id list shared by every heart button so a card on the home
// page and the restaurant page always agree.
export function useFavoriteIds() {
  const user = useAuthStore((state) => state.user);
  return useQuery({
    queryKey: ['favorite-ids'],
    queryFn: async () => (await fetchFavorites()).map((restaurant) => String(restaurant.id)),
    enabled: user?.role === 'customer',
    retry: false,
    staleTime: 60 * 1000,
  });
}

export function useToggleFavorite() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ restaurantId, isFavorite }) =>
      isFavorite ? removeFavorite(restaurantId) : addFavorite(restaurantId),
    onMutate: async ({ restaurantId, isFavorite }) => {
      await queryClient.cancelQueries({ queryKey: ['favorite-ids'] });
      const previous = queryClient.getQueryData(['favorite-ids']);
      queryClient.setQueryData(['favorite-ids'], (old = []) =>
        isFavorite
          ? old.filter((id) => id !== String(restaurantId))
          : [...new Set([...old, String(restaurantId)])]
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(['favorite-ids'], context.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['favorite-ids'] });
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      queryClient.invalidateQueries({ queryKey: ['restaurant'] });
      queryClient.invalidateQueries({ queryKey: ['restaurants'] });
    },
  });
}
