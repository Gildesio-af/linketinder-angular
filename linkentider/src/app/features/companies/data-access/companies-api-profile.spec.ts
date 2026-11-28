import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../../environments/environment';
import { CompaniesApiService } from './companies-api.service';

describe('CompaniesApiService profile operations', () => {
  let api: CompaniesApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(CompaniesApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the authenticated profile endpoints and typed update body', () => {
    api.getProfile('company-1', 'token').subscribe();
    const get = http.expectOne(`${environment.apiUrl}/core/companies/company-1`);
    expect(get.request.method).toBe('GET');
    expect(get.request.headers.get('Authorization')).toBe('Bearer token');
    get.flush({});

    const update = { name: 'Acme', email: 'acme@example.com', description: 'Empresa', cnpj: '123' };
    api.updateProfile(update, 'token').subscribe();
    const put = http.expectOne(`${environment.apiUrl}/core/companies`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(update);
    expect(put.request.headers.get('Authorization')).toBe('Bearer token');
    put.flush({});

    api.deleteProfile('token').subscribe();
    const remove = http.expectOne(`${environment.apiUrl}/core/companies`);
    expect(remove.request.method).toBe('DELETE');
    expect(remove.request.headers.get('Authorization')).toBe('Bearer token');
    remove.flush(null);
  });
});
