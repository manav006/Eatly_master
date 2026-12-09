import { useState } from 'react';
import { Link } from 'react-router-dom';
import { updateMyRestaurant } from '../../api/restaurant.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import MenuManager from './MenuManager.jsx';
import HoursEditor from './HoursEditor.jsx';

export default function RestaurantDashboard({ restaurant, onRefresh }) {
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState('');

  async function toggleOpen() {
    setError('');
    setToggling(true);
    try {
      await updateMyRestaurant({ isOpen: !restaurant.isOpen });
      await onRefresh();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setToggling(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-gray-500">Welcome back</p>
            <h1 className="text-2xl font-bold">{restaurant.name}</h1>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`rounded-full px-3 py-1 text-sm font-semibold ${
                restaurant.isOpen ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'
              }`}
            >
              {restaurant.isOpen ? 'Open' : 'Closed'}
            </span>
            <button
              onClick={toggleOpen}
              disabled={toggling}
              className={`rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                restaurant.isOpen ? 'bg-gray-700 hover:bg-gray-800' : 'bg-eatly hover:bg-eatly-dark'
              }`}
            >
              {toggling ? 'Please wait...' : restaurant.isOpen ? 'Close restaurant' : 'Open restaurant'}
            </button>
          </div>
        </div>
        {error && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      </section>

      <Link
        to="/restaurant/orders"
        className="flex items-center justify-between rounded-2xl border border-eatly/30 bg-eatly/5 p-5 hover:border-eatly"
      >
        <div>
          <h2 className="font-bold text-eatly">Live orders</h2>
          <p className="text-sm text-gray-600">
            Accept new orders, start preparing and mark them ready. Updates arrive instantly.
          </p>
        </div>
        <span className="text-2xl">→</span>
      </Link>

      <Link
        to="/restaurant/reviews"
        className="flex items-center justify-between rounded-2xl border border-gray-200 bg-white p-5 hover:border-eatly"
      >
        <div>
          <h2 className="font-bold">Reviews</h2>
          <p className="text-sm text-gray-600">
            See your average rating and reply publicly to customers.
          </p>
        </div>
        <span className="text-2xl">→</span>
      </Link>

      <section id="menu" className="scroll-mt-24">
        <MenuManager />
      </section>
      <section id="timings" className="scroll-mt-24">
        <HoursEditor initialHours={restaurant.hours} />
      </section>
    </div>
  );
}
