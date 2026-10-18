export const API_PREFIX = '/api/v1';

export const ROLES = {
  CUSTOMER: 'customer',
  RESTAURANT_OWNER: 'restaurant_owner',
  RESTAURANT_STAFF: 'restaurant_staff',
  RIDER: 'rider',
  ADMIN: 'admin',
};

export const RESTAURANT_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended',
};

export const DOCUMENT_TYPES = {
  FSSAI: 'fssai',
  GST: 'gst',
  PAN: 'pan',
  BANK_PROOF: 'bank_proof',
  OTHER: 'other',
};

export const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
];

export const DEFAULT_COMMISSION_PCT = 20;
export const DEFAULT_GST_PCT = 5;
