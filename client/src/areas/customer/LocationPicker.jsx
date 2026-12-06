import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useLocationStore, DEFAULT_MAP_CENTER } from '../../store/locationStore.js';
import { useAuthStore } from '../../store/authStore.js';
import { searchAddresses, reverseGeocode } from '../../api/geocode.js';
import { createAddress, listAddresses, updateAddress } from '../../api/users.js';
import { useDebouncedValue } from '../../lib/hooks.js';

const MAP_TILES = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function makePinIcon() {
  return L.divIcon({
    className: '',
    html: '<div style="font-size:34px;line-height:34px;transform:translate(-8px,-30px)">📍</div>',
    iconSize: [18, 36],
    iconAnchor: [9, 32],
  });
}

export default function LocationPicker() {
  const navigate = useNavigate();
  const { setLocation, location: savedLocation } = useLocationStore();
  const accessToken = useAuthStore((state) => state.accessToken);

  const [pin, setPin] = useState(savedLocation || DEFAULT_MAP_CENTER);
  const [addressText, setAddressText] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markerRef = useRef(null);
  const debouncedQuery = useDebouncedValue(addressText, 350);

  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;
    const map = L.map(mapRef.current).setView([pin.lat, pin.lng], 13);
    L.tileLayer(MAP_TILES, { attribution: MAP_ATTRIBUTION, maxZoom: 19 }).addTo(map);
    markerRef.current = L.marker([pin.lat, pin.lng], { icon: makePinIcon(), draggable: true }).addTo(map);

    markerRef.current.on('dragend', () => {
      const position = markerRef.current.getLatLng();
      handlePinMove(position.lat, position.lng);
    });
    map.on('click', (event) => handlePinMove(event.latlng.lat, event.latlng.lng));

    mapInstance.current = map;
    setTimeout(() => map.invalidateSize(), 100);
    return () => {
      map.remove();
      mapInstance.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handlePinMove(lat, lng) {
    setPin((current) => ({ ...current, lat, lng }));
    if (markerRef.current) markerRef.current.setLatLng([lat, lng]);
    const details = await reverseGeocode(lat, lng);
    setPin((current) => ({
      ...current,
      lat,
      lng,
      label: details?.label || `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    }));
  }

  useEffect(() => {
    if (debouncedQuery.trim().length < 3) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    searchAddresses(debouncedQuery)
      .then((items) => {
        if (!cancelled) setResults(items);
      })
      .catch(() => {
        if (!cancelled) setResults([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery]);

  function chooseResult(item) {
    setResults([]);
    setAddressText(item.label);
    setPin({ lat: item.lat, lng: item.lng, label: item.label });
    if (mapInstance.current) {
      mapInstance.current.setView([item.lat, item.lng], 15);
      if (markerRef.current) markerRef.current.setLatLng([item.lat, item.lng]);
    }
  }

  function useGps() {
    if (!navigator.geolocation) {
      setError('Your browser does not support GPS. Search for an address instead.');
      return;
    }
    setGpsBusy(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsBusy(false);
        handlePinMove(position.coords.latitude, position.coords.longitude);
        if (mapInstance.current) {
          mapInstance.current.setView([position.coords.latitude, position.coords.longitude], 15);
        }
      },
      () => {
        setGpsBusy(false);
        setError('Location permission was denied. Search for an address or move the pin instead.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function confirmLocation() {
    setSaving(true);
    setError('');
    setLocation(pin);
    if (accessToken) {
      try {
        const details = await reverseGeocode(pin.lat, pin.lng);
        const city = details?.city || '';
        const pincode = details?.pincode || '';
        // Keep the "Current" saved address in sync with the picked pin so
        // checkout delivers to the location the customer actually chose.
        if (city && /^\d{6}$/.test(pincode)) {
          const addresses = await listAddresses();
          const existing = addresses.find((address) => address.label === 'Current');
          const payload = {
            label: 'Current',
            line1: (pin.label || details?.label || 'Current location').slice(0, 120),
            city,
            pincode,
            location: { type: 'Point', coordinates: [pin.lng, pin.lat] },
            isDefault: true,
          };
          if (existing) await updateAddress(existing._id, payload);
          else await createAddress(payload);
        }
      } catch {
        // Saving the address is best-effort: guests and API hiccups must not block browsing.
      }
    }
    setSaving(false);
    navigate('/', { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="flex items-center gap-3 border-b border-gray-100 px-4 py-3">
        <button onClick={() => navigate(-1)} className="text-xl" aria-label="Back">
          ←
        </button>
        <h1 className="text-base font-bold">Choose your location</h1>
      </header>

      <div className="border-b border-gray-100 px-4 py-3">
        <input
          type="search"
          value={addressText}
          onChange={(event) => setAddressText(event.target.value)}
          placeholder="Search an address (area, landmark, pincode)"
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none focus:border-eatly"
        />
        {searching ? <p className="mt-2 text-xs text-gray-400">Searching...</p> : null}
        {results.length > 0 ? (
          <ul className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-gray-100">
            {results.map((item, index) => (
              <li key={`${item.lat}-${item.lng}-${index}`}>
                <button
                  onClick={() => chooseResult(item)}
                  className="block w-full border-b border-gray-50 px-3 py-2 text-left text-xs text-gray-700 last:border-0 hover:bg-gray-50"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <button
          onClick={useGps}
          disabled={gpsBusy}
          className="mt-2 w-full rounded-xl bg-eatly py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {gpsBusy ? 'Finding you...' : 'Use my current location (GPS)'}
        </button>
        {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      </div>

      <div ref={mapRef} className="h-72 w-full bg-gray-200" />

      <div className="mt-auto border-t border-gray-100 p-4">
        <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-gray-400">Selected area</p>
        <p className="mb-3 text-sm font-semibold text-gray-900">{pin.label}</p>
        <p className="mb-3 text-xs text-gray-400">
          Tap the map or drag the pin to fine-tune. {pin.lat.toFixed(4)}, {pin.lng.toFixed(4)}
        </p>
        <button
          onClick={confirmLocation}
          disabled={saving}
          className="w-full rounded-xl bg-eatly py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving ? 'Saving...' : 'Confirm location'}
        </button>
      </div>
    </div>
  );
}
