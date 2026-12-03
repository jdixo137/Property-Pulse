const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const landlordRoutes = require('./routes/landlords');
const propertyRoutes = require('./routes/properties');
const reviewRoutes = require('./routes/reviews');
const mapsRoutes = require('./routes/maps');

const app = express();
app.use(cors());
app.use(express.json());

// The MongoDB Atlas connection string is read from server/.env, which is never pushed to GitHub.
// Without a .env file, the server falls back to local MongoDB.
try { process.loadEnvFile(); } catch { /* no .env file */ }
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/PropertyPulse';
const dbName = MONGODB_URI.startsWith('mongodb+srv') ? 'MongoDB Atlas' : 'local MongoDB';

mongoose.connect(MONGODB_URI)
  .then(() => console.log(`Connected to ${dbName}`))
  .catch(err => console.error(`${dbName} connection error:`, err.message));

app.use('/landlords', landlordRoutes);
app.use('/properties', propertyRoutes);
app.use('/reviews', reviewRoutes);
app.use('/maps', mapsRoutes);

app.listen(8000, () => console.log('Server running on http://localhost:8000'));
