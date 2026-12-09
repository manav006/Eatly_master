import { useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { capabilitiesForUser, currentAreaForPath } from '../lib/areas.js';
import Badge from './ui/Badge.jsx';

// Small pill in every top bar showing the active area for this account.
export default function AreaPill() {
  const user = useAuthStore((state) => state.user);
  const { pathname } = useLocation();
  if (!user) return null;

  const caps = capabilitiesForUser(user);
  const area = currentAreaForPath(pathname);

  let label = 'Customer';
  let tone = 'neutral';
  if (area === 'admin') {
    label = 'Admin';
    tone = 'brand';
  } else if (area === 'restaurant') {
    label = caps.restaurant?.name ? `Restaurant: ${caps.restaurant.name}` : 'Restaurant partner';
    tone = 'brand';
  } else if (area === 'rider') {
    label = caps.rider ? 'Rider mode' : 'Ride with Eatly';
    tone = 'brand';
  }

  return (
    <Badge tone={tone} className="max-w-40 truncate sm:max-w-52" aria-label={`Current area: ${label}`}>
      {label}
    </Badge>
  );
}
