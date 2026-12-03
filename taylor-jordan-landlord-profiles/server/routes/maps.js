const express = require('express');
const router = express.Router();
const { mapsKey, geocodeAddress, autocompleteAddress, placeDetails } = require('../maps');

// GET /maps/verify?address=&city=&state=&zip=
// "Verify Address" button on the property form: asks Google Maps whether the address is real.
router.get('/verify', async (req, res) => {
  try {
    const result = await geocodeAddress(req.query);
    res.json(result);
  } catch (err) {
    res.status(503).json({ message: err.message });
  }
});

// GET /maps/autocomplete?input=&session=
// Address suggestions for the dropdown under Property Address (Places API New).
router.get('/autocomplete', async (req, res) => {
  const input = String(req.query.input ?? '').trim();
  if (input.length < 3) return res.json([]);
  try {
    res.json(await autocompleteAddress(input, req.query.session));
  } catch (err) {
    res.status(503).json({ message: err.message });
  }
});

// GET /maps/place/:placeId?session=
// The picked suggestion split into street, city, state and zip for the form.
router.get('/place/:placeId', async (req, res) => {
  try {
    res.json(await placeDetails(req.params.placeId, req.query.session));
  } catch (err) {
    res.status(503).json({ message: err.message });
  }
});

// GET /maps/photo?lat=&lng=
// Card picture for a property: a Street View photo of the building when Google has one,
// otherwise a Static Maps image with a pin. 404 lets the page show its placeholder.
// Pictures are kept in memory so each one is only fetched from Google once per server run.
const photoCache = new Map();
router.get('/photo', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const key = mapsKey();
  if (!key || !Number.isFinite(lat) || !Number.isFinite(lng)) return res.status(404).end();

  const cacheKey = lat.toFixed(6) + ',' + lng.toFixed(6);
  let photo = photoCache.get(cacheKey);
  if (!photo) {
    const where = lat + ',' + lng;
    const tryImage = async url => {
      const r = await fetch(url);
      if (!r.ok || !String(r.headers.get('content-type')).startsWith('image/')) return null;
      return { type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) };
    };
    try {
      // Street View metadata requests are free; only ask for the photo when one exists.
      const meta = await (await fetch('https://maps.googleapis.com/maps/api/streetview/metadata?source=outdoor&location='
        + where + '&key=' + key)).json();
      if (meta.status === 'OK') {
        photo = await tryImage('https://maps.googleapis.com/maps/api/streetview?size=480x300&source=outdoor&return_error_code=true&location='
          + where + '&key=' + key);
      }
      if (!photo) {
        photo = await tryImage('https://maps.googleapis.com/maps/api/staticmap?size=480x300&scale=2&zoom=16&markers=color:0x8e5b7a|'
          + where + '&key=' + key);
      }
    } catch { /* Google unreachable: fall through to 404 */ }
    if (!photo) return res.status(404).end();
    photoCache.set(cacheKey, photo);
  }
  res.set('Content-Type', photo.type).set('Cache-Control', 'public, max-age=86400').send(photo.body);
});

// GET /maps/embed-key
// The Property Details page needs the key to show the Google Maps Embed iframe.
router.get('/embed-key', (req, res) => {
  const key = mapsKey();
  if (!key) return res.status(503).json({ message: 'Google Maps API key is missing.' });
  res.json({ key });
});

module.exports = router;
