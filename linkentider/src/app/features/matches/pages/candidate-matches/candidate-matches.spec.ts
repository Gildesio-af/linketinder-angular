import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { AuthSession } from '../../../../core/auth/auth-session';
import { environment } from '../../../../../environments/environment';
import { CandidateMatches } from './candidate-matches';

const url = environment.apiUrl;
const match = { id: 'match-1', candidateId: 'candidate-1', companyId: 'company-1', jobId: 'job-1', createdAt: '2026-11-27T12:00:00Z' };
const company = { id: 'company-1', name: 'Empresa teste', email: 'contato@example.com', description: 'Tecnologia', cnpj: 'cnpj-confidencial', addresses: [] };
const job = { id: 'job-1', name: 'Backend Java', description: 'APIs REST', addressId: 'address-1', publisherId: 'publisher-1', skills: [{ skillId: 'java', skillName: 'Java', level: 'ADVANCED' }] };
const page = (content: readonly unknown[], number = 0, totalPages = 1) => ({ content, page: { number, size: 1, totalPages, totalElements: totalPages } });

describe('CandidateMatches', () => {
  let fixture: ComponentFixture<CandidateMatches>;
  let http: HttpTestingController;
  let token: ReturnType<typeof signal<string | null>>;
  beforeEach(async () => {
    token = signal<string | null>('token');
    TestBed.configureTestingModule({ imports: [CandidateMatches], providers: [provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthSession, useValue: { token, payload: signal({ sub: 'candidate-1' }) } },
    ] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CandidateMatches);
    await fixture.whenStable();
  });
  afterEach(() => http.verify());
  function details(failed = false) {
    const companyRequest = http.expectOne(`${url}/core/companies/company-1`);
    const jobRequest = http.expectOne(`${url}/core/jobs/job-1`);
    expect(companyRequest.request.headers.get('Authorization')).toBe('Bearer token');
    expect(jobRequest.request.headers.get('Authorization')).toBe('Bearer token');
    if (failed) companyRequest.flush({}, { status: 403, statusText: 'Forbidden' });
    else companyRequest.flush(company);
    jobRequest.flush(job);
  }
  it('displays company contact, job, skills and match date for the current candidate', async () => {
    expect(fixture.componentInstance.loading()).toBe(true);
    http.expectOne(`${url}/core/matches?page=0`).flush(page([match, { ...match, id: 'other', candidateId: 'other', companyId: 'other-company' }]));
    details();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelectorAll('app-candidate-match-card')).toHaveLength(1);
    expect(element.textContent).toContain('Empresa teste');
    expect(element.textContent).toContain('Backend Java');
    expect(element.textContent).toContain('Java');
    expect(element.textContent).not.toContain('cnpj-confidencial');
    expect(element.querySelector('a')?.getAttribute('href')).toBe('mailto:contato@example.com');
    expect(element.querySelector('time')?.getAttribute('datetime')).toBe(match.createdAt);
  });
  it('loads all pages before requesting details', async () => {
    http.expectOne(`${url}/core/matches?page=0`).flush(page([], 0, 2));
    http.expectNone(`${url}/core/jobs/job-1`);
    http.expectOne(`${url}/core/matches?page=1`).flush(page([match], 1, 2));
    details();
    await fixture.whenStable();
    expect(fixture.componentInstance.matches()).toHaveLength(1);
  });
  it('preserves job details when the company is unavailable', async () => {
    http.expectOne(`${url}/core/matches?page=0`).flush(page([match])); details(true);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Empresa indisponível');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Backend Java');
    expect(fixture.componentInstance.error()).toBe('');
  });
  it('shows empty state without fetching details', async () => {
    http.expectOne(`${url}/core/matches?page=0`).flush(page([]));
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Você ainda não tem matches');
  });
  it('recovers after an error through the refresh button', async () => {
    http.expectOne(`${url}/core/matches?page=0`).flush({}, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(fixture.componentInstance.error()).toBeTruthy();
    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();
    http.expectOne(`${url}/core/matches?page=0`).flush(page([match])); details();
    await fixture.whenStable();
    expect(fixture.componentInstance.error()).toBe('');
    expect(fixture.componentInstance.matches()).toHaveLength(1);
  });
  it('cancels pending details and clears matches when the session ends', async () => {
    http.expectOne(`${url}/core/matches?page=0`).flush(page([match]));
    const companyRequest = http.expectOne(`${url}/core/companies/company-1`);
    const jobRequest = http.expectOne(`${url}/core/jobs/job-1`);
    token.set(null);
    await fixture.whenStable();
    expect(companyRequest.cancelled).toBe(true);
    expect(jobRequest.cancelled).toBe(true);
    expect(fixture.componentInstance.matches()).toEqual([]);
    expect(fixture.componentInstance.error()).toContain('Entre na sua conta');
  });
});
