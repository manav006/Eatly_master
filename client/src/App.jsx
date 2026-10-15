import { Link } from 'react-router-dom';
import AppRoutes from './routes.jsx';

const AREAS = [
  { to: '/', label: 'Customer' },
  { to: '/restaurant', label: 'Restaurant' },
  { to: '/rider', label: 'Rider' },
  { to: '/admin', label: 'Admin' },
];

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="bg-eatly text-white shadow">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="text-2xl font-extrabold tracking-tight">
            eatly
          </Link>
          <nav className="flex flex-wrap gap-2 text-sm font-medium">
            {AREAS.map((area) => (
              <Link
                key={area.to}
                to={area.to}
                className="rounded-full bg-white/15 px-3 py-1 hover:bg-white/25"
              >
                {area.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <AppRoutes />
      </main>

      <footer className="mx-auto max-w-5xl px-4 py-8 text-center text-xs text-gray-400">
        Eatly &middot; Phase 0 scaffold
      </footer>
    </div>
  );
}
