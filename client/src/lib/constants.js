export const ROLES = {
  CUSTOMER: 'customer',
  RESTAURANT_OWNER: 'restaurant_owner',
  RESTAURANT_STAFF: 'restaurant_staff',
  RIDER: 'rider',
  ADMIN: 'admin',
};

export const AREA_ROLES = {
  customer: [ROLES.CUSTOMER],
  // Profile is personal to every signed-in user (owners/riders included);
  // ordering routes stay customer-only on the server.
  profile: [ROLES.CUSTOMER, ROLES.RESTAURANT_OWNER, ROLES.RESTAURANT_STAFF, ROLES.RIDER, ROLES.ADMIN],
  restaurant: [ROLES.CUSTOMER, ROLES.RESTAURANT_OWNER, ROLES.RESTAURANT_STAFF],
  // Customers must reach rider registration; RiderHome shows the wizard
  // until a profile exists. Rider APIs stay rider-only on the server.
  rider: [ROLES.CUSTOMER, ROLES.RIDER],
  admin: [ROLES.ADMIN],
};

export function areaPathForRole(role) {
  if (role === ROLES.RESTAURANT_OWNER || role === ROLES.RESTAURANT_STAFF) return '/restaurant';
  if (role === ROLES.RIDER) return '/rider';
  if (role === ROLES.ADMIN) return '/admin';
  return '/';
}

export const RESTAURANT_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended',
};

export const DOCUMENT_TYPES = [
  { value: 'fssai', label: 'FSSAI licence', required: true },
  { value: 'gst', label: 'GST certificate' },
  { value: 'pan', label: 'PAN card' },
  { value: 'bank_proof', label: 'Bank proof (cancelled cheque)' },
];

export const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export function defaultHours() {
  return WEEKDAYS.map((day) => ({ day, open: '09:00', close: '22:00', isClosed: false }));
}

export const STATUS_LABELS = {
  pending: 'Pending review',
  approved: 'Approved',
  rejected: 'Rejected',
  suspended: 'Suspended',
};

// Keep in sync with server/src/config/constants.js TERMS_VERSION.
export const TERMS_VERSION = '2026-12-07';

export const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'support@eatly.in';
export const SUPPORT_PHONE = import.meta.env.VITE_SUPPORT_PHONE || '+91 90000 00000';
