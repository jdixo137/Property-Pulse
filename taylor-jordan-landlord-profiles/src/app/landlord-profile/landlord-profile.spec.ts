import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LandlordProfile } from './landlord-profile';

describe('LandlordProfile', () => {
  let component: LandlordProfile;
  let fixture: ComponentFixture<LandlordProfile>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandlordProfile],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LandlordProfile);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
