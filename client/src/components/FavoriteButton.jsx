import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { useFavoriteIds, useToggleFavorite } from '../lib/favoriteHooks.js';

// Heart button for restaurant cards and the restaurant page. Guests are sent
// to login and brought back to the same page afterwards.
export default function FavoriteButton({ restaurantId, size = 'text-xl', className = '' }) {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const { data: ids = [] } = useFavoriteIds();
  const toggle = useToggleFavorite();

  const id = String(restaurantId);
  const isFavorite = ids.includes(id);

  function handleClick(event) {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    toggle.mutate({ restaurantId: id, isFavorite });
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={toggle.isPending}
      aria-label={isFavorite ? 'Remove from favourites' : 'Add to favourites'}
      aria-pressed={isFavorite}
      className={`flex h-8 w-8 items-center justify-center rounded-full bg-white/95 shadow ring-1 ring-black/5 transition active:scale-95 disabled:opacity-60 ${className}`}
    >
      <span className={`${size} leading-none ${isFavorite ? 'text-eatly' : 'text-gray-400'}`}>
        {isFavorite ? '♥' : '♡'}
      </span>
    </button>
  );
}
