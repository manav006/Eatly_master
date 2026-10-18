export const ROLES = {
  CUSTOMER: 'customer',
  RESTAURANT_OWNER: 'restaurant_owner',
  RESTAURANT_STAFF: 'restaurant_staff',
  RIDER: 'rider',
  ADMIN: 'admin',
};

export const AREA_ROLES = {
  customer: [ROLES.CUSTOMER],
  restaurant: [ROLES.RESTAURANT_OWNER, ROLES.RESTAURANT_STAFF],
  rider: [ROLES.RIDER],
  admin: [ROLES.ADMIN],
};

export function areaPathForRole(role) {
  if (role === ROLES.RESTAURANT_OWNER || role === ROLES.RESTAURANT_STAFF) return '/restaurant';
  if (role === ROLES.RIDER) return '/rider';
  if (role === ROLES.ADMIN) return '/admin';
  return '/';
}
