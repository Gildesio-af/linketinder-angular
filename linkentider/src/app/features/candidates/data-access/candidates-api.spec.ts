import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CandidatesApi } from './candidates-api';

describe('CandidatesApi', () => {
  let service: CandidatesApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CandidatesApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
