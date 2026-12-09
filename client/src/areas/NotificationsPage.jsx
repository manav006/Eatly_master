import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore.js';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/engagement.js';
import { useSocketEvent } from '../lib/socket.js';
import { formatDateTime } from '../lib/format.js';
import { apiErrorMessage } from '../lib/apiError.js';
import { LineSkeleton } from '../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../components/States.jsx';

export default function NotificationsPage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const notificationsQuery = useQuery({
    queryKey: ['notifications', page, unreadOnly],
    queryFn: () =>
      fetchNotifications({ page, limit: 20, ...(unreadOnly ? { unread: true } : {}) }),
    retry: false,
  });

  useSocketEvent('notification:new', () => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  });

  function refresh() {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    queryClient.invalidateQueries({ queryKey: ['unread-notifications'] });
  }

  const readMutation = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: refresh,
    onError: () => refresh(),
  });
  const readAllMutation = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: refresh,
  });

  function openNotification(notification) {
    if (!notification.isRead) readMutation.mutate(notification.id);
    const orderId = notification.data?.orderId;
    if (!orderId) return;
    // Areas follow capabilities/current page, not a stored role.
    if (user?.capabilities?.isAdmin || user?.role === 'admin') navigate(`/admin/orders/${orderId}`);
    else if (window.location.pathname.startsWith('/restaurant')) navigate('/restaurant/orders');
    else if (window.location.pathname.startsWith('/rider')) navigate('/rider');
    else navigate(`/orders/${orderId}`);
  }

  const items = notificationsQuery.data?.items || [];
  const meta = notificationsQuery.data?.meta;

  return (
    <div className="mx-auto max-w-lg px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">Notifications</h1>
        <button
          onClick={() => readAllMutation.mutate()}
          disabled={readAllMutation.isPending || !meta?.unreadCount}
          className="text-xs font-bold text-eatly disabled:text-gray-300"
        >
          Mark all as read
        </button>
      </div>

      <label className="mt-3 flex items-center gap-2 text-sm text-gray-600">
        <input
          type="checkbox"
          checked={unreadOnly}
          onChange={(event) => {
            setUnreadOnly(event.target.checked);
            setPage(1);
          }}
          className="accent-eatly"
        />
        Show unread only
      </label>

      {readAllMutation.isError ? (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {apiErrorMessage(readAllMutation.error)}
        </p>
      ) : null}

      <div className="mt-4">
        {notificationsQuery.isLoading ? (
          <div className="space-y-2">
            <LineSkeleton className="h-16 w-full rounded-xl" />
            <LineSkeleton className="h-16 w-full rounded-xl" />
            <LineSkeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : notificationsQuery.isError ? (
          <ErrorState
            message="Could not load your notifications."
            onRetry={() => notificationsQuery.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="No notifications"
            message="Order updates and offers will appear here."
          />
        ) : (
          <ul className="space-y-2">
            {items.map((notification) => (
              <li key={notification.id}>
                <button
                  onClick={() => openNotification(notification)}
                  className={`w-full rounded-xl border px-4 py-3 text-left transition ${
                    notification.isRead
                      ? 'border-gray-200 bg-white'
                      : 'border-eatly/30 bg-red-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-gray-900">{notification.title}</p>
                    {!notification.isRead ? (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-eatly" />
                    ) : null}
                  </div>
                  {notification.body ? (
                    <p className="mt-0.5 text-sm text-gray-600">{notification.body}</p>
                  ) : null}
                  <p className="mt-1 text-[11px] text-gray-400">
                    {formatDateTime(notification.createdAt)}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {meta && meta.totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage((current) => current - 1)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-gray-500">
            Page {meta.page} of {meta.totalPages}
          </span>
          <button
            disabled={page >= meta.totalPages}
            onClick={() => setPage((current) => current + 1)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 font-medium disabled:opacity-40"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
