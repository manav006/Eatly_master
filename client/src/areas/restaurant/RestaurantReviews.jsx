import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listMyReviews, replyToReview } from '../../api/restaurant.js';
import { formatDateTime } from '../../lib/format.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { Stars } from '../../components/Stars.jsx';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { EmptyState, ErrorState } from '../../components/States.jsx';

function ReplyForm({ review }) {
  const queryClient = useQueryClient();
  const [reply, setReply] = useState(review.restaurantReply || '');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () => replyToReview(review.id, reply.trim()),
    onSuccess: () => {
      setError('');
      queryClient.invalidateQueries({ queryKey: ['restaurant-reviews-portal'] });
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  return (
    <div className="mt-2">
      <textarea
        value={reply}
        onChange={(event) => setReply(event.target.value)}
        maxLength={300}
        rows={2}
        placeholder="Write a public reply…"
        className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-eatly"
      />
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="text-[11px] text-gray-400">{reply.length}/300</span>
        <button
          onClick={() => mutation.mutate()}
          disabled={!reply.trim() || mutation.isPending}
          className="rounded-lg bg-eatly px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50"
        >
          {mutation.isPending ? 'Saving…' : review.restaurantReply ? 'Update reply' : 'Reply'}
        </button>
      </div>
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}

export default function RestaurantReviews() {
  const [page, setPage] = useState(1);
  const reviewsQuery = useQuery({
    queryKey: ['restaurant-reviews-portal', page],
    queryFn: () => listMyReviews({ page, limit: 10 }),
    retry: false,
  });

  const summary = reviewsQuery.data?.data?.summary;
  const items = reviewsQuery.data?.data?.items || [];
  const meta = reviewsQuery.data?.meta;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold">Reviews</h1>
          <p className="text-sm text-gray-500">Reply publicly to your customers.</p>
        </div>
        <Link to="/restaurant" className="text-sm font-semibold text-eatly">
          ← Dashboard
        </Link>
      </div>

      {reviewsQuery.isLoading ? (
        <div className="space-y-2">
          <LineSkeleton className="h-24 w-full rounded-xl" />
          <LineSkeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : reviewsQuery.isError ? (
        <ErrorState message="Could not load reviews." onRetry={() => reviewsQuery.refetch()} />
      ) : (
        <>
          <div className="flex items-center gap-4 rounded-2xl border border-gray-200 bg-white p-5">
            <div className="text-center">
              <p className="text-3xl font-extrabold">{Number(summary?.ratingAvg || 0).toFixed(1)}</p>
              <Stars value={summary?.ratingAvg || 0} />
              <p className="text-[11px] text-gray-500">{summary?.ratingCount || 0} ratings</p>
            </div>
            <p className="text-sm text-gray-500">
              Hidden reviews are excluded from your average. You can edit a reply any time.
            </p>
          </div>

          {items.length === 0 ? (
            <EmptyState title="No reviews yet" message="Reviews appear after customers receive orders." />
          ) : (
            <ul className="space-y-3">
              {items.map((review) => (
                <li key={review.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold">{review.customerName}</p>
                      <Stars value={review.restaurantRating} className="text-sm" />
                    </div>
                    <span className="text-[11px] text-gray-400">
                      {formatDateTime(review.createdAt)}
                    </span>
                  </div>
                  {review.comment ? (
                    <p className="mt-1 text-sm text-gray-700">{review.comment}</p>
                  ) : null}
                  <ReplyForm review={review} />
                </li>
              ))}
            </ul>
          )}

          {meta && meta.totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 text-sm">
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
        </>
      )}
    </div>
  );
}
