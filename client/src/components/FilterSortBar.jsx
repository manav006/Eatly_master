export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'rating', label: 'Rating' },
  { value: 'time', label: 'Delivery time' },
  { value: 'cost', label: 'Cost: low to high' },
];

export default function FilterSortBar({ filters, onChange, sort, onSortChange }) {
  return (
    <div className="sticky top-0 z-30 border-b border-gray-100 bg-white px-4 py-2">
      <div className="flex items-center gap-2 overflow-x-auto">
        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-gray-300 px-3 py-1.5 text-xs font-medium">
          <input
            type="checkbox"
            checked={filters.veg}
            onChange={(event) => onChange({ ...filters, veg: event.target.checked })}
            className="h-3.5 w-3.5 accent-green-600"
          />
          Veg only
        </label>
        <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-gray-300 px-3 py-1.5 text-xs font-medium">
          <input
            type="checkbox"
            checked={filters.rating4Plus}
            onChange={(event) => onChange({ ...filters, rating4Plus: event.target.checked })}
            className="h-3.5 w-3.5 accent-eatly"
          />
          Rating 4+
        </label>
        <select
          value={sort}
          onChange={(event) => onSortChange(event.target.value)}
          className="shrink-0 rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
