import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { NgClass } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Landlord, LandlordService } from './landlord.service';

@Component({
  imports: [ReactiveFormsModule, NgClass, RouterLink],
  selector: 'app-landlord-profile',
  styleUrl: './landlord-profile.css',
  templateUrl: './landlord-profile.html',
})
export class LandlordProfile implements OnInit {
  private landlordService = inject(LandlordService);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  landlords: Landlord[] = [];
  editingId: string | null = null;
  selectedId: string | null = null;
  showArchived = false;
  message = '';
  isError = false;

  landlordForm = new FormGroup({
    landlordName: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(2)] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{3}-\d{3}-\d{4}$/)] }),
    propertiesOwned: new FormControl(0, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
  });

  get landlordName() { return this.landlordForm.controls.landlordName; }
  get email() { return this.landlordForm.controls.email; }
  get phone() { return this.landlordForm.controls.phone; }
  get propertiesOwned() { return this.landlordForm.controls.propertiesOwned; }

  ngOnInit() {
    // "View Landlord" on a property's details page opens that landlord's profile
    this.selectedId = this.route.snapshot.queryParamMap.get('landlord');
    this.loadLandlords();
  }

  private showMessage(text: string, isError = false) {
    this.message = text;
    this.isError = isError;
    this.cdr.markForCheck();
  }

  // READ: get all landlords, with reputation scores and properties, from MongoDB
  loadLandlords() {
    this.landlordService.getLandlords().subscribe({
      next: data => {
        this.landlords = data;
        this.cdr.markForCheck();
      },
      error: () => this.showMessage('Could not load landlords. Is the server running?', true)
    });
  }

  // CREATE and UPDATE
  onSubmit() {
    if (this.landlordForm.invalid) {
      this.landlordForm.markAllAsTouched();
      return;
    }

    const formValue = this.landlordForm.getRawValue();
    const request = this.editingId === null
      ? this.landlordService.createLandlord(formValue)
      : this.landlordService.updateLandlord(this.editingId, formValue);
    const action = this.editingId === null ? 'added' : 'updated';

    request.subscribe({
      next: () => {
        this.editingId = null;
        this.landlordForm.reset();
        this.showMessage(`${formValue.landlordName} was ${action}.`);
        this.loadLandlords();
      },
      error: () => this.showMessage('The landlord could not be saved. Check the server and try again.', true)
    });
  }

  editLandlord(landlord: Landlord) {
    this.editingId = landlord._id ?? null;
    this.landlordForm.setValue({
      landlordName: landlord.landlordName,
      email: landlord.email,
      phone: landlord.phone,
      propertiesOwned: landlord.propertiesOwned
    });
    this.message = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit() {
    this.editingId = null;
    this.landlordForm.reset();
    this.message = '';
  }

  // READ: open one landlord's profile with reputation and associated properties
  viewLandlord(landlord: Landlord) {
    this.selectedId = landlord._id ?? null;
    setTimeout(() => document.getElementById('landlord-details')?.scrollIntoView({ behavior: 'smooth' }), 50);
  }

  closeProfile() {
    this.selectedId = null;
  }

  get selectedLandlord(): Landlord | null {
    return this.landlords.find(l => l._id === this.selectedId) ?? null;
  }

  // DELETE (soft delete): archive and restore
  archiveLandlord(landlord: Landlord) {
    this.landlordService.updateLandlord(landlord._id!, { isArchived: true }).subscribe({
      next: () => {
        this.showMessage(`${landlord.landlordName} was archived.`);
        this.loadLandlords();
      },
      error: () => this.showMessage('The landlord could not be archived. Try again.', true)
    });
  }

  restoreLandlord(landlord: Landlord) {
    this.landlordService.updateLandlord(landlord._id!, { isArchived: false }).subscribe({
      next: () => {
        this.showMessage(`${landlord.landlordName} was restored.`);
        this.loadLandlords();
      },
      error: () => this.showMessage('The landlord could not be restored. Try again.', true)
    });
  }

  get visibleLandlords(): Landlord[] {
    return this.landlords.filter(landlord => this.showArchived || !landlord.isArchived);
  }

  toggleArchived() {
    this.showArchived = !this.showArchived;
  }

  getRatingClass(landlord: Landlord): string {
    if (landlord.totalReviews === 0) return 'rating-none';
    if (landlord.averageRating >= 4) return 'rating-high';
    if (landlord.averageRating >= 3) return 'rating-mid';
    return 'rating-low';
  }
}
