const NOMINATIM_URL = 'https://nominatim.openstreetmap.org';

function headers() {
  return { Accept: 'application/json' };
}

export async function searchAddresses(query) {
  if (!query || query.trim().length < 3) return [];
  const url = `${NOMINATIM_URL}/search?format=jsonv2&countrycodes=in&limit=5&q=${encodeURIComponent(
    query.trim()
  )}`;
  const response = await fetch(url, { headers: headers() });
  if (!response.ok) throw new Error(`Address search failed (${response.status})`);
  const results = await response.json();
  return results.map((item) => ({
    lat: Number(item.lat),
    lng: Number(item.lon),
    label: item.display_name,
  }));
}

export async function reverseGeocode(lat, lng) {
  try {
    const url = `${NOMINATIM_URL}/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}&zoom=16`;
    const response = await fetch(url, { headers: headers() });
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
  } catch {
    return null;
  }
}
