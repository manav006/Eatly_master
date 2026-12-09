import { useQuery } from '@tanstack/react-query';
import { fetchCart } from '../api/cart.js';
import { useAuthStore } from '../store/authStore.js';

export function useCart() {
  const user = useAuthStore((state) => state.user);
  // Every signed-in account may order (customers first, including riders,
  // restaurant owners and admins); the server enforces the same rule.
  const enabled = Boolean(user);

  return useQuery({
    queryKey: ['cart'],
    queryFn: fetchCart,
    enabled,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}
