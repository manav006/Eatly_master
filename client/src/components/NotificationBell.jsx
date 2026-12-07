import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore.js';
import { fetchUnreadNotificationCount } from '../api/engagement.js';
import { useSocketEvent } from '../lib/socket.js';

const NOTIFICATIONS_PATH = {
  customer: '/notifications',
  restaurant_owner: '/restaurant/notifications',
  restaurant_staff: '/restaurant/notifications',
  rider: '/rider/notifications',
  admin: '/admin/notifications',
};

export default function NotificationBell({ className = '' }) {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const enabled = Boolean(user);

  const countQuery = useQuery({
    queryKey: ['unread-notifications'],
    queryFn: fetchUnreadNotificationCount,
    enabled,
    retry: false,
  });
  const count = countQuery.data || 0;

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['unread-notifications'] });
  }

  useSocketEvent(
    'notification:new',
    () => {
      refresh();
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    enabled
  );
  // Reconnects can miss events; refetch the badge when the socket comes back.
  useSocketEvent('connect', refresh, enabled);

  if (!user) return null;

  return (
    <Link
      to={NOTIFICATIONS_PATH[user.role] || '/notifications'}
      aria-label={`Notifications${count > 0 ? `, ${count} unread` : ''}`}
      className={`relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-lg hover:bg-white/25 ${className}`}
    >
      <span aria-hidden>🔔</span>
      {count > 0 ? (
        <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-white px-1 text-center text-[10px] font-extrabold leading-[18px] text-eatly">
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  );
}
