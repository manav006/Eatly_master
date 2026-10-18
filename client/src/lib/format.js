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
