import { Star } from 'lucide-react';

export default function RatingBadge({ rating, className = '' }) {
  if (!rating || rating <= 0) return null;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md bg-green-700 px-1.5 py-0.5 text-xs font-bold text-white ${className}`}
      aria-label={`Rated ${rating.toFixed(1)} out of 5`}
    >
      <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      {rating.toFixed(1)}
    </span>
  );
}
