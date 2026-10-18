export function formatPaise(paise) {
  const value = Number(paise || 0) / 100;
  return `₹${value.toFixed(value % 1 === 0 ? 0 : 2)}`;
}

export function paiseToRupees(paise) {
  return String(Number(paise || 0) / 100);
}

export function rupeesToPaise(rupees) {
  const value = Number(rupees);
  if (Number.isNaN(value)) return 0;
  return Math.round(value * 100);
}

const STATUS_CHIPS = {
  PAYMENT_PENDING: 'bg-amber-100 text-amber-700',
  PAYMENT_FAILED: 'bg-red-100 text-red-700',
  PLACED: 'bg-blue-100 text-blue-700',
  ACCEPTED: 'bg-indigo-100 text-indigo-700',
  PREPARING: 'bg-purple-100 text-purple-700',
  READY: 'bg-cyan-100 text-cyan-700',
  RIDER_ASSIGNED: 'bg-teal-100 text-teal-700',
  PICKED_UP: 'bg-emerald-100 text-emerald-700',
  DELIVERED: 'bg-green-100 text-green-700',
  CANCELLED: 'bg-gray-200 text-gray-600',
  REJECTED: 'bg-red-100 text-red-700',
};

export function statusChipClass(status) {
  return STATUS_CHIPS[status] || 'bg-gray-100 text-gray-600';
}

export function statusLabel(status) {
  return String(status || '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function formatDateTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
