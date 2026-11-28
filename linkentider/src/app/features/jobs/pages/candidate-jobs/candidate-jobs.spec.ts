import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { AuthSession } from '../../../../core/auth/auth-session';
import { environment } from '../../../../../environments/environment';
import { CandidateJobs } from './candidate-jobs';

const url = environment.apiUrl;
const job = (id: string, skillId = 'java') => ({
  id,
  name: `Vaga ${id}`,
  description: 'Desenvolvimento',
  addressId: 'private-address',
  publisherId: 'private-company',
  skills: [{ skillId, skillName: skillId, level: 'ADVANCED' }],
});
const page = (content: readonly unknown[], number = 0, totalPages = 1) => ({
  content,
  page: { number, totalPages, size: 1, totalElements: totalPages },
});

describe('CandidateJobs HTTP integration', () => {
  let fixture: ComponentFixture<CandidateJobs>;
  let http: HttpTestingController;
  let token: ReturnType<typeof signal<string | null>>;
  beforeEach(async () => {
    token = signal<string | null>('token');
    TestBed.configureTestingModule({
      imports: [CandidateJobs],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthSession,
          useValue: { token, payload: signal({ sub: 'candidate-1', role: 'ROLE_CANDIDATE' }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CandidateJobs);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => http.verify());
  async function load(skillsError = false) {
    http.expectOne(`${url}/core/jobs?page=0`).flush(page([job('one'), job('two', 'sql')]));
    http.expectOne(`${url}/core/jobs/likes?page=0`).flush(
      page([
        { candidateId: 'candidate-1', jobId: 'one' },
        { candidateId: 'other', jobId: 'two' },
      ]),
    );
    const skills = http.expectOne(`${url}/skill/users/skills/candidate-1`);
    if (skillsError) skills.flush({}, { status: 500, statusText: 'Error' });
    else
      skills.flush([
        { userId: 'candidate-1', skillId: 'java', skillName: 'Java', level: 'BEGINNER' },
      ]);
    await fixture.whenStable();
    flushAddress();
    await fixture.whenStable();
  }
  function flushAddress(failed = false) {
    const request = http.expectOne(`${url}/core/addresses/private-address`);
    expect(request.request.method).toBe('GET');
    expect(request.request.headers.get('Authorization')).toBe('Bearer token');
    if (failed) request.flush({}, { status: 403, statusText: 'Forbidden' });
    else
      request.flush({
        id: 'private-address',
        userId: 'private-company',
        street: 'Rua confidencial',
        number: '123',
        city: 'São Paulo',
        state: 'SP',
        countryName: 'Brasil',
      });
  }
  it('shows only city, state and country below the job name', async () => {
    await load();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('.job-heading')?.textContent).toContain('São Paulo / SP — Brasil');
    expect(element.textContent).not.toContain('Rua confidencial');
    expect(element.textContent).not.toContain('private-company');
    expect(element.querySelector('.job-heading')?.firstElementChild?.tagName).toBe('H2');
  });
  it('keeps jobs and likes available when the address lookup fails', async () => {
    await load();
    fixture.componentInstance.reload();
    http.expectOne(`${url}/core/jobs?page=0`).flush(page([job('one')]));
    http.expectOne(`${url}/core/jobs/likes?page=0`).flush(page([]));
    http.expectOne(`${url}/skill/users/skills/candidate-1`).flush([]);
    await fixture.whenStable();
    flushAddress(true);
    await fixture.whenStable();
    expect(fixture.componentInstance.error()).toBe('');
    expect(fixture.componentInstance.jobs()).toHaveLength(1);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Localização indisponível',
    );
  });
  it('filters by a shared skill ID and only marks the current candidate likes', async () => {
    expect(fixture.componentInstance.loading()).toBe(true);
    await load();
    const component = fixture.componentInstance;
    expect(component.visibleJobs()).toHaveLength(2);
    expect([...component.likedIds()]).toEqual(['one']);
    component.recommended.set(true);
    await fixture.whenStable();
    expect(component.visibleJobs().map((item) => item.id)).toEqual(['one']);
    const html = (fixture.nativeElement as HTMLElement).textContent;
    expect(html).not.toContain('private-company');
    expect(html).not.toContain('private-address');
  });
  it('loads all pages before filtering recommendations', async () => {
    http.expectOne(`${url}/core/jobs?page=0`).flush(page([job('one', 'sql')], 0, 2));
    const second = http.expectOne(`${url}/core/jobs?page=1`);
    expect(second.request.headers.get('Authorization')).toBe('Bearer token');
    second.flush(page([job('two')], 1, 2));
    http.expectOne(`${url}/core/jobs/likes?page=0`).flush(page([], 0, 2));
    http
      .expectOne(`${url}/core/jobs/likes?page=1`)
      .flush(page([{ candidateId: 'candidate-1', jobId: 'two' }], 1, 2));
    http.expectOne(`${url}/skill/users/skills/candidate-1`).flush([{ skillId: 'java' }]);
    await fixture.whenStable();
    flushAddress();
    await fixture.whenStable();
    fixture.componentInstance.recommended.set(true);
    expect(fixture.componentInstance.visibleJobs().map((item) => item.id)).toEqual(['two']);
    expect(fixture.componentInstance.likedIds().has('two')).toBe(true);
  });
  it('uses POST and DELETE, prevents duplicate writes, and keeps state on failure', async () => {
    await load();
    const component = fixture.componentInstance;
    component.toggleLike('two');
    component.toggleLike('two');
    const like = http.expectOne(`${url}/core/jobs/likes/two`);
    expect(like.request.method).toBe('POST');
    expect(like.request.body).toBeNull();
    expect(component.likedIds().has('two')).toBe(false);
    like.flush(null);
    expect(component.likedIds().has('two')).toBe(true);
    component.toggleLike('two');
    const dislike = http.expectOne(`${url}/core/jobs/likes/two`);
    expect(dislike.request.method).toBe('DELETE');
    dislike.flush({}, { status: 500, statusText: 'Error' });
    expect(component.likedIds().has('two')).toBe(true);
    expect(component.pending().size).toBe(0);
    expect(component.likeErrors()['two']).toBeTruthy();
    component.toggleLike('two');
    http.expectOne(`${url}/core/jobs/likes/two`).flush(null);
    expect(component.likedIds().has('two')).toBe(false);
  });
  it('keeps all jobs usable when skills fail', async () => {
    await load(true);
    expect(fixture.componentInstance.error()).toBe('');
    expect(fixture.componentInstance.skillsError()).toBeTruthy();
    expect(fixture.componentInstance.visibleJobs()).toHaveLength(2);
  });
  it('shows a recoverable loading error', async () => {
    http.expectOne(`${url}/core/jobs?page=0`).flush({}, { status: 500, statusText: 'Error' });
    http.match(() => true);
    await fixture.whenStable();
    expect(fixture.componentInstance.error()).toBeTruthy();
    expect(fixture.componentInstance.loading()).toBe(false);
    fixture.componentInstance.reload();
    await load();
    expect(fixture.componentInstance.error()).toBe('');
  });
  it('clears data on logout and cancels a pending like', async () => {
    await load();
    fixture.componentInstance.toggleLike('two');
    const request = http.expectOne(`${url}/core/jobs/likes/two`);
    token.set(null);
    await fixture.whenStable();
    expect(request.cancelled).toBe(true);
    expect(fixture.componentInstance.jobs()).toEqual([]);
    expect(fixture.componentInstance.likedIds().size).toBe(0);
  });
  it('shows an empty state', async () => {
    http.expectOne(`${url}/core/jobs?page=0`).flush(page([]));
    http.expectOne(`${url}/core/jobs/likes?page=0`).flush(page([]));
    http.expectOne(`${url}/skill/users/skills/candidate-1`).flush([]);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Nenhuma vaga disponível');
    fixture.componentInstance.recommended.set(true);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhuma vaga com competências',
    );
  });
});
