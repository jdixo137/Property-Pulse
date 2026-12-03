import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

// A property linked to a landlord (from the Properties collection)
export interface LandlordProperty {
  _id: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  rentPrice: number;
  isArchived: boolean;
}

export interface Landlord {
  _id?: string;
  landlordName: string;
  email: string;
  phone: string;
  propertiesOwned: number;
  averageRating: number;  // calculated by the server from property reviews
  totalReviews: number;   // calculated by the server from property reviews
  isArchived: boolean;
  properties?: LandlordProperty[];
}

@Injectable({ providedIn: 'root' })
export class LandlordService {
  private http = inject(HttpClient);
  private apiUrl = 'http://localhost:8000/landlords';

  getLandlords(): Observable<Landlord[]> {
    return this.http.get<Landlord[]>(this.apiUrl);
  }

  createLandlord(landlord: Partial<Landlord>): Observable<Landlord> {
    return this.http.post<Landlord>(this.apiUrl, landlord);
  }

  updateLandlord(id: string, changes: Partial<Landlord>): Observable<Landlord> {
    return this.http.put<Landlord>(`${this.apiUrl}/${id}`, changes);
  }
}
