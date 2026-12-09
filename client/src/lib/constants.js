// Platform role only. Everyone is a customer first; restaurant and rider
// are capabilities derived from their documents (see lib/areas.js).
export const ROLES = {
  CUSTOMER: 'customer',
  ADMIN: 'admin',
};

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
