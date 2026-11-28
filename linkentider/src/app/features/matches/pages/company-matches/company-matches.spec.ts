import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthSession } from '../../../../core/auth/auth-session';
import { environment } from '../../../../../environments/environment';
import { routes } from '../../../../app.routes';
import { CompanyMatches } from './company-matches';

describe('CompanyMatches', () => {
  let fixture: ComponentFixture<CompanyMatches>;
  let http: HttpTestingController;
  let token: ReturnType<typeof signal<string | null>>;
  const match = { id: 'match-1', candidateId: 'candidate-1', companyId: 'company-1', jobId: 'job-1', createdAt: '2026-11-27T12:00:00' };
  const candidate = { id: 'candidate-1', name: 'Ana', lastName: 'Silva', email: 'ana@example.com', description: 'Desenvolvedora', birthDate: '1995-01-15', skills: [{ skillId: 'java', skillName: 'Java', level: 'ADVANCED' }] };
  const job = { id: 'job-1', name: 'Backend Java', description: 'APIs REST', addressId: 'address-1', publisherId: 'company-1', skills: [] };

  beforeEach(async () => {
    token = signal<string | null>('test-token');
    await TestBed.configureTestingModule({
      imports: [CompanyMatches],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes), {
        provide: AuthSession, useValue: { token, companyId: signal('company-1') },
      }],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CompanyMatches);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  function respondToList() {
    const request = http.expectOne(`${environment.apiUrl}/core/matches?page=0`);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush({ content: [match], page: { number: 0, size: 20, totalElements: 1, totalPages: 1 } });
  }

  it('loads matches, authenticated details and displays contact and job', () => {
    expect(fixture.nativeElement.textContent).toContain('Carregando matches');
    respondToList();
    const candidateRequest = http.expectOne(`${environment.apiUrl}/core/candidates/candidate-1`);
    const jobRequest = http.expectOne(`${environment.apiUrl}/core/jobs/job-1`);
    expect(candidateRequest.request.headers.get('Authorization')).toBe('Bearer test-token');
    expect(jobRequest.request.headers.get('Authorization')).toBe('Bearer test-token');
    candidateRequest.flush(candidate);
    jobRequest.flush(job);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ana Silva');
    expect(fixture.nativeElement.textContent).toContain('Backend Java');
    expect(fixture.nativeElement.textContent).toContain('Java — ADVANCED');
    expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('mailto:ana@example.com');
  });

  it('loads all pages before requesting candidate and job details', () => {
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({
      content: [match], page: { number: 0, size: 1, totalElements: 2, totalPages: 2 },
    });
    http.expectNone(`${environment.apiUrl}/core/candidates/candidate-1`);
    const nextPage = http.expectOne(`${environment.apiUrl}/core/matches?page=1`);
    expect(nextPage.request.headers.get('Authorization')).toBe('Bearer test-token');
    nextPage.flush({
      content: [{ ...match, id: 'match-2', candidateId: 'candidate-2', jobId: 'job-2' }],
      page: { number: 1, size: 1, totalElements: 2, totalPages: 2 },
    });
    for (const id of ['candidate-1', 'candidate-2']) {
      http.expectOne(`${environment.apiUrl}/core/candidates/${id}`).flush({ ...candidate, id });
    }
    for (const id of ['job-1', 'job-2']) {
      http.expectOne(`${environment.apiUrl}/core/jobs/${id}`).flush({ ...job, id });
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-match-card').length).toBe(2);
  });

  it('shows an error when a later page fails', () => {
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({
      content: [match], page: { number: 0, size: 1, totalElements: 2, totalPages: 2 },
    });
    http.expectOne(`${environment.apiUrl}/core/matches?page=1`).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Não foi possível');
    expect(fixture.nativeElement.querySelectorAll('app-match-card').length).toBe(0);
  });

  it('shows the empty state without requesting details', () => {
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({ content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Você ainda não tem matches.');
  });

  it('allows retry after a list error', () => {
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain('Não foi possível');
    fixture.nativeElement.querySelector('button').click();
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({ content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Você ainda não tem matches.');
  });

  it.each(['candidate', 'job'])('keeps the match visible when %s details fail', (resource) => {
    respondToList();
    const candidateRequest = http.expectOne(`${environment.apiUrl}/core/candidates/candidate-1`);
    const jobRequest = http.expectOne(`${environment.apiUrl}/core/jobs/job-1`);
    if (resource === 'candidate') {
      candidateRequest.flush({}, { status: 404, statusText: 'Not Found' });
      jobRequest.flush(job);
    } else {
      candidateRequest.flush(candidate);
      jobRequest.flush({}, { status: 404, statusText: 'Not Found' });
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-match-card')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain(resource === 'candidate' ? 'Backend Java' : 'Ana Silva');
    expect(fixture.nativeElement.textContent).toContain('Não foi possível carregar');
  });

  it('clears matches when the session ends', async () => {
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({ content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } });
    token.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Entre na sua conta');
    http.expectNone(`${environment.apiUrl}/core/matches?page=0`);
  });

  it('opens the matches page through the company layout', async () => {
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({ content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } });
    fixture.destroy();
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/companies/matches');
    http.expectOne(`${environment.apiUrl}/core/matches?page=0`).flush({ content: [], page: { number: 0, size: 20, totalElements: 0, totalPages: 0 } });
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/companies/matches');
    expect(harness.routeNativeElement?.querySelector('a[aria-current="page"]')?.textContent).toContain('Meus Matches');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Meus Matches');
  });
});
