export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function uniqueSlug(name, suffix) {
  const base = slugify(name) || 'restaurant';
  const tail = suffix || Math.random().toString(36).slice(2, 7);
  return `${base}-${tail}`;
}
