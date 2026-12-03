import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AddressCheck, AddressSuggestion, Amenities, Property, PropertyService } from './property.service';
import { Landlord, LandlordService } from '../landlord-profile/landlord.service';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  selector: 'app-property-listing',
  styleUrl: './property-listing.css',
  templateUrl: './property-listing.html',
})
export class PropertyListing implements OnInit {
private propertyService = inject(PropertyService);
private landlordService = inject(LandlordService);
private cdr = inject(ChangeDetectorRef);
private router = inject(Router);
private route = inject(ActivatedRoute);

propertyForm = new FormGroup({
   address: new FormControl('', [Validators.required]),
    city: new FormControl('', [Validators.required]),
    state: new FormControl('', [Validators.required]),
    zip: new FormControl('', [Validators.required, Validators.pattern(/^\d{5}$/)]),
    propertyType: new FormControl('', [Validators.required]),
    rentPrice: new FormControl('', [Validators.required, Validators.min(100)]),
    beds: new FormControl('', [Validators.required]),
    baths: new FormControl('', [Validators.required]),
    amenities: new FormGroup({
      dishwasher: new FormControl(false),
      basement: new FormControl(false),
      fireplace: new FormControl(false),
      laundry: new FormControl(false),
      closet: new FormControl(false),
      hardwood: new FormControl(false),
      pool: new FormControl(false),
      porch: new FormControl(false),
      deck: new FormControl(false),
      gated: new FormControl(false),
      playground: new FormControl(false),
    }),
    landlord: new FormControl('', [Validators.required]),
});

get address() {
  return this.propertyForm.get('address')!;
}

get city() {
  return this.propertyForm.get('city')!;
}

get state() {
  return this.propertyForm.get('state')!;
}

get zip() {
  return this.propertyForm.get('zip')!;
}

get propertyType() {
  return this.propertyForm.get('propertyType')!;
}

get rentPrice() {
  return this.propertyForm.get('rentPrice')!;
}

get beds() {
  return this.propertyForm.get('beds')!;
}

get baths() {
  return this.propertyForm.get('baths')!;
}

get landlord() {
  return this.propertyForm.get('landlord')!;
}

properties: Property[] = [];
landlords: Landlord[] = [];

// null = Add mode, otherwise the MongoDB _id of the property being edited.
editingId: string | null = null;

showArchived = false;
message = '';
isError = false; // shows the message in red

// Google Maps API: result of "Verify Address with Google Maps"
addressCheck: AddressCheck | null = null;
mapsError = '';
verifying = false;

// Google Places address autocomplete (dropdown under Property Address)
suggestions: AddressSuggestion[] = [];
activeSuggestion = -1;
private placesSession = crypto.randomUUID(); // groups typing + pick into one Google billing session
private autocompleteTimer: ReturnType<typeof setTimeout> | undefined;

// Property Search [R]: text typed in the search box
searchText = '';

// The Add/Edit form only opens when needed (no search results, or Edit),
// so the page starts with the address search like the user flow.
showForm = false;

private scrollToForm() {
  setTimeout(() => document.getElementById('property-form')?.scrollIntoView({ behavior: 'smooth' }));
}


ngOnInit() {
  this.restoreDraft();
  this.loadProperties();
  this.loadLandlords();
}

// "Add a Landlord": save what's typed so far, then open Landlord Profiles.
addLandlord() {
  this.propertyService.draft = {
    values: this.propertyForm.getRawValue(),
    editingId: this.editingId,
    landlordIds: this.landlords.map(l => l._id!),
  };
  this.router.navigate(['/landlords']);
}

// Coming back from Landlord Profiles: put the unfinished form back.
private landlordIdsBeforeDraft: string[] | null = null;

private restoreDraft() {
  const draft = this.propertyService.draft;
  if (draft) {
    this.propertyForm.setValue(draft.values);
    this.editingId = draft.editingId;
    this.showForm = true;
    this.landlordIdsBeforeDraft = draft.landlordIds;
    this.message = 'Welcome back! Your property details were saved. Check the landlord and click Save.';
    this.propertyService.draft = null;
  }
}

// After the landlord list reloads, pre-select the landlord that was just added.
private selectNewLandlord() {
  if (!this.landlordIdsBeforeDraft) return;
  const added = this.activeLandlords.filter(l => !this.landlordIdsBeforeDraft!.includes(l._id!));
  if (added.length > 0 && !this.landlord.value) {
    this.landlord.setValue(added[added.length - 1]._id!);
  }
  this.landlordIdsBeforeDraft = null;
}

// READ: get all properties from MongoDB
loadProperties() {
  this.propertyService.getProperties().subscribe({
    next: data => {
      this.properties = data;
      this.openEditFromDetails();
      this.cdr.markForCheck();
    },
    error: () => {
      this.message = 'Could not load properties. Is the server running?';
      this.cdr.markForCheck();
    }
  });
}

// Landlord dropdown: active landlords from Taylor's Landlords collection
loadLandlords() {
  this.landlordService.getLandlords().subscribe(data => {
    this.landlords = data;
    this.selectNewLandlord();
    this.cdr.markForCheck();
  });
}

get activeLandlords(): Landlord[] {
  return this.landlords.filter(l => !l.isArchived);
}

landlordName(id: string): string {
  return this.landlords.find(l => l._id === id)?.landlordName ?? 'Unknown';
}

// Read + Property Search: hide archived (unless Show Archived) and match the search text
// against the address, city, state or zip.
get visibleProperties(): Property[] {
  const search = this.searchText.trim().toLowerCase();
  return this.properties.filter(p =>
    (this.showArchived || !p.isArchived) &&
    (!search || [p.address, p.city, p.state, p.zip].join(' ').toLowerCase().includes(search))
  );
}

// Live duplicate check on the form: existing listings whose street address
// starts with what has been typed (and has the same zip, once a zip is entered).
get possibleDuplicates(): Property[] {
  const clean = (t: string | null | undefined) => String(t ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const typed = clean(this.address.value);
  if (typed.length < 5) return [];
  const zip = this.zip.value;
  return this.properties.filter(p =>
    p._id !== this.editingId &&
    clean(p.address).startsWith(typed) &&
    (!zip || zip.length < 5 || p.zip === zip)
  );
}

// "No properties found": start a new listing with what was searched filled into
// the matching field, since search covers street, city, state or zip.
addFromSearch() {
  const text = this.searchText.trim();
  this.cancelEdit();
  this.showForm = true;
  // A 5-digit search can only be a zip code; anything else goes in Address
  // (street names and city names can't be told apart reliably).
  if (/^\d{5}$/.test(text)) {
    this.propertyForm.patchValue({ zip: text });
  } else {
    this.propertyForm.patchValue({ address: text });
  }
  this.searchText = '';
  this.scrollToForm();
}

// Google Maps API: ask the server to geocode the address typed in the form.
verifyAddress() {
  const { address, city, state, zip } = this.propertyForm.getRawValue();
  if (!address) {
    this.address.markAsTouched();
    return;
  }
  this.verifying = true;
  this.addressCheck = null;
  this.mapsError = '';
  this.propertyService.verifyAddress({ address, city: city ?? '', state: state ?? '', zip: zip ?? '' }).subscribe({
    next: result => {
      this.addressCheck = result;
      this.verifying = false;
      this.cdr.markForCheck();
    },
    error: err => {
      this.mapsError = 'Google Maps is unavailable right now: ' + (err?.error?.message ?? 'is the server running?');
      this.verifying = false;
      this.cdr.markForCheck();
    }
  });
}

// Places Autocomplete: wait until the user pauses typing (300 ms), then ask for suggestions.
onAddressInput() {
  clearTimeout(this.autocompleteTimer);
  this.addressCheck = null;
  const text = (this.address.value ?? '').trim();
  if (text.length < 3) {
    this.suggestions = [];
    return;
  }
  this.autocompleteTimer = setTimeout(() => {
    this.propertyService.autocompleteAddress(text, this.placesSession).subscribe({
      next: list => {
        this.suggestions = list;
        this.activeSuggestion = -1;
        this.mapsError = '';
        this.cdr.markForCheck();
      },
      error: err => {
        this.suggestions = [];
        this.mapsError = 'Address suggestions are unavailable right now: ' + (err?.error?.message ?? 'is the server running?');
        this.cdr.markForCheck();
      }
    });
  }, 300);
}

// Arrow keys move through the dropdown, Enter picks, Escape closes it.
onAddressKeydown(event: KeyboardEvent) {
  if (!this.suggestions.length) return;
  if (event.key === 'ArrowDown') {
    this.activeSuggestion = (this.activeSuggestion + 1) % this.suggestions.length;
    event.preventDefault();
  } else if (event.key === 'ArrowUp') {
    this.activeSuggestion = (this.activeSuggestion - 1 + this.suggestions.length) % this.suggestions.length;
    event.preventDefault();
  } else if (event.key === 'Enter' && this.activeSuggestion >= 0) {
    this.pickSuggestion(this.suggestions[this.activeSuggestion]);
    event.preventDefault();
  } else if (event.key === 'Escape') {
    this.suggestions = [];
  }
}

// Close the dropdown when the field loses focus (after a click on a suggestion has registered).
closeSuggestions() {
  setTimeout(() => {
    this.suggestions = [];
    this.cdr.markForCheck();
  }, 200);
}

// Picking a suggestion fills street, city, state and zip from Google Place Details.
pickSuggestion(suggestion: AddressSuggestion) {
  this.suggestions = [];
  clearTimeout(this.autocompleteTimer);
  this.propertyService.getPlaceAddress(suggestion.placeId, this.placesSession).subscribe({
    next: place => {
      this.propertyForm.patchValue({
        address: place.address || suggestion.mainText,
        city: place.city,
        state: place.state,
        zip: place.zip,
      });
      this.addressCheck = { found: true, location: place };
      this.mapsError = '';
      this.placesSession = crypto.randomUUID(); // the session ends once a place is picked
      this.cdr.markForCheck();
    },
    error: err => {
      this.mapsError = 'Google Maps could not load that address: ' + (err?.error?.message ?? 'is the server running?');
      this.cdr.markForCheck();
    }
  });
}

// Fill city, state and zip with the values Google Maps returned.
useGoogleAddress() {
  const loc = this.addressCheck?.location;
  if (!loc) return;
  this.propertyForm.patchValue({ city: loc.city, state: loc.state, zip: loc.zip });
}

private clearMapsCheck() {
  this.addressCheck = null;
  this.mapsError = '';
  this.suggestions = [];
}

// "+ Add Property" button: open an empty form.
addProperty() {
  this.cancelEdit();
  this.showForm = true;
  this.scrollToForm();
}

// CREATE and UPDATE share one Save button.
onSubmit(){

   if (this.propertyForm.invalid) {
    this.propertyForm.markAllAsTouched();
    return;
  }

  const formValue = this.propertyForm.getRawValue();
  const property: Partial<Property> = {
    ...formValue,
    rentPrice: Number(formValue.rentPrice),
    // Unchecked boxes come back as null after a form reset; store them as false.
    amenities: Object.fromEntries(Object.entries(formValue.amenities).map(([k, v]) => [k, !!v])) as unknown as Amenities,
    beds: Number(formValue.beds),
    baths: Number(formValue.baths),
  } as Partial<Property>;

  if (this.editingId === null) {
    this.propertyService.createProperty(property).subscribe({
      next: saved => this.saved(formValue.address + ' was added.', saved),
      error: err => this.showError(err)
    });
  } else {
    this.propertyService.updateProperty(this.editingId, property).subscribe({
      next: saved => this.saved(formValue.address + ' was updated.', saved),
      error: err => this.showError(err)
    });
  }
}

// The form only closes once the server has saved the property, so a Google Maps
// or duplicate error leaves the user's input in place to fix.
private saved(text: string, saved: Property) {
  this.isError = false;
  this.message = text + (saved.mapsWarning ? ' ' + saved.mapsWarning : '');
  this.editingId = null;
  this.showForm = false;
  this.propertyForm.reset();
  this.clearMapsCheck();
  this.loadProperties();
}

// Edit button on the Property Details page opens /properties?edit=<id>
private openEditFromDetails() {
  const id = this.route.snapshot.queryParamMap.get('edit');
  const property = this.properties.find(p => p._id === id);
  if (property) {
    this.editProperty(property);
    this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }
}

// Edit: load the selected property into the form.
// Numbers are turned back into strings so the dropdowns select the right option.
editProperty(property: Property) {
  this.editingId = property._id ?? null;
  this.propertyForm.setValue({
    address: property.address,
    city: property.city,
    state: property.state,
    zip: property.zip,
    propertyType: property.propertyType,
    rentPrice: String(property.rentPrice),
    beds: String(property.beds),
    baths: String(property.baths),
    amenities: { ...property.amenities },
    landlord: property.landlord,
  });
  this.message = '';
  this.isError = false;
  this.clearMapsCheck();
  this.showForm = true;
  this.scrollToForm();
}

cancelEdit() {
  this.clearMapsCheck();
  this.isError = false;
  this.editingId = null;
  this.showForm = false;
  this.propertyForm.reset();
  this.message = '';
}

// DELETE (soft delete): archive after the user confirms, as in the user flow.
archiveProperty(property: Property) {
  if (!confirm('Archive ' + property.address + '?')) {
    return;
  }
  this.propertyService.updateProperty(property._id!, { isArchived: true }).subscribe(() => {
    if (this.editingId === property._id) {
      this.cancelEdit();
    }
    this.isError = false;
    this.message = property.address + ' was archived.';
    this.loadProperties();
  });
}

restoreProperty(property: Property) {
  this.propertyService.updateProperty(property._id!, { isArchived: false }).subscribe(() => {
    this.isError = false;
    this.message = property.address + ' was restored.';
    this.loadProperties();
  });
}

private showError(err: any) {
  this.isError = true;
  this.message = 'Save failed: ' + (err?.error?.message ?? 'is the server running?');
  this.cdr.markForCheck();
}

}
