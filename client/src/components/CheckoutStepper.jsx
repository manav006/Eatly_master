import { Check } from 'lucide-react';

const STEPS = ['Cart', 'Address', 'Confirm'];

export default function CheckoutStepper({ active = 0 }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Checkout progress">
      {STEPS.map((label, index) => {
        const state = index < active ? 'done' : index === active ? 'current' : 'upcoming';
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                state === 'done'
                  ? 'bg-green-600 text-white'
                  : state === 'current'
                    ? 'bg-brand-600 text-white'
                    : 'bg-ink-100 text-ink-500'
              }`}
              aria-hidden="true"
            >
              {state === 'done' ? <Check className="h-4 w-4" /> : index + 1}
            </span>
            <span
              className={`text-sm font-semibold ${
                state === 'upcoming' ? 'text-ink-400' : 'text-ink-800'
              } ${index > 0 ? 'hidden sm:inline' : ''}`}
              aria-current={state === 'current' ? 'step' : undefined}
            >
              {label}
            </span>
            {index < STEPS.length - 1 && <span className="h-px w-6 bg-ink-200 sm:w-10" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}
