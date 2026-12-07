// Strip HTML tags and collapse whitespace so user-written text (review
// comments, replies) is stored as plain text and can never inject markup.
export function sanitizePlainText(value, maxLength = 500) {
  if (value === undefined || value === null) return '';
  const withoutTags = String(value).replace(/<[^>]*>/g, ' ');
  const decoded = withoutTags
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
  // The entity decode above can rebuild a tag (e.g. "&lt;b&gt;"), so strip once more.
  return decoded
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

// "Asha Customer" -> "Asha C."  Never exposes phone or email.
export function publicCustomerName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Eatly customer';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
