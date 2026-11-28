import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../../../environments/environment';
import { AddressCreate } from './address-create';

const countryPage = {
  content: [{ id: 'br', name: 'Brasil', code: 'BR' }],
  page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
};
describe('AddressCreate', () => {
  let fixture: ComponentFixture<AddressCreate>;
  let http: HttpTestingController;
  const base = environment.apiUrl;
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [AddressCreate],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(AddressCreate);
    fixture.componentRef.setInput('token', 'test-token');
    fixture.componentRef.setInput('userId', 'company-1');
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => http.verify());

  it('requires nonblank city, state and country and enforces every optional length', () => {
    http.expectOne(`${base}/core/countries?page=0`).flush(countryPage);
    const component = fixture.componentInstance;
    expect(component.address().invalid()).toBe(true);
    component.draft.update((value) => ({
      ...value,
      city: 'Fortaleza',
      state: 'CE',
      countryId: 'br',
    }));
    expect(component.address().invalid()).toBe(false);
    const valid = component.draft();
    for (const field of component.fields) {
      component.draft.set({ ...valid, [field.key]: 'x'.repeat(field.max + 1) });
      expect(component.address().invalid()).toBe(true);
    }
    component.draft.set({ ...valid, city: '  ' });
    expect(component.address().invalid()).toBe(true);
    component.save(new Event('submit'));
    http.expectNone(`${base}/core/addresses`);
  });

  it('retries loading countries after errors', () => {
    http.expectOne(`${base}/core/countries?page=0`).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar os países');
    fixture.componentInstance.retryCountries();
    http.expectOne(`${base}/core/countries?page=0`).flush(countryPage);
    expect(fixture.componentInstance.countries()).toEqual(countryPage.content);
  });

  it('preserves the draft after save errors and prevents duplicate submissions', () => {
    http.expectOne(`${base}/core/countries?page=0`).flush(countryPage);
    const component = fixture.componentInstance;
    component.draft.update((value) => ({
      ...value,
      city: 'Fortaleza',
      state: 'CE',
      countryId: 'br',
    }));
    component.save(new Event('submit'));
    component.save(new Event('submit'));
    http.expectOne(`${base}/core/addresses`).flush({}, { status: 500, statusText: 'Error' });
    expect(component.saving()).toBe(false);
    expect(component.draft().city).toBe('Fortaleza');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível salvar o endereço');
  });
});
