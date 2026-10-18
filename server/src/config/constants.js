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

export const ORDER_STATUS = {
  PAYMENT_PENDING: 'PAYMENT_PENDING',
  PLACED: 'PLACED',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  RIDER_ASSIGNED: 'RIDER_ASSIGNED',
  PICKED_UP: 'PICKED_UP',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
  PAYMENT_FAILED: 'PAYMENT_FAILED',
};

export const PAYMENT_METHOD = {
  ONLINE: 'online',
  COD: 'cod',
};

export const PAYMENT_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  COD_PENDING: 'cod_pending',
  COD_COLLECTED: 'cod_collected',
};
