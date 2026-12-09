export default function VegIcon({ veg = true, label }) {
  const color = veg ? 'border-green-700' : 'border-red-800';
  const fill = veg ? 'bg-green-700' : 'bg-red-800';
  const text = label || (veg ? 'Pure veg' : 'Non-veg');
  return (
    <span
      role="img"
      aria-label={text}
      title={text}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border-2 bg-white ${color}`}
    >
      <span className={`h-2.5 w-2.5 rounded-full ${fill}`} />
    </span>
  );
}
