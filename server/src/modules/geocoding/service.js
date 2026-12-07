import { env } from '../../config/env.js';
import { ApiError } from '../../utils/ApiError.js';

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX = 200;
const cache = new Map();

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

// The provider base URL comes from GEOCODING_PROVIDER_URL, so switching from
// Nominatim to another provider only means changing one env value (and the
// response mapping below).
async function requestProvider(path, params) {
  const base = env.geocodingProviderUrl.replace(/\/+$/, '');
  const url = `${base}${path}?${new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    ...params,
  })}`;

  let response;
  try {
    response = await fetch(url, {
      headers: {
        'User-Agent': env.geocodingUserAgent,
        'Accept-Language': 'en',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });
  } catch (error) {
    if (error?.name === 'AbortError' || error?.name === 'TimeoutError') {
      throw new ApiError(504, 'GEOCODING_TIMEOUT', 'The address service timed out. Please try again.');
    }
    throw new ApiError(502, 'GEOCODING_FAILED', 'Could not reach the address service.');
  }

  if (!response.ok) {
    throw new ApiError(
      502,
      'GEOCODING_FAILED',
      `The address service rejected the request (${response.status}).`
    );
  }
  return response.json();
}

export async function searchAddresses(query) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];

  const key = `search:${q.toLowerCase()}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  const rows = await requestProvider('/search', {
    q,
    countrycodes: 'in',
    limit: '5',
  });
  const items = (Array.isArray(rows) ? rows : []).map((row) => ({
    lat: Number(row.lat),
    lng: Number(row.lon),
    label: row.display_name,
  }));

  cacheSet(key, items);
  return items;
}

export async function reverseGeocode(lat, lng) {
  const key = `reverse:${Number(lat).toFixed(5)},${Number(lng).toFixed(5)}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  const result = await requestProvider('/reverse', {
    lat: String(lat),
    lon: String(lng),
    zoom: '16',
  });
  const address = result.address || {};
  const value = {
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

  cacheSet(key, value);
  return value;
}

export function clearGeocodeCache() {
  cache.clear();
}
