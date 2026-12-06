import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// Map centre used only before the customer has picked a location
// (the launch city is Vadodara, Gujarat).
export const DEFAULT_MAP_CENTER = {
  lat: 22.3,
  lng: 73.36,
  label: 'Parul University, Waghodia',
};

export const useLocationStore = create(
  persist(
    (set) => ({
      location: null,
      setLocation: (location) => set({ location }),
      clearLocation: () => set({ location: null }),
    }),
    { name: 'eatly-location' }
  )
);

// Returns the location the customer picked, or null when none has been
// picked yet. Screens must ask for a location instead of assuming one.
export function useCurrentLocation() {
  return useLocationStore((state) => state.location);
}
