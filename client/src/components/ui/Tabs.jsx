export default function Tabs({ options, value, onChange, className = '' }) {
  return (
    <div className={`flex rounded-xl bg-ink-100 p-1 ${className}`} role="tablist" aria-label="Tabs">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          aria-selected={value === option.value}
          onClick={() => onChange(option.value)}
          className={`min-h-11 flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition ${
            value === option.value ? 'bg-white text-brand-600 shadow-sm' : 'text-ink-500 hover:text-ink-800'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
