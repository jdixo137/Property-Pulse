# Property Pulse (IT 6203 – Group 8)

Property Pulse helps renters make informed housing decisions. Users can browse rental properties, view landlord profiles and reputation scores, and read or write reviews based on real rental experiences.

| Component | Team member | Page |
| --- | --- | --- |
| Property Listings | Jasmine Dixon | `/properties` |
| Landlord Profile Management | Taylor Jordan | `/landlords` |
| Review Management | Giovanni Dillon | `/reviews` |

**Stack:** Angular front end, Node.js/Express back end (`server` folder), MongoDB Atlas database.

## Run the Application

You need Node.js and the Angular CLI installed.

### 1. Install packages

From this folder:

```bash
npm install
cd server
npm install
```

### 2. Connect to MongoDB Atlas

In the `server` folder, copy `.env.example` to a new file named `.env`:

```bash
cp .env.example .env
```

Open `server/.env` and replace the example line with the group's Atlas connection string. Ask a team member for it. The `.env` file holds the database password, so it is listed in `.gitignore` and must never be pushed to GitHub.

Add the Google Maps API key on a second line as `GOOGLE_MAPS_API_KEY=...` (Places API (New), Geocoding API and Maps Embed API enabled). Property Listings uses it to suggest addresses as you type, verify addresses, block duplicate listings and show a map on the details page. Restart the server after changing `.env`.

Without a `.env` file, the server uses local MongoDB at `mongodb://127.0.0.1:27017/PropertyPulse` instead.

### 3. Start the server

From the `server` folder:

```bash
npx nodemon server.js
```

The terminal should show `Server running on http://localhost:8000` and `Connected to MongoDB Atlas`.

### 4. Start the Angular app

In a second terminal, from this folder (not `server`):

```bash
ng serve
```

Open http://localhost:4200 and use the menu to switch between Property Listings, Landlord Profiles and Reviews.

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET, POST | `/properties` | List or add properties |
| GET, PUT | `/properties/:id` | View, edit, archive or restore a property |
| GET, POST | `/landlords` | List landlords (with reputation score and properties) or add one |
| PUT | `/landlords/:id` | Edit, archive or restore a landlord |
| GET, POST | `/reviews` | List reviews (filter with `?property=<id>`) or add one |
| PUT, DELETE | `/reviews/:id` | Edit or delete a review |
| GET | `/maps/verify` | Check an address with the Google Maps Geocoding API |
| GET | `/maps/autocomplete` | Address suggestions as you type (Places API) |
| GET | `/maps/place/:placeId` | Street, city, state and zip for a picked suggestion |
| GET | `/maps/embed-key` | Google Maps key for the map on Property Details |

## Run Unit Tests

```bash
ng test
```
