import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore.js';
import { logout as logoutApi } from '../api/auth.js';
import { disconnectSocket } from './socket.js';

// One logout implementation for every area.
export function useLogout() {
  const navigate = useNavigate();
  const refreshToken = useAuthStore((state) => state.refreshToken);
  const clearSession = useAuthStore((state) => state.clearSession);

  return async function logout() {
    try {
      if (refreshToken) await logoutApi(refreshToken);
    } catch {
      // Even if the server call fails, clear the local session.
    }
    clearSession();
    disconnectSocket();
    navigate('/login', { replace: true });
  };
}
