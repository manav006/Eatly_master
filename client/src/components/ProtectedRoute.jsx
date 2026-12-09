import { useEffect, useRef } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { capabilitiesForUser } from '../lib/areas.js';
import { useToast } from './ui/Toast.jsx';

function DeniedRedirect({ to, message }) {
  const { toast } = useToast();
  const shown = useRef(false);
  useEffect(() => {
    if (shown.current) return;
    shown.current = true;
    toast(message, 'info');
  }, [toast, message]);
  return <Navigate to={to} replace />;
}

// Guards are validated against capabilities (never a login-time role):
// - admin area: admins only (with a real verified session, server-side)
// - customer/restaurant/rider/profile areas: any signed-in account
//   (everyone is a customer first; dispatchers show wizard/pending
//   screens until a capability exists, and the server enforces the rest)
export default function ProtectedRoute({ area, children }) {
  const { accessToken, user, hasHydrated } = useAuthStore();
  const location = useLocation();

  if (!hasHydrated) {
    return <div className="p-8 text-center text-gray-400">Loading...</div>;
  }

  if (!accessToken) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const caps = capabilitiesForUser(user);

  if (area === 'admin' && !caps.isAdmin) {
    return (
      <DeniedRedirect
        to="/"
        message="That area is for Eatly admins. You are signed in as a customer — browse restaurants instead."
      />
    );
  }

  return children;
}
