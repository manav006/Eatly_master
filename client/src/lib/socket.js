import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuthStore } from '../store/authStore.js';

// The socket runs on the same host/port as the API, so strip /api/v1 from the API URL.
function resolveSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
  // Derived from VITE_API_URL. The localhost default is development-only, so a
  // deployed build can never call it (Vite strips it in prod).
  const apiUrl =
    import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '');
  if (!apiUrl) return '';
  try {
    return new URL(apiUrl).origin;
  } catch {
    return import.meta.env.DEV ? 'http://localhost:5000' : '';
  }
}

export const SOCKET_URL = resolveSocketUrl();

let socket = null;

export function getSocket() {
  const accessToken = useAuthStore.getState().accessToken;
  if (!accessToken) return null;
  if (socket && socket.auth?.token === accessToken) {
    if (!socket.connected) socket.connect();
    return socket;
  }
  if (socket) socket.disconnect();
  socket = io(SOCKET_URL, {
    auth: { token: accessToken },
    transports: ['websocket', 'polling'],
  });
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

// Connection status: 'idle' | 'connected' | 'disconnected' | 'error'
export function useSocketStatus(enabled = true) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [status, setStatus] = useState('idle');

  useEffect(() => {
    if (!enabled || !accessToken) {
      setStatus('idle');
      return undefined;
    }
    const activeSocket = getSocket();
    if (!activeSocket) return undefined;

    const onConnect = () => setStatus('connected');
    const onDisconnect = () => setStatus('disconnected');
    const onError = () => setStatus('error');

    if (activeSocket.connected) setStatus('connected');
    activeSocket.on('connect', onConnect);
    activeSocket.on('disconnect', onDisconnect);
    activeSocket.on('connect_error', onError);

    return () => {
      activeSocket.off('connect', onConnect);
      activeSocket.off('disconnect', onDisconnect);
      activeSocket.off('connect_error', onError);
    };
  }, [enabled, accessToken]);

  return status;
}

export function useSocketEvent(event, handler, enabled = true) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled || !accessToken) return undefined;
    const activeSocket = getSocket();
    if (!activeSocket) return undefined;

    const listener = (payload) => handlerRef.current(payload);
    activeSocket.on(event, listener);
    return () => activeSocket.off(event, listener);
  }, [event, enabled, accessToken]);
}

// Join order:{orderId} (allowed only for the customer who placed it) while the
// tracking page is open, and re-join automatically after a reconnect.
export function useOrderRoom(orderId, enabled = true) {
  const status = useSocketStatus(enabled);

  useEffect(() => {
    if (!enabled || status !== 'connected' || !orderId) return undefined;
    const activeSocket = getSocket();
    if (!activeSocket) return undefined;
    activeSocket.emit('order:join', orderId);
    return () => activeSocket.emit('order:leave', orderId);
  }, [orderId, enabled, status]);
}
