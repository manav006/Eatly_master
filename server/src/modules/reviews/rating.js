import { Restaurant } from '../restaurants/model.js';
import { RiderProfile } from '../delivery/model.js';

// Atomically move a rating aggregate. ratingAvg is always derived from
// ratingSum / ratingCount in the same update pipeline, so two concurrent
// reviews can never leave the average inconsistent with its parts.
async function applyDelta(Model, filter, deltaSum, deltaCount) {
  if (!filter || (deltaSum === 0 && deltaCount === 0)) return;
  await Model.updateOne(filter, [
    {
      $set: {
        ratingSum: {
          $max: [0, { $add: [{ $ifNull: ['$ratingSum', 0] }, deltaSum] }],
        },
        ratingCount: {
          $max: [0, { $add: [{ $ifNull: ['$ratingCount', 0] }, deltaCount] }],
        },
      },
    },
    {
      $set: {
        ratingAvg: {
          $cond: [
            { $gt: ['$ratingCount', 0] },
            { $round: [{ $divide: ['$ratingSum', '$ratingCount'] }, 1] },
            0,
          ],
        },
      },
    },
  ]);
}

// direction = 1 when a review becomes visible, -1 when it is hidden/deleted.
export async function applyReviewRatings(review, direction) {
  await applyDelta(Restaurant, { _id: review.restaurant }, review.restaurantRating * direction, direction);
  if (review.rider && review.riderRating) {
    await applyDelta(RiderProfile, { user: review.rider }, review.riderRating * direction, direction);
  }
}

export { applyDelta };
