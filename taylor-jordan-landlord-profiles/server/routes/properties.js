const express = require('express');
const router = express.Router();
const Property = require('../models/property');
const { geocodeAddress } = require('../maps');

// READ: get all properties
router.get('/', async (req, res) => {
  try {
    const properties = await Property.find();
    res.json(properties);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// READ: get one property (Property Details page)
router.get('/:id', async (req, res) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) return res.status(404).json({ message: 'Property not found' });
    res.json(property);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

const normalize = text => String(text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Google Maps check used by Create and Edit.
// - Address not found by Google: stop with 400 so the user can fix it.
// - Same address already listed (same Google place, or same street + zip): stop with 409.
// - Google unavailable: still save, without a map location, and send a warning.
async function checkAddress(body, currentId) {
  let location = null;
  let warning = '';
  try {
    const result = await geocodeAddress(body);
    if (!result.found) {
      const hint = result.suggestion ? ' Did you mean ' + result.suggestion + '?' : '';
      return { status: 400, message: 'Google Maps could not verify this address. Check the street, city, state and zip.' + hint };
    }
    location = result.location;
  } catch (err) {
    warning = 'Saved without a map location because Google Maps was unavailable (' + err.message + ').';
  }

  // Prevent duplicate property records
  const others = await Property.find(currentId ? { _id: { $ne: currentId } } : {});
  const duplicate = others.find(p =>
    (location && p.location?.placeId && p.location.placeId === location.placeId) ||
    (normalize(p.address) === normalize(body.address) && p.zip === body.zip)
  );
  if (duplicate) {
    const archived = duplicate.isArchived ? ' It is archived, so restore it instead of adding it again.' : '';
    return { status: 409, message: duplicate.address + ', ' + duplicate.city + ' is already listed.' + archived };
  }

  return { location, warning };
}

// CREATE: add a property
router.post('/', async (req, res) => {
  try {
    const check = await checkAddress(req.body);
    if (check.status) return res.status(check.status).json({ message: check.message });

    const property = new Property({ ...req.body, location: check.location });
    const saved = await property.save();
    res.status(201).json({ ...saved.toObject(), mapsWarning: check.warning });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// UPDATE: edit, archive (soft delete) or restore a property.
// Archive and Restore only send isArchived, so the address is only re-checked on a full edit.
router.put('/:id', async (req, res) => {
  try {
    const changes = { ...req.body };
    let warning = '';
    if (changes.address !== undefined) {
      const check = await checkAddress(changes, req.params.id);
      if (check.status) return res.status(check.status).json({ message: check.message });
      changes.location = check.location;
      warning = check.warning;
    }

    const updated = await Property.findByIdAndUpdate(req.params.id, changes, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ message: 'Property not found' });
    res.json({ ...updated.toObject(), mapsWarning: warning });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
