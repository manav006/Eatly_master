export const API_PREFIX = '/api/v1';

// Bump this when the Terms or Privacy text changes; users must accept again.
export const TERMS_VERSION = '2026-12-07';

// Bump this when the API changes shape; shown on /health and in Swagger.
export const APP_VERSION = '0.1.0';

// Platform role only. Restaurant ownership and rider status are
// capabilities derived from restaurant/rider documents, never stored roles.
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
  PLACED: 'PLACED',
  ACCEPTED: 'ACCEPTED',
  PREPARING: 'PREPARING',
  READY: 'READY',
  RIDER_ASSIGNED: 'RIDER_ASSIGNED',
  PICKED_UP: 'PICKED_UP',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  REJECTED: 'REJECTED',
};

export const RIDER_KYC_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  BLOCKED: 'blocked',
};

export const VEHICLE_TYPES = ['bike', 'scooter', 'cycle', 'car'];

export const DELIVERY_STATUS = {
  SEARCHING: 'searching',
  ASSIGNED: 'assigned',
  REACHED_RESTAURANT: 'reached_restaurant',
  PICKED_UP: 'picked_up',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
};

export const OFFER_RESPONSE = {
  PENDING: 'pending',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  EXPIRED: 'expired',
};

export const RIDER_KYC_DOCUMENT_TYPES = ['selfie', 'licence', 'vehicle_rc', 'id_proof', 'other'];
