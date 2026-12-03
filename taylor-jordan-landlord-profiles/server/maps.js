// Google Maps API helpers (Property Listings, Jasmine Dixon)
// The API key is read from server/.env (GOOGLE_MAPS_API_KEY), so it is never pushed to GitHub.

function mapsKey() {
  return process.env.GOOGLE_MAPS_API_KEY || '';
}

// Sends the address to the Google Geocoding API.
// Returns { found: true, location } when Google recognizes the address,
// { found: false } when Google has no match, and throws when the API can't be reached.
async function geocodeAddress({ address, city, state, zip }) {
  const key = mapsKey();
  if (!key) throw new Error('Google Maps API key is missing (add GOOGLE_MAPS_API_KEY to server/.env).');

  const full = [address, city, state, zip].filter(Boolean).join(', ');
  const url = 'https://maps.googleapis.com/maps/api/geocode/json'
    + '?address=' + encodeURIComponent(full)
    + '&components=country:US'
    + '&key=' + encodeURIComponent(key);

  const res = await fetch(url);
  if (!res.ok) throw new Error('Google Maps returned HTTP ' + res.status);
  const data = await res.json();

  if (data.status === 'ZERO_RESULTS') return { found: false };
  if (data.status !== 'OK') {
    throw new Error('Google Maps error: ' + data.status + (data.error_message ? ' - ' + data.error_message : ''));
  }

  const result = data.results[0];
  // Only accept an exact street address, not just a city or zip code match.
  const streetLevel = result.types.some(t => ['street_address', 'premise', 'subpremise'].includes(t));
  if (!streetLevel || result.partial_match) return { found: false, suggestion: result.formatted_address };

  const part = type => result.address_components.find(c => c.types.includes(type));
  return {
    found: true,
    location: {
      formattedAddress: result.formatted_address,
      placeId: result.place_id,
      lat: result.geometry.location.lat,
      lng: result.geometry.location.lng,
      city: part('locality')?.long_name ?? part('sublocality')?.long_name ?? city,
      state: part('administrative_area_level_1')?.short_name ?? state,
      zip: part('postal_code')?.long_name ?? zip,
    },
  };
}

module.exports = { mapsKey, geocodeAddress };
