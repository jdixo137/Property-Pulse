const express = require('express');
const router = express.Router();
const Landlord = require('../models/landlord');
const Property = require('../models/property');
const Review = require('../models/review');

// Adds the live reputation data to one landlord:
// - properties: the listings linked to this landlord (Property Listings)
// - averageRating / totalReviews: from the reviews of those properties (Review Management)
function withReputation(landlord, properties, reviews) {
  const landlordId = String(landlord._id);
  const owned = properties.filter(p => String(p.landlord) === landlordId);
  const ownedIds = owned.map(p => String(p._id));

  const ratings = reviews
    .filter(r => ownedIds.includes(String(r.propertyId)))
    .map(r => Number(r.overallRating));

  const totalReviews = ratings.length;
  const averageRating = totalReviews
    ? Math.round((ratings.reduce((sum, r) => sum + r, 0) / totalReviews) * 10) / 10
    : 0;

  return {
    ...landlord,
    averageRating,
    totalReviews,
    properties: owned.map(p => ({
      _id: p._id,
      address: p.address,
      city: p.city,
      state: p.state,
      zip: p.zip,
      rentPrice: p.rentPrice,
      isArchived: p.isArchived
    }))
  };
}

// READ: get all landlords with their reputation score and properties
router.get('/', async (req, res) => {
  try {
    const [landlords, properties, reviews] = await Promise.all([
      Landlord.find().lean(),
      Property.find().lean(),
      Review.find().lean()
    ]);
    res.json(landlords.map(l => withReputation(l, properties, reviews)));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// CREATE: add a landlord
router.post('/', async (req, res) => {
  try {
    const landlord = new Landlord(req.body);
    const saved = await landlord.save();
    res.status(201).json(saved);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// UPDATE: edit, archive (soft delete) or restore a landlord
router.put('/:id', async (req, res) => {
  try {
    const updated = await Landlord.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!updated) return res.status(404).json({ message: 'Landlord not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = router;
