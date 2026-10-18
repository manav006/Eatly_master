import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchRestaurant, fetchRestaurantMenu } from '../../api/discovery.js';
import { useCurrentLocation } from '../../store/locationStore.js';
import VegSymbol from '../../components/VegSymbol.jsx';
import { LineSkeleton } from '../../components/Skeletons.jsx';
import { ErrorState } from '../../components/States.jsx';
import { formatPaise } from '../../lib/format.js';

function priceLabel(item) {
  const base = formatPaise(item.price);
  if (item.variants?.length) {
    const cheapest = Math.min(...item.variants.map((variant) => variant.price));
    return `from ${formatPaise(cheapest)}`;
  }
  return base;
}

function CustomiseSheet({ item, onClose }) {
  const [selectedVariant, setSelectedVariant] = useState(item.variants?.[0]?._id || null);
  const [selectedAddons, setSelectedAddons] = useState([]);

  const groups = item.addonGroups || [];
  const chosenVariant = item.variants?.find((variant) => variant._id === selectedVariant);

  function toggleAddon(addonId) {
    setSelectedAddons((current) =>
      current.includes(addonId) ? current.filter((id) => id !== addonId) : [...current, addonId]
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <button className="absolute inset-0 bg-black/50" onClick={onClose} aria-label="Close" />
      <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white pb-6">
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3">
          <h3 className="text-base font-bold">Customise</h3>
          <button onClick={onClose} className="text-xl text-gray-500" aria-label="Close">
            ✕
          </button>
        </div>

        <div className="px-4 py-3">
          <div className="flex items-center gap-2">
            <VegSymbol isVeg={item.isVeg} />
            <p className="text-sm font-semibold">{item.name}</p>
          </div>
          {item.description ? (
            <p className="mt-1 text-xs text-gray-500">{item.description}</p>
          ) : null}

          {item.variants?.length ? (
            <section className="mt-4">
              <h4 className="text-xs font-bold uppercase tracking-wide text-gray-500">
                Choose a size <span className="text-eatly">(required)</span>
              </h4>
              <ul className="mt-2 space-y-1">
                {item.variants.map((variant) => (
                  <li key={variant._id}>
                    <label
                      className={`flex cursor-pointer items-center justify-between rounded-lg border p-3 text-sm ${
                        selectedVariant === variant._id ? 'border-eatly bg-eatly/5' : 'border-gray-200'
                      } ${variant.isAvailable === false ? 'opacity-50' : ''}`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="variant"
                          checked={selectedVariant === variant._id}
                          onChange={() => setSelectedVariant(variant._id)}
                          disabled={variant.isAvailable === false}
                          className="accent-eatly"
                        />
                        {variant.name}
                        {variant.isAvailable === false ? (
                          <span className="text-[10px] font-semibold text-gray-400">Unavailable</span>
                        ) : null}
                      </span>
                      <span className="text-gray-700">{formatPaise(variant.price)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {groups.map((group) => (
            <section key={group._id || group.name} className="mt-4">
              <h4 className="text-xs font-bold uppercase tracking-wide text-gray-500">
                {group.name}
                <span className="ml-1 font-normal text-gray-400">
                  (pick up to {group.maxSelect})
                </span>
              </h4>
              <ul className="mt-2 space-y-1">
                {group.addons.map((addon) => (
                  <li key={addon._id || addon.name}>
                    <label
                      className={`flex cursor-pointer items-center justify-between rounded-lg border border-gray-200 p-3 text-sm ${
                        addon.isAvailable === false ? 'opacity-50' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedAddons.includes(addon._id)}
                          onChange={() => toggleAddon(addon._id)}
                          disabled={addon.isAvailable === false}
                          className="accent-eatly"
                        />
                        {addon.name}
                      </span>
                      <span className="text-gray-700">+{formatPaise(addon.price)}</span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <button
            disabled
            className="mt-6 w-full cursor-not-allowed rounded-xl bg-gray-200 py-3 text-sm font-bold text-gray-500"
          >
            Adding to cart comes in Phase 4
          </button>
          {chosenVariant ? (
            <p className="mt-2 text-center text-xs text-gray-400">
              Selected: {chosenVariant.name} at {formatPaise(chosenVariant.price)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function RestaurantPage() {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const location = useCurrentLocation();
  const [customiseItem, setCustomiseItem] = useState(null);
  const [activeCategory, setActiveCategory] = useState('');
  const sectionRefs = useRef({});

  const detailQuery = useQuery({
    queryKey: ['restaurant', restaurantId, location.lat, location.lng],
    queryFn: () =>
      fetchRestaurant(restaurantId, { lat: location.lat, lng: location.lng }),
    retry: false,
  });

  const menuQuery = useQuery({
    queryKey: ['menu', restaurantId],
    queryFn: () => fetchRestaurantMenu(restaurantId),
    retry: false,
  });

  const categories = menuQuery.data ?? [];
  const restaurant = detailQuery.data;

  const hasCustomise = useMemo(
    () =>
      (categories || []).some(
        (category) =>
          category.items.some((item) => item.variants?.length || item.addonGroups?.length)
      ),
    [categories]
  );

  function scrollToCategory(category) {
    setActiveCategory(category.id);
    sectionRefs.current[String(category.id)]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (detailQuery.isError) {
    const status = detailQuery.error?.response?.status;
    return (
      <div className="px-4 py-8">
        <ErrorState
          message={
            status === 404
              ? 'This restaurant does not exist or is not available right now.'
              : 'Could not load this restaurant.'
          }
          onRetry={() => detailQuery.refetch()}
        />
        <button onClick={() => navigate(-1)} className="mt-4 w-full text-sm font-semibold text-eatly">
          Go back
        </button>
      </div>
    );
  }

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-3 px-4 py-4">
        <LineSkeleton className="h-40 w-full rounded-xl" />
        <LineSkeleton className="h-5 w-2/3" />
        <LineSkeleton className="h-4 w-1/2" />
        <LineSkeleton className="h-32 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div>
      <div className="relative h-44 w-full bg-gray-200">
        {restaurant.coverUrl ? (
          <img src={restaurant.coverUrl} alt={restaurant.name} className="h-full w-full object-cover" />
        ) : null}
        <button
          onClick={() => navigate(-1)}
          className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-lg shadow"
          aria-label="Back"
        >
          ←
        </button>
        {!restaurant.isOpen ? (
          <div className="absolute inset-x-0 bottom-0 bg-black/60 px-4 py-2 text-center text-xs font-bold text-white">
            This restaurant is closed right now
          </div>
        ) : null}
      </div>

      <div className="border-b border-gray-100 bg-white px-4 py-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-extrabold">{restaurant.name}</h1>
          {restaurant.ratingAvg > 0 ? (
            <span className="flex shrink-0 items-center gap-1 rounded bg-green-600 px-2 py-1 text-sm font-bold text-white">
              ★ {restaurant.ratingAvg.toFixed(1)}
              {restaurant.ratingCount > 0 ? (
                <span className="text-[10px] font-normal">({restaurant.ratingCount})</span>
              ) : null}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm text-gray-500">{(restaurant.cuisines || []).join(', ')}</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
          {restaurant.etaMinutes != null ? <span>{restaurant.etaMinutes} min delivery</span> : null}
          {restaurant.distanceKm != null ? <span>{restaurant.distanceKm} km away</span> : null}
          {restaurant.costForTwo ? <span>{formatPaise(restaurant.costForTwo)} for two</span> : null}
          {restaurant.minOrder ? <span>Min order {formatPaise(restaurant.minOrder)}</span> : null}
        </div>
        {restaurant.description ? (
          <p className="mt-2 text-sm text-gray-600">{restaurant.description}</p>
        ) : null}
      </div>

      {menuQuery.isLoading ? (
        <div className="space-y-3 px-4 py-4">
          <LineSkeleton className="h-4 w-24" />
          <LineSkeleton className="h-16 w-full" />
          <LineSkeleton className="h-16 w-full" />
          <LineSkeleton className="h-16 w-full" />
        </div>
      ) : menuQuery.isError ? (
        <div className="px-4 py-6">
          <ErrorState message="Could not load the menu." onRetry={() => menuQuery.refetch()} />
        </div>
      ) : categories.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-gray-400">
          This restaurant has not added its menu yet.
        </p>
      ) : (
        <>
          <div className="sticky top-0 z-30 flex gap-2 overflow-x-auto border-b border-gray-100 bg-white px-4 py-2">
            {categories.map((category) => (
              <button
                key={String(category.id)}
                onClick={() => scrollToCategory(category)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  activeCategory === String(category.id)
                    ? 'bg-eatly text-white'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>

          <div className="px-4 py-2">
            {categories.map((category) => (
              <section
                key={String(category.id)}
                ref={(element) => {
                  sectionRefs.current[String(category.id)] = element;
                }}
                className="py-3"
              >
                <h2 className="text-sm font-bold uppercase tracking-wide text-gray-500">
                  {category.name} ({category.items.length})
                </h2>
                {category.items.length === 0 ? (
                  <p className="mt-2 text-xs text-gray-400">No items in this category yet.</p>
                ) : (
                  <ul className="mt-2 divide-y divide-gray-100">
                    {category.items.map((item) => (
                      <li key={String(item.id)} className="flex items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <VegSymbol isVeg={item.isVeg} />
                            <p className="truncate text-sm font-semibold">{item.name}</p>
                            {item.isBestseller ? (
                              <span className="shrink-0 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-600">
                                Bestseller
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-sm font-medium text-gray-700">{priceLabel(item)}</p>
                          {item.description ? (
                            <p className="mt-0.5 line-clamp-2 text-xs text-gray-500">{item.description}</p>
                          ) : null}
                          {item.variants?.length || item.addonGroups?.length ? (
                            <p className="mt-1 text-[11px] font-medium text-gray-400">
                              Customisable
                            </p>
                          ) : null}
                          {!item.isAvailable ? (
                            <span className="mt-1 inline-block rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-bold text-gray-500">
                              Out of stock
                            </span>
                          ) : null}
                        </div>
                        <div className="flex w-20 shrink-0 flex-col items-end gap-2">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt=""
                              className="h-16 w-16 rounded-lg object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="h-16 w-16 rounded-lg bg-gray-100" />
                          )}
                          {item.isAvailable ? (
                            <button
                              onClick={() =>
                                item.variants?.length || item.addonGroups?.length
                                  ? setCustomiseItem(item)
                                  : undefined
                              }
                              className={`rounded-lg border px-3 py-1 text-xs font-bold ${
                                item.variants?.length || item.addonGroups?.length
                                  ? 'border-eatly text-eatly'
                                  : 'cursor-not-allowed border-gray-200 text-gray-400'
                              }`}
                            >
                              {item.variants?.length || item.addonGroups?.length
                                ? 'Customise'
                                : 'Add - Phase 4'}
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
            {!hasCustomise ? null : (
              <p className="pb-4 text-center text-[11px] text-gray-400">
                Variant and add-on selection is a preview. Cart arrives in Phase 4.
              </p>
            )}
          </div>
        </>
      )}

      {customiseItem ? <CustomiseSheet item={customiseItem} onClose={() => setCustomiseItem(null)} /> : null}
    </div>
  );
}
