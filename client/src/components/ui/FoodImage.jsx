import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

// Dish/restaurant image with a graceful gradient placeholder when the image
// is missing or fails to load. Fixed aspect ratio via the parent wrapper.
export default function FoodImage({ src, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false);
  const showPlaceholder = !src || failed;

  if (showPlaceholder) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-100 via-brand-50 to-ink-100 text-brand-300 ${className}`}
      >
        <UtensilsCrossed className="h-10 w-10" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
