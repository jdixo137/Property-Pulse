import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface Amenities {
  dishwasher: boolean;
  basement: boolean;
  fireplace: boolean;
  laundry: boolean;
  closet: boolean;
  hardwood: boolean;
  pool: boolean;
  porch: boolean;
  deck: boolean;
  gated: boolean;
  playground: boolean;
}

// One property document from the MongoDB Properties collection.
export interface Property {
  _id?: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  propertyType: string;
  rentPrice: number;
  beds: number;
  baths: number;
  amenities: Amenities;
  landlord: string; // the landlord's _id from the Landlords collection
  location?: MapLocation | null; // from the Google Maps Geocoding API
  isArchived: boolean;
  mapsWarning?: string; // sent by the server when Google Maps was unavailable
}

// Where Google Maps placed the address
export interface MapLocation {
  formattedAddress: string;
  placeId: string;
  lat: number;
  lng: number;
}

// One suggestion in the address dropdown (Places API Autocomplete)
export interface AddressSuggestion {
  placeId: string;
  text: string;
  mainText: string;
  secondaryText: string;
}

// The picked suggestion split into form fields (Places API Place Details)
export interface PlaceAddress extends MapLocation {
  address: string;
  city: string;
  state: string;
  zip: string;
}

// Answer from GET /maps/verify
export interface AddressCheck {
  found: boolean;
  suggestion?: string;
  location?: MapLocation & { city: string; state: string; zip: string };
}

@Injectable({ providedIn: 'root' })
export class PropertyService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/properties';
  private mapsUrl = 'http://localhost:8000/maps';

  // Holds an unfinished Add/Edit Property form while the user visits
  // Landlord Profiles to add a landlord. The service lives for the whole app,
  // so the draft survives switching pages.
  draft: { values: any; editingId: string | null; landlordIds: string[] } | null = null;

  getProperties(): Observable<Property[]> {
    return this.http.get<Property[]>(this.apiUrl);
  }

  getProperty(id: string): Observable<Property> {
    return this.http.get<Property>(`${this.apiUrl}/${id}`);
  }

  createProperty(property: Partial<Property>): Observable<Property> {
    return this.http.post<Property>(this.apiUrl, property);
  }

  updateProperty(id: string, changes: Partial<Property>): Observable<Property> {
    return this.http.put<Property>(`${this.apiUrl}/${id}`, changes);
  }

  // Google Maps API (through the Express server, which holds the API key)
  verifyAddress(address: { address: string; city: string; state: string; zip: string }): Observable<AddressCheck> {
    return this.http.get<AddressCheck>(`${this.mapsUrl}/verify`, { params: address });
  }

  autocompleteAddress(input: string, session: string): Observable<AddressSuggestion[]> {
    return this.http.get<AddressSuggestion[]>(`${this.mapsUrl}/autocomplete`, { params: { input, session } });
  }

  getPlaceAddress(placeId: string, session: string): Observable<PlaceAddress> {
    return this.http.get<PlaceAddress>(`${this.mapsUrl}/place/${encodeURIComponent(placeId)}`, { params: { session } });
  }

  // Card picture from the server (Street View photo, or a map with a pin)
  photoUrl(lat: number, lng: number): string {
    return `${this.mapsUrl}/photo?lat=${lat}&lng=${lng}`;
  }

  // Loads the Google Maps JavaScript API once, for the Map view of all listings.
  private mapsScript: Promise<void> | null = null;
  loadMapsJs(): Promise<void> {
    if (!this.mapsScript) {
      this.mapsScript = new Promise((resolve, reject) => {
        this.getMapsEmbedKey().subscribe({
          next: ({ key }) => {
            (window as any).__propertyPulseMapsReady = () => resolve();
            const script = document.createElement('script');
            script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key)
              + '&loading=async&callback=__propertyPulseMapsReady';
            script.async = true;
            script.onerror = () => { this.mapsScript = null; reject(new Error('Google Maps could not be loaded.')); };
            document.head.appendChild(script);
          },
          error: () => { this.mapsScript = null; reject(new Error('Google Maps API key is missing.')); }
        });
      });
    }
    return this.mapsScript;
  }

  getMapsEmbedKey(): Observable<{ key: string }> {
    return this.http.get<{ key: string }>(`${this.mapsUrl}/embed-key`);
  }
}
