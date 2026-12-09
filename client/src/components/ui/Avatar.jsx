export default function Avatar({ name = '', src = '', size = 'md' }) {
  const sizes = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-lg',
  };
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

  if (src) {
    return <img src={src} alt={name} className={`${sizes[size]} rounded-full object-cover`} loading="lazy" />;
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${sizes[size]} shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700`}
    >
      {initials}
    </span>
  );
}
