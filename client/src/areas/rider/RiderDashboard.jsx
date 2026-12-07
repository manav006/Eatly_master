import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getActiveDelivery,
  getRiderEarnings,
  getRiderOffer,
  acceptRiderOffer,
  declineRiderOffer,
  sendRiderLocation,
  setRiderOnline,
} from '../../api/rider.js';
import { getSocket, useSocketEvent, useSocketStatus } from '../../lib/socket.js';
import { useAlarm } from '../../lib/useAlarm.js';
import { apiErrorMessage } from '../../lib/apiError.js';
import { formatPaise, formatDateTime } from '../../lib/format.js';
import OfferPopup from './OfferPopup.jsx';
import ActiveDelivery from './ActiveDelivery.jsx';

export default function RiderDashboard({ profile, onRefresh }) {
  const queryClient = useQueryClient();
  const [isOnline, setIsOnline] = useState(profile.isOnline);
  const [error, setError] = useState('');
  const [geoError, setGeoError] = useState('');
  const lastSentRef = useRef(0);
  const socketStatus = useSocketStatus(true);

  const earningsQuery = useQuery({
    queryKey: ['rider-earnings'],
    queryFn: getRiderEarnings,
    retry: false,
  });

  const activeQuery = useQuery({
    queryKey: ['rider-active'],
    queryFn: getActiveDelivery,
    enabled: isOnline,
    refetchInterval: 15000,
    retry: false,
  });

  const offerQuery = useQuery({
    queryKey: ['rider-offer'],
    queryFn: getRiderOffer,
    enabled: isOnline && !activeQuery.data,
    refetchInterval: 5000,
    retry: false,
  });

  const offer = offerQuery.data || null;
  const alarm = useAlarm(Boolean(offer), 'eatly-rider-sound');

  useSocketEvent('rider:offer', () => {
    queryClient.invalidateQueries({ queryKey: ['rider-offer'] });
  });
  useSocketEvent('rider:delivery-assigned', () => {
    queryClient.invalidateQueries({ queryKey: ['rider-offer'] });
    queryClient.invalidateQueries({ queryKey: ['rider-active'] });
  });
  useSocketEvent('connect', () => {
    queryClient.invalidateQueries({ queryKey: ['rider-active'] });
    queryClient.invalidateQueries({ queryKey: ['rider-offer'] });
  });

  const onlineMutation = useMutation({
    mutationFn: (value) => setRiderOnline(value),
    onSuccess: (updated) => {
      setIsOnline(updated.isOnline);
      setError('');
      onRefresh();
    },
    onError: (err) => setError(apiErrorMessage(err)),
  });

  const acceptMutation = useMutation({
    mutationFn: () => acceptRiderOffer(offer.deliveryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rider-offer'] });
      queryClient.invalidateQueries({ queryKey: ['rider-active'] });
    },
    onError: (err) => {
      setError(apiErrorMessage(err));
      queryClient.invalidateQueries({ queryKey: ['rider-offer'] });
    },
  });

  const declineMutation = useMutation({
    mutationFn: () => declineRiderOffer(offer.deliveryId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['rider-offer'] }),
    onError: (err) => setError(apiErrorMessage(err)),
  });

  // While online, send the browser GPS position at most every 10 seconds.
  useEffect(() => {
    if (!isOnline) return undefined;
    if (!navigator.geolocation) {
      setGeoError('This browser cannot share your location. Use Chrome or Safari on your phone.');
      return undefined;
    }

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        setGeoError('');
        const now = Date.now();
        if (now - lastSentRef.current < 10000) return;
        lastSentRef.current = now;

        const payload = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          heading: position.coords.heading ?? 0,
        };
        const socket = getSocket();
        if (socket?.connected) socket.emit('rider:location', payload);
        else sendRiderLocation(payload).catch(() => {});
      },
      (err) => {
        setGeoError(
          err.code === 1
            ? 'Location permission was denied. Allow location for this site in your browser settings, then turn Online off and on again.'
            : 'Could not get your location. Check that GPS is on.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [isOnline]);

  const earnings = earningsQuery.data;
  const activeDelivery = activeQuery.data;

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold">Hi, {profile.user?.name || 'Delivery partner'}</h1>
          <p className="text-xs text-gray-500">
            {profile.vehicleType} · {profile.vehicleNo}
            {profile.ratingCount > 0
              ? ` · ★ ${Number(profile.ratingAvg).toFixed(1)} (${profile.ratingCount})`
              : ''}
          </p>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-gray-500">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              socketStatus === 'connected' ? 'bg-green-500' : 'bg-gray-300'
            }`}
          />
          {socketStatus === 'connected' ? 'Live' : 'Offline'}
        </span>
      </div>

      <div
        className={`flex items-center justify-between rounded-2xl p-5 ${
          isOnline ? 'bg-green-600 text-white' : 'bg-gray-200 text-gray-700'
        }`}
      >
        <div>
          <p className="text-sm font-semibold">{isOnline ? 'You are online' : 'You are offline'}</p>
          <p className="text-xs opacity-80">
            {isOnline ? 'Waiting for delivery offers.' : 'Go online to receive offers.'}
          </p>
        </div>
        <button
          onClick={() => onlineMutation.mutate(!isOnline)}
          disabled={onlineMutation.isPending}
          className={`relative h-8 w-14 rounded-full transition disabled:opacity-60 ${
            isOnline ? 'bg-white/30' : 'bg-gray-400'
          }`}
          aria-label="Toggle online"
        >
          <span
            className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
              isOnline ? 'left-7' : 'left-1'
            }`}
          />
        </button>
      </div>

      {error ? (
        <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>
      ) : null}

      {geoError ? (
        <div className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{geoError}</div>
      ) : null}

      {isOnline ? (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-800">
          Keep this screen open while online. Browsers stop sending your location when the screen is
          locked or the app is in the background.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            Today's earnings
          </p>
          <p className="mt-1 text-xl font-extrabold">{formatPaise(earnings?.todayPaise || 0)}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            Cash in hand
          </p>
          <p className="mt-1 text-xl font-extrabold text-green-700">
            {formatPaise(earnings?.cashInHand || 0)}
          </p>
        </div>
      </div>

      <div className="flex gap-2 text-xs font-bold">
        <Link to="/rider/earnings" className="flex-1 rounded-xl border border-gray-200 bg-white py-2.5 text-center">
          Earnings
        </Link>
        <Link to="/rider/history" className="flex-1 rounded-xl border border-gray-200 bg-white py-2.5 text-center">
          Delivery history
        </Link>
      </div>

      {activeDelivery ? (
        <ActiveDelivery
          delivery={activeDelivery}
          onRefresh={() => {
            queryClient.invalidateQueries({ queryKey: ['rider-active'] });
          }}
        />
      ) : isOnline ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center">
          <p className="text-2xl">🛵</p>
          <p className="mt-2 text-sm font-semibold text-gray-600">Waiting for a delivery offer…</p>
          <p className="text-xs text-gray-400">You will hear a beep when one arrives.</p>
        </div>
      ) : null}

      {offer ? (
        <OfferPopup
          offer={offer}
          soundOn={alarm.soundOn}
          onEnableSound={alarm.enable}
          accepting={acceptMutation.isPending}
          onAccept={() => acceptMutation.mutate()}
          onDecline={() => declineMutation.mutate()}
        />
      ) : null}

      {earnings?.deliveries?.length ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-4">
          <h2 className="text-sm font-bold">Recent deliveries</h2>
          <ul className="mt-2 divide-y divide-gray-100 text-sm">
            {earnings.deliveries.slice(0, 5).map((delivery) => (
              <li key={delivery.id} className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">{delivery.orderNo}</p>
                  <p className="text-xs text-gray-400">{formatDateTime(delivery.deliveredAt)}</p>
                </div>
                <span className="font-bold text-green-700">+{formatPaise(delivery.earning)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
