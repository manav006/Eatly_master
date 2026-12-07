import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { hideReview, listRestaurants, listReviews, unhideReview } from '../../api/admin.js';
import {
  AsyncSection,
  Badge,
  Card,
  ConfirmDialog,
  Field,
  PageHeader,
  Pagination,
} from '../../components/admin/AdminUI.jsx';
import { Stars } from '../../components/Stars.jsx';
import { formatDateTime } from '../../lib/format.js';
import { apiErrorMessage } from '../../lib/apiError.js';

export default function AdminReviews() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState({ restaurant: '', rating: '', hidden: '' });
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState(null);
  const [error, setError] = useState('');

  const restaurantsQuery = useQuery({
    queryKey: ['admin-restaurants-for-reviews'],
    queryFn: () => listRestaurants({ page: 1, limit: 50 }),
    retry: false,
  });

  const params = { page, limit: 10 };
  if (filters.restaurant) params.restaurant = filters.restaurant;
  if (filters.rating) params.rating = filters.rating;
  if (filters.hidden !== '') params.hidden = filters.hidden;

  const reviewsQuery = useQuery({
    queryKey: ['admin-reviews', params],
    queryFn: () => listReviews(params),
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: ({ review, hide }) => (hide ? hideReview(review.id) : unhideReview(review.id)),
    onSuccess: () => {
      setError('');
      setTarget(null);
      queryClient.invalidateQueries({ queryKey: ['admin-reviews'] });
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const restaurants = restaurantsQuery.data?.data || [];
  const items = reviewsQuery.data?.items || [];
  const meta = reviewsQuery.data?.meta;

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        title="Reviews"
        subtitle="Moderate customer reviews. Hiding a review removes it from the public list and from the rating average."
      />

      {error ? (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      ) : null}

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Restaurant">
            <select
              value={filters.restaurant}
              onChange={(event) => updateFilter('restaurant', event.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">All restaurants</option>
              {restaurants.map((restaurant) => (
                <option key={restaurant.id} value={restaurant.id}>
                  {restaurant.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Rating">
            <select
              value={filters.rating}
              onChange={(event) => updateFilter('rating', event.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">Any rating</option>
              {[5, 4, 3, 2, 1].map((rating) => (
                <option key={rating} value={rating}>
                  {rating} stars
                </option>
              ))}
            </select>
          </Field>
          <Field label="Visibility">
            <select
              value={filters.hidden}
              onChange={(event) => updateFilter('hidden', event.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
            >
              <option value="">All</option>
              <option value="false">Visible</option>
              <option value="true">Hidden</option>
            </select>
          </Field>
        </div>
      </Card>

      <AsyncSection
        loading={reviewsQuery.isLoading}
        error={reviewsQuery.isError ? 'Could not load reviews.' : null}
        onRetry={() => reviewsQuery.refetch()}
        isEmpty={items.length === 0}
        emptyTitle="No reviews found"
        emptyMessage="Try clearing the filters."
      >
        <ul className="space-y-3">
          {items.map((review) => (
            <li key={review.id} className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold">{review.customer?.name || review.customerName}</p>
                    {review.isHidden ? <Badge tone="red">Hidden</Badge> : <Badge tone="green">Visible</Badge>}
                  </div>
                  <p className="text-xs text-gray-400">
                    {review.restaurant?.name} · {review.order?.orderNo} · {formatDateTime(review.createdAt)}
                  </p>
                </div>
                <button
                  onClick={() => setTarget({ review, hide: !review.isHidden })}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    review.isHidden
                      ? 'border border-green-300 text-green-700'
                      : 'border border-red-300 text-red-600'
                  }`}
                >
                  {review.isHidden ? 'Unhide' : 'Hide'}
                </button>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  Food <Stars value={review.restaurantRating} className="text-sm" />
                </span>
                {review.riderRating ? (
                  <span className="flex items-center gap-1">
                    Delivery <Stars value={review.riderRating} className="text-sm" />
                  </span>
                ) : null}
              </div>
              {review.comment ? <p className="mt-1 text-sm text-gray-700">{review.comment}</p> : null}
              {review.restaurantReply ? (
                <p className="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
                  <span className="font-semibold">Restaurant reply: </span>
                  {review.restaurantReply}
                </p>
              ) : null}
            </li>
          ))}
        </ul>

        <Pagination
          meta={meta ? { ...meta, pages: meta.totalPages } : null}
          onPage={setPage}
        />
      </AsyncSection>

      <ConfirmDialog
        open={Boolean(target)}
        title={target?.hide ? 'Hide this review?' : 'Unhide this review?'}
        message={
          target?.hide
            ? 'It disappears from the public restaurant page and its rating is removed from the average.'
            : 'It becomes public again and its rating is added back to the average.'
        }
        confirmLabel={target?.hide ? 'Hide review' : 'Unhide review'}
        tone={target?.hide ? 'danger' : 'primary'}
        busy={mutation.isPending}
        onConfirm={() => mutation.mutate(target)}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
