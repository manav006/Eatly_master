export function RestaurantCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl bg-white p-3 shadow-sm">
      <div className="h-28 w-full rounded-lg bg-gray-200" />
      <div className="mt-3 h-4 w-2/3 rounded bg-gray-200" />
      <div className="mt-2 h-3 w-1/2 rounded bg-gray-200" />
    </div>
  );
}

export function RestaurantListSkeleton({ count = 4 }) {
  return (
    <div className="grid gap-3">
      {Array.from({ length: count }).map((_, index) => (
        <RestaurantCardSkeleton key={index} />
      ))}
    </div>
  );
}

export function ChipsSkeleton() {
  return (
    <div className="flex gap-2 overflow-hidden">
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-9 w-24 shrink-0 animate-pulse rounded-full bg-gray-200" />
      ))}
    </div>
  );
}

export function LineSkeleton({ className = '' }) {
  return <div className={`animate-pulse rounded bg-gray-200 ${className}`} />;
}
