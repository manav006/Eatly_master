import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { AREA_ROLES } from '../lib/constants.js';
import UnauthorizedArea from './UnauthorizedArea.jsx';

export default function ProtectedRoute({ area, children }) {
  const { accessToken, user, hasHydrated } = useAuthStore();
  const location = useLocation();

  if (!hasHydrated) {
    return <div className="p-8 text-center text-gray-400">Loading...</div>;
  }

  if (!accessToken) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const allowed = AREA_ROLES[area];
  if (allowed && user && !allowed.includes(user.role)) {
    return <UnauthorizedArea role={user.role} />;
  }

  return children;
}
