import { Link } from 'react-router-dom';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary: 'bg-brand-500 text-white shadow-sm hover:bg-brand-600 active:bg-brand-700 disabled:bg-brand-300',
  secondary: 'bg-white text-ink-800 border border-ink-200 hover:border-brand-400 hover:text-brand-600 disabled:text-ink-300',
  ghost: 'text-ink-700 hover:bg-ink-100 disabled:text-ink-300',
  danger: 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
};

const SIZES = {
  sm: 'min-h-9 px-3 py-1.5 text-sm rounded-lg',
  md: 'min-h-11 px-4 py-2 text-sm rounded-xl',
  lg: 'min-h-12 px-5 py-2.5 text-base rounded-xl',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  to,
  className = '',
  children,
  ...props
}) {
  const classes = `inline-flex items-center justify-center gap-2 font-semibold transition disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

  if (to) {
    return (
      <Link to={to} className={classes} aria-disabled={disabled || loading}>
        {loading && <Spinner className="h-4 w-4" />}
        {children}
      </Link>
    );
  }

  return (
    <button type="button" disabled={disabled || loading} className={classes} {...props}>
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}
