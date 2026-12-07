// Thin re-export so existing screens keep importing from api/geocode.js.
export {
  searchAddresses,
  reverseGeocode,
  GEOCODING_PROVIDER,
} from '../lib/geocoding.js';
