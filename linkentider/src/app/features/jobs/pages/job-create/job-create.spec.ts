import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../../../app.routes';
import { AuthSession } from '../../../../core/auth/auth-session';
import { environment } from '../../../../../environments/environment';
import { JobCreate } from './job-create';

const address = {
  id: 'address-1',
  userId: 'company-1',
  cep: '60000-000',
  street: 'Rua Central',
  number: '10',
  complement: '',
  neighborhood: 'Centro',
  city: 'Fortaleza',
  state: 'CE',
  countryId: 'br',
  countryName: 'Brasil',
  countryCode: 'BR',
};
const job = {
  id: 'job-1',
  name: 'Desenvolvedor Angular',
  description: 'Desenvolver aplicações.',
  addressId: address.id,
  publisherId: 'company-1',
  skills: [],
};
const emptyPage = { content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } };

describe('JobCreate', () => {
  let fixture: ComponentFixture<JobCreate>;
  let http: HttpTestingController;
  let token: ReturnType<typeof signal<string | null>>;
  const base = environment.apiUrl;

  beforeEach(async () => {
    token = signal<string | null>('test-token');
    TestBed.configureTestingModule({
      imports: [JobCreate],
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { token, companyId: signal('company-1') } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(JobCreate);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => http.verify());

  function loadAddresses() {
    const request = http.expectOne(`${base}/core/addresses/user/company-1`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush([address]);
    fixture.detectChanges();
  }

  function fillJob() {
    fixture.componentInstance.draft.set({
      name: job.name,
      description: job.description,
      addressId: address.id,
    });
    fixture.detectChanges();
  }

  async function createJob() {
    loadAddresses();
    fillJob();
    fixture.componentInstance.saveJob(new Event('submit'));
    const request = http.expectOne(`${base}/core/jobs`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: job.name,
      description: job.description,
      addressId: address.id,
    });
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush(job, { status: 201, statusText: 'Created' });
    fixture.detectChanges();
    await fixture.whenStable();
    http.expectOne(`${base}/skill/skills?page=0`).flush(emptyPage);
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('loads company addresses and summarizes the available options', () => {
    expect(fixture.nativeElement.textContent).toContain('Carregando endereços');
    loadAddresses();
    const option = fixture.nativeElement.querySelector('#job-address option[value="address-1"]');
    expect(option.textContent).toContain('Rua Central, 10');
    expect(option.textContent).toContain('Fortaleza / CE');
    expect(fixture.nativeElement.querySelector('button[form="job-details"]').disabled).toBe(true);
  });

  it('rejects whitespace names, missing addresses and names longer than 100 characters', () => {
    loadAddresses();
    for (const value of [
      { name: '   ', description: job.description, addressId: address.id },
      { name: 'x'.repeat(101), description: job.description, addressId: address.id },
      { name: job.name, description: '   ', addressId: address.id },
      { name: job.name, description: job.description, addressId: '' },
    ]) {
      fixture.componentInstance.draft.set(value);
      fixture.componentInstance.saveJob(new Event('submit'));
    }
    http.expectNone(`${base}/core/jobs`);
  });

  it('creates the job once without publisherId and advances to the skill step', async () => {
    await createJob();
    fixture.componentInstance.saveJob(new Event('submit'));
    http.expectNone(`${base}/core/jobs`);
    expect(fixture.nativeElement.textContent).toContain('Adicione as competências');
    expect(fixture.componentInstance.createdJob()?.id).toBe('job-1');
    expect(fixture.nativeElement.querySelector('h2')).toBe(document.activeElement);
  });

  it('blocks duplicate job submissions and recovers from creation failure', () => {
    loadAddresses();
    fillJob();
    fixture.componentInstance.saveJob(new Event('submit'));
    fixture.componentInstance.saveJob(new Event('submit'));
    http.expectOne(`${base}/core/jobs`).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível avançar');
    expect(fixture.componentInstance.savingJob()).toBe(false);
    expect(fixture.componentInstance.createdJob()).toBeNull();
  });

  it('shows address failures with a working retry and empty state', () => {
    http
      .expectOne(`${base}/core/addresses/user/company-1`)
      .flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar os endereços');
    fixture.componentInstance.retryAddresses();
    http.expectOne(`${base}/core/addresses/user/company-1`).flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Sua empresa ainda não tem endereços');
  });

  it('creates an address using the logged-in company and selects its returned ID', async () => {
    loadAddresses();
    fixture.componentInstance.showAddressForm.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const countries = http.expectOne(`${base}/core/countries?page=0`);
    countries.flush({
      content: [{ id: 'br', name: 'Brasil', code: 'BR' }],
      page: { number: 0, size: 1, totalElements: 2, totalPages: 2 },
    });
    http.expectOne(`${base}/core/countries?page=1`).flush({
      content: [{ id: 'pt', name: 'Portugal', code: 'PT' }],
      page: { number: 1, size: 1, totalElements: 2, totalPages: 2 },
    });
    fixture.detectChanges();
    for (const [id, value] of [
      ['address-city', 'Lisboa'],
      ['address-state', 'Lisboa'],
    ]) {
      const input = fixture.nativeElement.querySelector(`#${id}`);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const select = fixture.nativeElement.querySelector('#address-country');
    select.value = 'pt';
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    await fixture.whenStable();
    const form = fixture.nativeElement.querySelector('app-address-create form');
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    const request = http.expectOne(`${base}/core/addresses`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toMatchObject({
      userId: 'company-1',
      city: 'Lisboa',
      state: 'Lisboa',
      countryId: 'pt',
    });
    request.flush(
      {
        ...address,
        id: 'new-address',
        city: 'Lisboa',
        state: 'Lisboa',
        countryId: 'pt',
        countryName: 'Portugal',
      },
      { status: 201, statusText: 'Created' },
    );
    fixture.detectChanges();
    expect(fixture.componentInstance.draft().addressId).toBe('new-address');
    expect(fixture.nativeElement.querySelector('app-address-create')).toBeNull();
  });

  it('saves associations sequentially and retries only the failed and remaining skills', async () => {
    await createJob();
    const component = fixture.componentInstance;
    component.selectedSkills.set([
      { skillId: 'angular', name: 'Angular', level: 'ADVANCED' },
      { skillId: 'java', name: 'Java', level: 'INTERMEDIATE' },
      { skillId: 'sql', name: 'SQL', level: 'BEGINNER' },
    ]);
    component.finish();
    component.finish();
    const first = http.expectOne(`${base}/skill/jobs/job-1/skills`);
    expect(first.request.body).toEqual({ skillId: 'angular', level: 'ADVANCED' });
    expect(first.request.method).toBe('POST');
    expect(first.request.headers.get('Authorization')).toBe('Bearer test-token');
    first.flush(null);
    const second = http.expectOne(`${base}/skill/jobs/job-1/skills`);
    expect(second.request.body.skillId).toBe('java');
    second.flush({}, { status: 500, statusText: 'Error' });
    http.expectNone(`${base}/skill/jobs/job-1/skills`);
    expect(component.savedSkillIds()).toEqual(new Set(['angular']));
    expect(component.completed()).toBe(false);
    component.finish();
    const retry = http.expectOne(`${base}/skill/jobs/job-1/skills`);
    expect(retry.request.body.skillId).toBe('java');
    retry.flush(null);
    const third = http.expectOne(`${base}/skill/jobs/job-1/skills`);
    expect(third.request.body.skillId).toBe('sql');
    third.flush(null);
    fixture.detectChanges();
    expect(component.completed()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Vaga criada com sucesso');
    http.expectNone(`${base}/core/jobs`);
  });

  it('requires a level for every selected skill and allows finishing with no skills', async () => {
    await createJob();
    fixture.componentInstance.selectedSkills.set([
      { skillId: 'angular', name: 'Angular', level: '' },
    ]);
    fixture.componentInstance.finish();
    expect(fixture.componentInstance.completed()).toBe(false);
    http.expectNone(`${base}/skill/jobs/job-1/skills`);
    fixture.componentInstance.selectedSkills.set([]);
    fixture.componentInstance.finish();
    expect(fixture.componentInstance.completed()).toBe(true);
  });

  it('starts another job with empty values and untouched validation state', async () => {
    await createJob();
    const component = fixture.componentInstance;
    component.details.name().markAsTouched();
    component.finish();
    component.newJob();
    expect(component.createdJob()).toBeNull();
    expect(component.draft()).toEqual({ name: '', description: '', addressId: '' });
    expect(component.details.name().touched()).toBe(false);
    expect(component.selectedSkills()).toEqual([]);
  });

  it('opens the lazy job creation route and highlights its company navigation link', async () => {
    loadAddresses();
    fixture.destroy();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/companies/jobs/create');
    http.expectOne(`${base}/core/addresses/user/company-1`).flush([address]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('app-job-create h1')?.textContent).toBe(
      'Criar vaga',
    );
    expect(
      harness.routeNativeElement?.querySelector('a[aria-current="page"]')?.textContent,
    ).toContain('Criar Vaga');
  });

  it('clears state and cancels a pending association when the session ends', async () => {
    await createJob();
    fixture.componentInstance.selectedSkills.set([
      { skillId: 'angular', name: 'Angular', level: 'ADVANCED' },
    ]);
    fixture.componentInstance.finish();
    const request = http.expectOne(`${base}/skill/jobs/job-1/skills`);
    token.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(request.cancelled).toBe(true);
    expect(fixture.componentInstance.completed()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Entre com uma conta de empresa');
  });
});
