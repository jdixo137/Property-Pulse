import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Amenities, Property, PropertyService } from '../property.service';
import { Landlord, LandlordService } from '../../landlord-profile/landlord.service';
import { ReviewService } from '../../services/review.service';

// Property Details [R] from the user flow: shows one listing and the actions
// Edit, Archive, View Landlord and Write a Review.
@Component({
  imports: [RouterLink],
  selector: 'app-property-details',
  styleUrl: './property-details.css',
  templateUrl: './property-details.html',
})
export class PropertyDetails implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private propertyService = inject(PropertyService);
  private landlordService = inject(LandlordService);
  private reviewService = inject(ReviewService);
  private cdr = inject(ChangeDetectorRef);
  private sanitizer = inject(DomSanitizer);

  // Google Maps Embed API: map of the property's location
  mapUrl: SafeResourceUrl | null = null;
  mapError = '';

  property: Property | null = null;
  reviews: any[] = []; // reviews whose propertyId matches this property
  landlord: Landlord | null = null;
  message = '';

  // Labels for the amenity checkboxes, in the same order as the form
  amenityLabels: { key: keyof Amenities; label: string }[] = [
    { key: 'dishwasher', label: 'Dishwasher' },
    { key: 'basement', label: 'Basement' },
    { key: 'fireplace', label: 'Fireplace' },
    { key: 'laundry', label: 'Laundry In-Unit' },
    { key: 'closet', label: 'Walk In Closet' },
    { key: 'hardwood', label: 'Hardwood Floors' },
    { key: 'pool', label: 'Community Pool' },
    { key: 'porch', label: 'Porch' },
    { key: 'deck', label: 'Deck' },
    { key: 'gated', label: 'Gated Community' },
    { key: 'playground', label: 'Playground' },
  ];

  get amenities(): string[] {
    if (!this.property?.amenities) return [];
    return this.amenityLabels.filter(a => this.property!.amenities[a.key]).map(a => a.label);
  }

  ngOnInit() {
    // Confirmation passed back after saving an edit
    this.message = history.state?.message ?? '';
    const id = this.route.snapshot.paramMap.get('id')!;
    this.propertyService.getProperty(id).subscribe({
      next: property => {
        this.property = property;
        this.loadLandlord(property.landlord);
        this.loadReviews(property._id!);
        this.loadMap(property);
        this.cdr.markForCheck();
      },
      error: () => {
        this.message = 'Property not found.';
        this.cdr.markForCheck();
      }
    });
  }

  private loadLandlord(id: string) {
    this.landlordService.getLandlords().subscribe(list => {
      this.landlord = list.find(l => l._id === id) ?? null;
      this.cdr.markForCheck();
    });
  }

  // Shows the property on a Google Map. Uses the place Google found when the
  // property was saved, or the typed address for older listings.
  private loadMap(property: Property) {
    this.propertyService.getMapsEmbedKey().subscribe({
      next: ({ key }) => {
        const place = property.location?.placeId
          ? 'place_id:' + property.location.placeId
          : [property.address, property.city, property.state, property.zip].join(', ');
        const url = 'https://www.google.com/maps/embed/v1/place?key=' + encodeURIComponent(key)
          + '&q=' + encodeURIComponent(place);
        this.mapUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
        this.cdr.markForCheck();
      },
      error: () => {
        this.mapError = 'The map is unavailable right now.';
        this.cdr.markForCheck();
      }
    });
  }

  // Reviews for this property (Giovanni's Review Management data)
  private loadReviews(id: string) {
    this.reviewService.getReviews(id).subscribe(list => {
      this.reviews = list;
      this.cdr.markForCheck();
    });
  }

  // Average overall rating, rounded to one decimal (e.g. 4.5)
  get averageRating(): number {
    if (!this.reviews.length) return 0;
    const total = this.reviews.reduce((sum, r) => sum + Number(r.overallRating), 0);
    return Math.round((total / this.reviews.length) * 10) / 10;
  }

  editProperty() {
    this.router.navigate(['/properties'], { queryParams: { edit: this.property!._id } });
  }

  // Archive listing? [D] -> Listing archived (hidden from search)
  archiveProperty() {
    if (!confirm('Archive ' + this.property!.address + '?')) return;
    this.propertyService.updateProperty(this.property!._id!, { isArchived: true }).subscribe(updated => {
      this.property = updated;
      this.message = updated.address + ' was archived.';
      this.cdr.markForCheck();
    });
  }

  restoreProperty() {
    this.propertyService.updateProperty(this.property!._id!, { isArchived: false }).subscribe(updated => {
      this.property = updated;
      this.message = updated.address + ' was restored.';
      this.cdr.markForCheck();
    });
  }
}
