export const ORDER_STATUS_OPTIONS = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'RIDER_ASSIGNED',
  'PICKED_UP',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
];

export const RIDER_STATUS_OPTIONS = ['pending', 'approved', 'rejected', 'blocked'];

// Settings grouped for the admin form. `unit` decides the input and the
// conversion back to the server value (money is sent in integer paise).
export const SETTING_GROUPS = [
  {
    title: 'Fees and delivery',
    fields: [
      { key: 'platformFee', label: 'Platform fee', unit: 'money' },
      { key: 'deliveryFeeBase', label: 'Delivery fee (first km block)', unit: 'money' },
      { key: 'deliveryFeeBaseKm', label: 'Delivery base distance', unit: 'km' },
      { key: 'deliveryFeePerExtraKm', label: 'Delivery fee per extra km', unit: 'money' },
      { key: 'minOrder', label: 'Minimum order', unit: 'money' },
    ],
  },
  {
    title: 'Commission',
    fields: [{ key: 'defaultCommissionPct', label: 'Default commission', unit: 'percent' }],
  },
  {
    title: 'Rider pay and matching',
    fields: [
      { key: 'riderBasePay', label: 'Rider base pay', unit: 'money' },
      { key: 'riderPerKm', label: 'Rider pay per km', unit: 'money' },
      { key: 'riderSearchRadiusKm', label: 'Rider search radius', unit: 'km' },
      { key: 'riderOfferTimeoutSec', label: 'Offer timeout', unit: 'seconds' },
      { key: 'riderAlertMin', label: 'Alert admin after', unit: 'minutes' },
    ],
  },
  {
    title: 'Service area and timeouts',
    fields: [
      { key: 'serviceRadiusKm', label: 'Restaurant service radius', unit: 'km' },
      { key: 'acceptTimeoutMin', label: 'Restaurant accept timeout', unit: 'minutes' },
    ],
  },
];

export const SETTING_LABELS = Object.fromEntries(
  SETTING_GROUPS.flatMap((group) => group.fields.map((field) => [field.key, field.label]))
);
