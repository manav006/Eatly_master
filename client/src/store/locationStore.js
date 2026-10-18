import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const DEFAULT_LOCATION = {
  lat: 22.3072,
  lng: 73.1812,
  label: 'Vadodara, Gujarat',
};

export const useLocationStore = create(
  persist(
    (set) => ({
      location: null,
      hasPicked: false,
      setLocation: (location) => set({ location, hasPicked: true }),
      clearLocation: () => set({ location: null, hasPicked: false }),
    }),
    { name: 'eatly-location' }
  )
);

export function useCurrentLocation() {
  const location = useLocationStore((state) => state.location);
  return location || DEFAULT_LOCATION;
}
