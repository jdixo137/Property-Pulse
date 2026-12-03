//Source: https://angular.dev/guide/forms/reactive-forms

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { PropertyListing } from './property-listing';

describe('PropertyListing', () => {
  let component: PropertyListing;
  let fixture: ComponentFixture<PropertyListing>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PropertyListing],
      // The component calls the Express server and reads the route, so the test needs these.
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PropertyListing);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
