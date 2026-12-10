// One place for address search + reverse geocoding. Change the provider with
// VITE_GEOCODING_PROVIDER (nominatim | server | google) - no component edits.
const PROVIDER = import.meta.env.VITE_GEOCODING_PROVIDER || 'nominatim';
// The localhost default is development-only so a deployed build never calls it.
const API_URL =
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api/v1' : '');
const GOOGLE_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY || '';
const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';

// Browsers forbid setting User-Agent: the app identifies itself with
// Accept-Language and the server proxy sends the real User-Agent header.
const NOMINATIM_HEADERS = { Accept: 'application/json', 'Accept-Language': 'en' };

async function nominatimSearch(query) {
  const url = `${NOMINATIM_URL}/search?format=jsonv2&countrycodes=in&limit=5&q=${encodeURIComponent(
    query.trim()
  )}`;
  const response = await fetch(url, { headers: NOMINATIM_HEADERS });
  if (!response.ok) throw new Error(`Address search failed (${response.status})`);
  const results = await response.json();
  return results.map((item) => ({
    lat: Number(item.lat),
    lng: Number(item.lon),
    label: item.display_name,
  }));
}

async function nominatimReverse(lat, lng) {
  const url = `${NOMINATIM_URL}/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}&zoom=16`;
  const response = await fetch(url, { headers: NOMINATIM_HEADERS });
  if (!response.ok) return null;
  const result = await response.json();
  const address = result.address || {};
  return {
    label: result.display_name || null,
    city:
      address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.suburb ||
      address.state_district ||
      address.county ||
      '',
    pincode: address.postcode || '',
  };
}

async function serverSearch(query) {
  const response = await fetch(
    `${API_URL}/geocode/search?q=${encodeURIComponent(query.trim())}`
  );
  if (!response.ok) throw new Error(`Address search failed (${response.status})`);
  const body = await response.json();
  return body.data || [];
}

async function serverReverse(lat, lng) {
  const response = await fetch(`${API_URL}/geocode/reverse?lat=${lat}&lng=${lng}`);
  if (!response.ok) return null;
  const body = await response.json();
  return body.data || null;
}

function googleParts(result) {
  const components = result.address_components || [];
  const find = (type) =>
    components.find((component) => component.types.includes(type))?.long_name || '';
  return {
    label: result.formatted_address || null,
    city: find('locality') || find('administrative_area_level_2'),
    pincode: find('postal_code'),
  };
}

async function googleSearch(query) {
  if (!GOOGLE_KEY) throw new Error('Google geocoding needs VITE_GOOGLE_MAPS_KEY.');
  const response = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      query.trim()
    )}&components=country:IN&key=${GOOGLE_KEY}`
  );
  if (!response.ok) throw new Error(`Address search failed (${response.status})`);
  const body = await response.json();
  return (body.results || []).slice(0, 5).map((result) => ({
    lat: result.geometry.location.lat,
    lng: result.geometry.location.lng,
    label: result.formatted_address,
  }));
}

async function googleReverse(lat, lng) {
  if (!GOOGLE_KEY) return null;
  const response = await fetch(
    `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${GOOGLE_KEY}`
  );
  if (!response.ok) return null;
  const body = await response.json();
  const first = body.results?.[0];
  if (!first) return null;
  return googleParts(first);
}

const providers = {
  nominatim: { search: nominatimSearch, reverse: nominatimReverse },
  server: { search: serverSearch, reverse: serverReverse },
  google: { search: googleSearch, reverse: googleReverse },
};

const provider = providers[PROVIDER] || providers.nominatim;

export function searchAddresses(query) {
  if (!query || query.trim().length < 3) return Promise.resolve([]);
  return provider.search(query);
}

export function reverseGeocode(lat, lng) {
  return provider.reverse(lat, lng);
}

export const GEOCODING_PROVIDER = PROVIDER;
