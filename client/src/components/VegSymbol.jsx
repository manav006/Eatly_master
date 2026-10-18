export default function VegSymbol({ isVeg, size = 'sm' }) {
  const boxSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const dotSize = size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2';
  const color = isVeg ? 'border-green-600' : 'border-red-600';
  const dot = isVeg ? 'bg-green-600' : 'bg-red-600';
  return (
    <span
      className={`inline-flex items-center justify-center rounded-sm border-2 ${boxSize} ${color}`}
      title={isVeg ? 'Veg' : 'Non-veg'}
    >
      <span className={`rounded-full ${dotSize} ${dot}`} />
    </span>
  );
}
