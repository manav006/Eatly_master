import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { submitOrderReview } from '../api/engagement.js';
import { apiErrorMessage } from '../lib/apiError.js';
import { StarPicker, Stars } from './Stars.jsx';

export default function ReviewSheet({ order, open, onClose }) {
  const queryClient = useQueryClient();
  const [restaurantRating, setRestaurantRating] = useState(0);
  const [riderRating, setRiderRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      submitOrderReview(order.id, {
        restaurantRating,
        ...(order.rider && riderRating ? { riderRating } : {}),
        ...(comment.trim() ? { comment: comment.trim() } : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', order.id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['restaurant-reviews'] });
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  if (!open) return null;

  const alreadyReviewed = order.review || mutation.isSuccess;
  const review = order.review;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <button className="absolute inset-0 bg-black/50" onClick={onClose} aria-label="Close" />
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 pb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Rate your order</h2>
          <button onClick={onClose} className="text-xl text-gray-500" aria-label="Close">
            ✕
          </button>
        </div>

        {alreadyReviewed ? (
          <div className="mt-6 rounded-xl bg-green-50 p-5 text-center">
            <p className="text-lg font-bold text-green-800">Thanks for rating!</p>
            <div className="mt-2 flex flex-col items-center gap-1 text-sm text-green-900">
              <Stars value={review?.restaurantRating ?? restaurantRating} />
              {review?.riderRating ? <Stars value={review.riderRating} /> : null}
            </div>
            {review?.comment ? <p className="mt-2 text-sm text-green-900">{review.comment}</p> : null}
          </div>
        ) : (
          <>
            <p className="mt-1 text-sm text-gray-500">{order.restaurant?.name}</p>

            <div className="mt-4 space-y-4">
              <StarPicker
                label="How was the food?"
                value={restaurantRating}
                onChange={setRestaurantRating}
                required
              />
              {order.rider ? (
                <StarPicker
                  label={`How was your delivery partner${order.rider.name ? ` (${order.rider.name})` : ''}?`}
                  value={riderRating}
                  onChange={setRiderRating}
                />
              ) : null}

              <label className="block">
                <span className="text-sm font-semibold text-gray-700">Comment (optional)</span>
                <textarea
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Tell others what you liked…"
                  className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-eatly"
                />
                <span className="mt-0.5 block text-right text-[11px] text-gray-400">
                  {comment.length}/500
                </span>
              </label>

              {error ? (
                <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
              ) : null}

              <button
                type="button"
                disabled={!restaurantRating || mutation.isPending}
                onClick={() => mutation.mutate()}
                className="w-full rounded-xl bg-eatly px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
              >
                {mutation.isPending ? 'Submitting…' : 'Submit rating'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
