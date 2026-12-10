import axios from 'axios';
import { useAuthStore } from '../store/authStore.js';

// VITE_API_URL is required in production. The localhost default exists only in
// development, so a deployed build can never call it (Vite strips it in prod).
const baseURL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '');

if (import.meta.env.PROD && !baseURL) {
  console.error('[api] VITE_API_URL is missing - set it in the deployment environment.');
}

export const api = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise = null;

function notifyNetwork(state) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(state === 'error' ? 'eatly:network-error' : 'eatly:network-ok'));
}

api.interceptors.response.use(
  (response) => {
    notifyNetwork('ok');
    return response;
  },
  async (error) => {
    if (!error.response) notifyNetwork('error');
    const { config, response } = error;
    const status = response?.status;
    const isAuthCall = config?.url?.includes('/auth/');

    if (status !== 401 || config?._retry || isAuthCall) {
      throw error;
    }

    const { refreshToken, setSession, clearSession } = useAuthStore.getState();
    if (!refreshToken) {
      clearSession();
      throw error;
    }

    config._retry = true;
    try {
      refreshPromise = refreshPromise || axios.post(`${baseURL}/auth/refresh`, { refreshToken });
      const { data } = await refreshPromise;
      refreshPromise = null;

      setSession(data.data);
      config.headers.Authorization = `Bearer ${data.data.accessToken}`;
      return api(config);
    } catch (refreshError) {
      refreshPromise = null;
      clearSession();
      throw refreshError;
    }
  }
);

export default api;
