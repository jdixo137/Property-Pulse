const express = require('express');
const router = express.Router();
const { mapsKey, geocodeAddress } = require('../maps');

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

// GET /maps/embed-key
// The Property Details page needs the key to show the Google Maps Embed iframe.
router.get('/embed-key', (req, res) => {
  const key = mapsKey();
  if (!key) return res.status(503).json({ message: 'Google Maps API key is missing.' });
  res.json({ key });
});

module.exports = router;
