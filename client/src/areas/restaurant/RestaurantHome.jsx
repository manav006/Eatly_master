import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getMyRestaurant } from '../../api/restaurant.js';
import { getMe } from '../../api/users.js';
import { useAuthStore } from '../../store/authStore.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { RESTAURANT_STATUS } from '../../lib/constants.js';
import RegistrationWizard from './RegistrationWizard.jsx';
import ApprovalStatus from './ApprovalStatus.jsx';
import RestaurantDashboard from './RestaurantDashboard.jsx';
import RestaurantOrders from './RestaurantOrders.jsx';

export default function RestaurantHome() {
  const { pathname } = useLocation();
  const [restaurant, setRestaurant] = useState(undefined);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const setUser = useAuthStore((state) => state.setUser);

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await getMyRestaurant();
      setRestaurant(data);
      // Refresh capabilities so the new restaurant area appears immediately.
      getMe().then(setUser).catch(() => {});
    } catch (err) {
      if (err?.response?.status === 404) {
        setRestaurant(null);
      } else {
        setError(apiErrorMessage(err));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return <p className="py-10 text-center text-gray-400">Loading your restaurant...</p>;
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl rounded-lg bg-red-50 px-4 py-3 text-red-700">
        {error}
        <button onClick={load} className="ml-3 underline">
          Retry
        </button>
      </div>
    );
  }

  if (!restaurant || editing) {
    return (
      <RegistrationWizard
        restaurant={editing ? restaurant : null}
        onDone={async () => {
          setEditing(false);
          await load();
        }}
      />
    );
  }

  if (restaurant.status === RESTAURANT_STATUS.APPROVED) {
    if (pathname.startsWith('/restaurant/orders')) {
      return <RestaurantOrders restaurant={restaurant} />;
    }
    return <RestaurantDashboard restaurant={restaurant} onRefresh={load} />;
  }

  return <ApprovalStatus restaurant={restaurant} onEdit={() => setEditing(true)} onRefresh={load} />;
}
