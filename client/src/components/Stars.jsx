// Star display and picker used by customer reviews, restaurant replies and admin moderation.
export function Stars({ value = 0, className = '' }) {
  const rounded = Math.round(Number(value) || 0);
  return (
    <span className={`inline-flex items-center gap-0.5 text-amber-500 ${className}`} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <span key={star} aria-hidden className={star <= rounded ? '' : 'text-gray-300'}>
          ★
        </span>
      ))}
    </span>
  );
}

export function StarPicker({ label, value, onChange, required = false }) {
  return (
    <div>
      <p className="text-sm font-semibold text-gray-700">
        {label} {required ? <span className="text-eatly">*</span> : null}
      </p>
      <div className="mt-1 flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => onChange(star)}
            aria-label={`${star} star${star === 1 ? '' : 's'}`}
            className={`text-3xl leading-none transition ${
              star <= (value || 0) ? 'text-amber-500' : 'text-gray-300 hover:text-amber-300'
            }`}
          >
            ★
          </button>
        ))}
      </div>
    </div>
  );
}
