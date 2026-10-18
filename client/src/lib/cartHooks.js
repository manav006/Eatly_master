import { useQuery } from '@tanstack/react-query';
import { fetchCart } from '../api/cart.js';
import { useAuthStore } from '../store/authStore.js';

export function useCart() {
  const user = useAuthStore((state) => state.user);
  const isCustomer = user?.role === 'customer';

  return useQuery({
    queryKey: ['cart'],
    queryFn: fetchCart,
    enabled: isCustomer,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}
