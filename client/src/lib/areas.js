export const AREA_PATHS = {
  customer: '/',
  rider: '/rider',
  restaurant: '/restaurant',
  admin: '/admin',
  where: '/where',
};

export const AREA_LABELS = {
  customer: 'Customer view',
  rider: 'Rider dashboard',
  restaurant: 'Restaurant dashboard',
  admin: 'Admin panel',
};

// Capabilities arrive from the server on /auth/otp/verify, /auth/me and
// /users/me: { isAdmin, isSuperAdmin, restaurant: {id,name,status}|null,
// rider: {status}|null }. Fall back to the areas list / platform role for
// older stored sessions until the next /users/me refresh lands.
export function capabilitiesForUser(user) {
  if (!user) return { isAdmin: false, isSuperAdmin: false, restaurant: null, rider: null };
  const caps = user.capabilities || {};
  const areas = Array.isArray(user.areas) ? user.areas : [];
  return {
    isAdmin: Boolean(caps.isAdmin ?? user.role === 'admin'),
    isSuperAdmin: Boolean(caps.isSuperAdmin ?? user.isSuperAdmin),
    restaurant:
      caps.restaurant ?? (areas.includes('restaurant') ? { id: null, name: null, status: null } : null),
    rider: caps.rider ?? (areas.includes('rider') ? { status: null } : null),
  };
}

export function isAdminUser(user) {
  return capabilitiesForUser(user).isAdmin;
}

// Areas this account can open, derived from capabilities. Everyone is a
// customer first; restaurant/rider capabilities and the admin flag add areas.
export function areasForUser(user) {
  if (!user) return [];
  const caps = capabilitiesForUser(user);
  const areas = ['customer'];
  if (caps.restaurant) areas.push('restaurant');
  if (caps.rider) areas.push('rider');
  if (caps.isAdmin) areas.push('admin');
  return areas;
}

export function hasExtraArea(user) {
  const caps = capabilitiesForUser(user);
  return Boolean(caps.isAdmin || caps.restaurant || caps.rider);
}

export function currentAreaForPath(pathname) {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/restaurant') || pathname.startsWith('/partner')) return 'restaurant';
  if (pathname.startsWith('/rider') || pathname.startsWith('/ride')) return 'rider';
  return 'customer';
}

// Where a freshly logged-in user should land by default. Everyone is a
// customer first, so the default home is the customer view; accounts with
// extra areas get the "Where to?" chooser at login instead.
export function defaultAreaPath() {
  return '/';
}

// May this account open the area at this path? The admin area needs the
// admin capability. Registration/dispatcher routes (restaurant/rider) stay
// reachable by plain customers so they can apply; the dispatchers show
// wizard/pending screens until a capability exists (the server enforces
// the real checks).
export function canAccessPath(pathname, user) {
  if (!user) return false;
  const caps = capabilitiesForUser(user);
  if (pathname.startsWith('/admin')) return caps.isAdmin;
  return true;
}

const REMEMBER_KEY = 'eatly-area-choice';

export function rememberedAreaFor(user) {
  try {
    const raw = localStorage.getItem(REMEMBER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const userId = user?.id || user?._id;
    if (!parsed || String(parsed.userId) !== String(userId)) return null;
    return areasForUser(user).includes(parsed.area) ? parsed.area : null;
  } catch {
    return null;
  }
}

export function rememberArea(user, area) {
  try {
    const userId = user?.id || user?._id;
    localStorage.setItem(REMEMBER_KEY, JSON.stringify({ userId: String(userId), area }));
  } catch {
    // Storage is best-effort (private mode etc.).
  }
}
