import { useInfiniteQuery } from '@tanstack/react-query';
import { fetchRestaurantReviews } from '../api/engagement.js';
import { formatDateTime } from '../lib/format.js';
import { Stars } from './Stars.jsx';
import { LineSkeleton } from './Skeletons.jsx';
import { ErrorState } from './States.jsx';

export default function RestaurantReviewsSection({ restaurantId, ratingAvg = 0, ratingCount = 0 }) {
  const reviewsQuery = useInfiniteQuery({
    queryKey: ['restaurant-reviews', restaurantId],
    queryFn: ({ pageParam = 1 }) =>
      fetchRestaurantReviews(restaurantId, { page: pageParam, limit: 5 }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.totalPages ? lastPage.meta.page + 1 : undefined,
    retry: false,
  });

  const reviews = reviewsQuery.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section className="mt-4 border-t border-gray-100 bg-white px-4 py-4">
      <h2 className="text-base font-bold">Ratings &amp; reviews</h2>

      <div className="mt-3 flex items-center gap-4 rounded-xl bg-gray-50 px-4 py-3">
        <div className="text-center">
          <p className="text-3xl font-extrabold">{Number(ratingAvg || 0).toFixed(1)}</p>
          <Stars value={ratingAvg} className="text-sm" />
          <p className="text-[11px] text-gray-500">{ratingCount} ratings</p>
        </div>
        <p className="text-sm text-gray-500">
          Real ratings from customers after delivery. Replies come from the restaurant.
        </p>
      </div>

      <div className="mt-3">
        {reviewsQuery.isLoading ? (
          <div className="space-y-2">
            <LineSkeleton className="h-16 w-full rounded-xl" />
            <LineSkeleton className="h-16 w-full rounded-xl" />
          </div>
        ) : reviewsQuery.isError ? (
          <ErrorState
            message="Could not load reviews."
            onRetry={() => reviewsQuery.refetch()}
          />
        ) : reviews.length === 0 ? (
          <p className="py-4 text-center text-sm text-gray-400">
            No reviews yet. Be the first after your order.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {reviews.map((review) => (
              <li key={review.id} className="py-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-eatly/10 text-xs font-bold text-eatly">
                      {review.customerName.slice(0, 1)}
                    </span>
                    <span className="text-sm font-semibold">{review.customerName}</span>
                  </div>
                  <span className="text-[11px] text-gray-400">
                    {formatDateTime(review.createdAt)}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <Stars value={review.restaurantRating} className="text-sm" />
                  {review.riderRating ? (
                    <span className="text-[11px] text-gray-400">
                      delivery {review.riderRating}/5
                    </span>
                  ) : null}
                </div>
                {review.comment ? (
                  <p className="mt-1 text-sm text-gray-700">{review.comment}</p>
                ) : null}
                {review.restaurantReply ? (
                  <div className="mt-2 rounded-lg bg-gray-50 px-3 py-2">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
                      Restaurant reply
                    </p>
                    <p className="text-sm text-gray-700">{review.restaurantReply}</p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}

        {reviewsQuery.hasNextPage ? (
          <button
            onClick={() => reviewsQuery.fetchNextPage()}
            disabled={reviewsQuery.isFetchingNextPage}
            className="mt-2 w-full rounded-lg border border-gray-200 py-2 text-sm font-semibold text-gray-600 disabled:opacity-50"
          >
            {reviewsQuery.isFetchingNextPage ? 'Loading…' : 'Load more reviews'}
          </button>
        ) : null}
      </div>
    </section>
  );
}
