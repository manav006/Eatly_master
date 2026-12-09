import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchRestaurant, fetchRestaurantMenu } from '../../api/discovery.js';
import { ChevronLeft, Clock, MapPin, Minus, Plus, Share2 } from 'lucide-react';
import { addCartItem, clearCart, updateCartItem, removeCartItem } from '../../api/cart.js';
import { useCart } from '../../lib/cartHooks.js';
import { useAuthStore } from '../../store/authStore.js';
import { useCurrentLocation } from '../../store/locationStore.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import FoodImage from '../../components/ui/FoodImage.jsx';
import RatingBadge from '../../components/ui/RatingBadge.jsx';
import VegIcon from '../../components/ui/VegIcon.jsx';
import { useToast } from '../../components/ui/Toast.jsx';
import FavoriteButton from '../../components/FavoriteButton.jsx';
import RestaurantReviewsSection from '../../components/RestaurantReviewsSection.jsx';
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

function groupSelectionCount(group, selectedAddons) {
  return group.addons.filter((addon) => selectedAddons.includes(addon._id)).length;
}

function CustomiseSheet({ item, restaurantId, adding, error, onAdd, onClose }) {
  const [selectedVariant, setSelectedVariant] = useState(item.variants?.[0]?._id || null);
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  const groups = item.addonGroups || [];
  const chosenVariant = item.variants?.find((variant) => variant._id === selectedVariant);

  function toggleAddon(addonId) {
    setSelectedAddons((current) =>
      current.includes(addonId) ? current.filter((id) => id !== addonId) : [...current, addonId]
    );
  }

  function isAddonDisabled(group, addon) {
    if (addon.isAvailable === false) return true;
    if (selectedAddons.includes(addon._id)) return false;
    return groupSelectionCount(group, selectedAddons) >= (group.maxSelect || 1);
  }

  const missingRequired = groups.some(
    (group) =>
      (group.minSelect || 0) > 0 &&
      groupSelectionCount(group, selectedAddons) < group.minSelect
  );

  const unitPrice =
    (chosenVariant ? chosenVariant.price : item.price) +
    groups.reduce(
      (sum, group) =>
        sum +
        group.addons
          .filter((addon) => selectedAddons.includes(addon._id))
          .reduce((inner, addon) => inner + addon.price, 0),
      0
    );
  const lineTotal = unitPrice * quantity;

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
            <VegIcon veg={item.isVeg} />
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
                  (pick {group.minSelect > 0 ? `${group.minSelect}-` : 'up to '}
                  {group.maxSelect}
                  {group.minSelect > 0 && group.minSelect !== group.maxSelect ? '' : ''})
                </span>
                {group.minSelect > 0 ? <span className="ml-1 text-eatly">required</span> : null}
              </h4>
              <ul className="mt-2 space-y-1">
                {group.addons.map((addon) => (
                  <li key={addon._id || addon.name}>
                    <label
                      className={`flex items-center justify-between rounded-lg border border-gray-200 p-3 text-sm ${
                        addon.isAvailable === false || isAddonDisabled(group, addon)
                          ? 'opacity-50'
                          : ''
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={selectedAddons.includes(addon._id)}
                          onChange={() => toggleAddon(addon._id)}
                          disabled={isAddonDisabled(group, addon)}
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

          <section className="mt-4">
            <h4 className="text-xs font-bold uppercase tracking-wide text-gray-500">Quantity</h4>
            <div className="mt-2 flex w-32 items-center justify-between rounded-lg border border-gray-200">
              <button
                type="button"
                className="px-3 py-1.5 text-lg font-bold text-eatly disabled:text-gray-300"
                onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <span className="text-sm font-bold">{quantity}</span>
              <button
                type="button"
                className="px-3 py-1.5 text-lg font-bold text-eatly disabled:text-gray-300"
                onClick={() => setQuantity((current) => Math.min(20, current + 1))}
                disabled={quantity >= 20}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </section>

          <section className="mt-4">
            <h4 className="text-xs font-bold uppercase tracking-wide text-gray-500">
              Note for the kitchen (optional)
            </h4>
            <input
              type="text"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={120}
              placeholder="e.g. less spicy, no onions"
              className="mt-2 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-eatly"
            />
          </section>

          {error ? (
            <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
          ) : null}

          <button
            type="button"
            disabled={adding || missingRequired}
            onClick={() =>
              onAdd({
                restaurantId,
                menuItemId: item.id,
                variantId: selectedVariant,
                addons: selectedAddons,
                quantity,
                note: note.trim(),
              })
            }
            className={`mt-6 flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-bold ${
              missingRequired
                ? 'cursor-not-allowed bg-gray-200 text-gray-500'
                : 'bg-eatly text-white disabled:opacity-60'
            }`}
          >
            <span>{missingRequired ? 'Pick the required options' : adding ? 'Adding...' : 'Add to cart'}</span>
            <span>{formatPaise(lineTotal)}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RestaurantPage() {
  const { restaurantId } = useParams();
  const navigate = useNavigate();
  const location = useCurrentLocation();
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [customiseItem, setCustomiseItem] = useState(null);
  const [activeCategory, setActiveCategory] = useState('');
  const [cartError, setCartError] = useState('');
  const [lastAddedId, setLastAddedId] = useState(null);
  const sectionRefs = useRef({});

  const detailQuery = useQuery({
    queryKey: ['restaurant', restaurantId, location?.lat, location?.lng],
    queryFn: () =>
      fetchRestaurant(restaurantId, location ? { lat: location.lat, lng: location.lng } : undefined),
    retry: false,
  });

  const menuQuery = useQuery({
    queryKey: ['menu', restaurantId],
    queryFn: () => fetchRestaurantMenu(restaurantId),
    retry: false,
  });

  const cartQuery = useCart();

  const addMutation = useMutation({
    mutationFn: (payload) => addCartItem(payload),
    onSuccess: (cart, variables) => {
      queryClient.setQueryData(['cart'], cart);
      setCustomiseItem(null);
      setCartError('');
      setLastAddedId(variables.menuItemId);
    },
    onError: async (error, variables) => {
      const status = error?.response?.status;
      const code = error?.response?.data?.error?.code;
      if (status === 401) {
        navigate('/login');
        return;
      }
      if (code === 'CART_RESTAURANT_MISMATCH') {
        const confirmed = window.confirm(
          `${error.response.data.error.message} Start a new cart with this restaurant?`
        );
        if (confirmed) {
          try {
            await clearCart();
            queryClient.setQueryData(['cart'], null);
            addMutation.mutate(variables);
          } catch (clearError) {
            setCartError(apiErrorMessage(clearError));
          }
        }
        return;
      }
      setCartError(apiErrorMessage(error));
    },
  });

  const quantityMutation = useMutation({
    mutationFn: ({ cartItemId, quantity }) =>
      quantity > 0 ? updateCartItem(cartItemId, quantity) : removeCartItem(cartItemId),
    onSuccess: (cart) => queryClient.setQueryData(['cart'], cart),
    onError: (error) => setCartError(apiErrorMessage(error)),
  });

  async function shareRestaurant() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: restaurant?.name || 'Eatly restaurant', url });
      } else {
        await navigator.clipboard.writeText(url);
        toast('Link copied to clipboard');
      }
    } catch {
      // User cancelled the share sheet or clipboard is unavailable.
    }
  }

  useEffect(() => {
    if (!lastAddedId) return undefined;
    const timer = setTimeout(() => setLastAddedId(null), 1500);
    return () => clearTimeout(timer);
  }, [lastAddedId]);

  const categories = menuQuery.data ?? [];
  const restaurant = detailQuery.data;
  const cart = cartQuery.data;

  const hasCustomise = useMemo(
    () =>
      (categories || []).some(
        (category) =>
          category.items.some((item) => item.variants?.length || item.addonGroups?.length)
      ),
    [categories]
  );

  function startAdd(payload) {
    if (!user) {
      setCustomiseItem(null);
      navigate('/login');
      return;
    }
    addMutation.mutate(payload);
  }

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
    <div className="mx-auto w-full max-w-shell">
      <div className="relative h-52 w-full overflow-hidden bg-ink-100 sm:h-64 sm:rounded-b-card">
        <FoodImage src={restaurant.coverUrl} alt={restaurant.name} />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900/40 to-transparent" />
        <button
          onClick={() => navigate(-1)}
          className="absolute left-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow"
          aria-label="Go back"
        >
          <ChevronLeft className="h-6 w-6" aria-hidden="true" />
        </button>
        {!restaurant.isOpen ? (
          <div className="absolute inset-x-0 bottom-0 bg-ink-900/70 px-4 py-2 text-center text-xs font-bold text-white">
            This restaurant is closed right now
          </div>
        ) : null}
      </div>

      <div className="border-b border-ink-100 bg-white px-4 py-4 shadow-card sm:mx-4 sm:mt-4 sm:rounded-card sm:border sm:px-6">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-extrabold tracking-tight text-ink-900">{restaurant.name}</h1>
          <div className="flex shrink-0 items-center gap-1.5">
            <RatingBadge rating={restaurant.ratingAvg} />
            <FavoriteButton restaurantId={restaurantId} />
            <button
              type="button"
              onClick={shareRestaurant}
              aria-label="Share this restaurant"
              className="flex h-11 w-11 items-center justify-center rounded-full text-ink-600 hover:bg-ink-100"
            >
              <Share2 className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mt-1 text-sm text-ink-500">
          {(restaurant.cuisines || []).join(', ')}
          {restaurant.ratingCount > 0 ? ` · ${restaurant.ratingCount} ratings` : ''}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-ink-600">
          {restaurant.etaMinutes != null ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-4 w-4 text-ink-400" aria-hidden="true" />
              {restaurant.etaMinutes} min delivery
            </span>
          ) : null}
          {restaurant.distanceKm != null ? (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4 text-ink-400" aria-hidden="true" />
              {restaurant.distanceKm} km away
            </span>
          ) : null}
          {restaurant.costForTwo ? <span>{formatPaise(restaurant.costForTwo)} for two</span> : null}
          {restaurant.minOrder ? <span>Min order {formatPaise(restaurant.minOrder)}</span> : null}
          <span className={restaurant.isOpen ? 'font-semibold text-green-700' : 'font-semibold text-red-600'}>
            {restaurant.isOpen ? 'Open now' : 'Closed'}
          </span>
        </div>
        {restaurant.address ? (
          <p className="mt-1.5 text-sm text-ink-500">
            {[restaurant.address.line1, restaurant.address.city, restaurant.address.pincode]
              .filter(Boolean)
              .join(', ')}
          </p>
        ) : null}
        {restaurant.description ? (
          <p className="mt-2 max-w-2xl text-sm text-ink-600">{restaurant.description}</p>
        ) : null}
      </div>

      {cartError ? (
        <div className="mx-4 mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{cartError}</div>
      ) : null}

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
          <div className="px-4 pb-24 pt-2 lg:grid lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-8">
            <div className="no-scrollbar sticky top-[168px] z-30 -mx-4 flex gap-2 overflow-x-auto border-b border-ink-100 bg-white/95 px-4 py-2 backdrop-blur md:top-16 lg:hidden">
              {categories.map((category) => (
                <button
                  key={String(category.id)}
                  onClick={() => scrollToCategory(category)}
                  className={`min-h-10 shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                    activeCategory === String(category.id)
                      ? 'bg-brand-600 text-white'
                      : 'bg-ink-100 text-ink-600'
                  }`}
                >
                  {category.name}
                </button>
              ))}
            </div>

            <aside className="sticky top-20 hidden self-start lg:block" aria-label="Menu categories">
              <div className="rounded-card border border-ink-100 bg-white p-2 shadow-card">
                {categories.map((category) => (
                  <button
                    key={String(category.id)}
                    onClick={() => scrollToCategory(category)}
                    className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold ${
                      activeCategory === String(category.id)
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-ink-700 hover:bg-ink-50'
                    }`}
                  >
                    <span>{category.name}</span>
                    <span className="text-xs font-medium text-ink-400">{category.items.length}</span>
                  </button>
                ))}
              </div>
            </aside>

            <div className="min-w-0">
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
                    {category.items.map((item) => {
                      const customisable = Boolean(
                        item.variants?.length || item.addonGroups?.length
                      );
                      const addingThis =
                        addMutation.isPending && addMutation.variables?.menuItemId === item.id;
                      const justAdded = lastAddedId === item.id;
                      const simpleLine = !customisable
                        ? (cart?.items || []).find(
                            (line) =>
                              String(line.menuItem?.id || line.menuItem?._id || '') === String(item.id) &&
                              !line.variant &&
                              !(line.addons?.length)
                          )
                        : null;
                      return (
                        <li key={String(item.id)} className="flex items-start gap-3 py-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <VegIcon veg={item.isVeg} />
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
                            {customisable ? (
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
                          <div className="flex w-24 shrink-0 flex-col items-stretch gap-2">
                            <div className="h-24 w-24 overflow-hidden rounded-xl bg-ink-100">
                              <FoodImage src={item.imageUrl} alt={item.name} />
                            </div>
                            {item.isAvailable ? (
                              customisable ? (
                                <button
                                  onClick={() => setCustomiseItem(item)}
                                  disabled={addingThis}
                                  className="min-h-10 rounded-lg border border-brand-600 bg-white px-3 text-xs font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-60"
                                >
                                  {addingThis ? 'Adding…' : 'Customise'}
                                </button>
                              ) : simpleLine ? (
                                <div className="flex min-h-10 items-center justify-between rounded-lg bg-brand-600 px-1 text-white shadow">
                                  <button
                                    type="button"
                                    aria-label={simpleLine.quantity === 1 ? `Remove ${item.name}` : `Decrease quantity of ${item.name}`}
                                    disabled={quantityMutation.isPending}
                                    onClick={() =>
                                      quantityMutation.mutate({
                                        cartItemId: simpleLine.id,
                                        quantity: simpleLine.quantity - 1,
                                      })
                                    }
                                    className="flex h-10 w-9 items-center justify-center disabled:opacity-50"
                                  >
                                    <Minus className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                  <span className="text-sm font-bold">{simpleLine.quantity}</span>
                                  <button
                                    type="button"
                                    aria-label={`Increase quantity of ${item.name}`}
                                    disabled={quantityMutation.isPending || simpleLine.quantity >= 20}
                                    onClick={() =>
                                      quantityMutation.mutate({
                                        cartItemId: simpleLine.id,
                                        quantity: simpleLine.quantity + 1,
                                      })
                                    }
                                    className="flex h-10 w-9 items-center justify-center disabled:opacity-50"
                                  >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() =>
                                    startAdd({
                                      restaurantId,
                                      menuItemId: item.id,
                                      variantId: null,
                                      addons: [],
                                      quantity: 1,
                                      note: '',
                                    })
                                  }
                                  disabled={addingThis}
                                  className={`min-h-10 rounded-lg border bg-white px-3 text-xs font-bold shadow-sm disabled:opacity-60 ${
                                    justAdded
                                      ? 'border-green-600 bg-green-50 text-green-700'
                                      : 'border-brand-600 text-brand-700 hover:bg-brand-50'
                                  }`}
                                >
                                  {justAdded ? '✓ Added' : addingThis ? 'Adding…' : 'ADD +'}
                                </button>
                              )
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ))}
            {!hasCustomise ? null : (
              <p className="pb-4 text-center text-[11px] text-ink-400">
                Choose a size or add-ons to customise an item.
              </p>
            )}
            </div>
          </div>
        </>
      )}

      <RestaurantReviewsSection
        restaurantId={restaurantId}
        ratingAvg={restaurant.ratingAvg}
        ratingCount={restaurant.ratingCount}
      />

      {cart?.items?.length ? (
        <div className="fixed inset-x-0 bottom-20 z-40 px-4 md:bottom-5">
          <button
            onClick={() => navigate('/cart')}
            className="mx-auto flex min-h-12 w-full max-w-lg items-center justify-between rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-pop hover:bg-brand-700"
          >
            <span>
              View cart · {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
            </span>
            <span>{formatPaise(cart.subtotal)}</span>
          </button>
        </div>
      ) : null}

      {customiseItem ? (
        <CustomiseSheet
          item={customiseItem}
          restaurantId={restaurantId}
          adding={addMutation.isPending}
          error={cartError}
          onAdd={startAdd}
          onClose={() => setCustomiseItem(null)}
        />
      ) : null}
    </div>
  );
}
