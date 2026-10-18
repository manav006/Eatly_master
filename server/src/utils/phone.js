export function normalizePhone(input) {
  const digits = String(input || '').replace(/\D/g, '');
  const lastTen = digits.slice(-10);
  return `+91${lastTen}`;
}
