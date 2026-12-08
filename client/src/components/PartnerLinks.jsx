import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';

// "Become a partner" entry points shown on the landing page and profile.
// Logged-out visitors are sent to login first and returned to the
// registration page afterwards (ProtectedRoute keeps the target in `from`).
export default function PartnerLinks({ heading = true }) {
  const user = useAuthStore((state) => state.user);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      {heading && <h2 className="font-bold text-gray-900">Sell or deliver with Eatly</h2>}
      <p className="mt-1 text-sm text-gray-500">
        New restaurants and delivery partners are reviewed by the Eatly admin before they go live.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Link
          to="/restaurant/register"
          className="rounded-xl bg-eatly px-4 py-3 text-center text-sm font-bold text-white hover:bg-eatly-dark"
        >
          Register your restaurant
        </Link>
        <Link
          to="/rider/register"
          className="rounded-xl border border-eatly px-4 py-3 text-center text-sm font-bold text-eatly hover:bg-red-50"
        >
          Become a delivery partner
        </Link>
      </div>
      <p className="mt-3 text-sm">
        <Link to="/demo" className="font-semibold text-eatly underline">
          See the demo accounts and walkthrough
        </Link>
      </p>
      {user?.role === 'restaurant_owner' && (
        <p className="mt-3 text-sm">
          You already have a restaurant account.{' '}
          <Link to="/restaurant" className="font-semibold text-eatly underline">
            Open your restaurant dashboard
          </Link>
        </p>
      )}
      {user?.role === 'rider' && (
        <p className="mt-3 text-sm">
          You already have a delivery partner account.{' '}
          <Link to="/rider" className="font-semibold text-eatly underline">
            Open your rider dashboard
          </Link>
        </p>
      )}
    </section>
  );
}
