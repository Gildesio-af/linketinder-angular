import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { AuthSession } from '../../../../core/auth/auth-session';
import { environment } from '../../../../../environments/environment';
import { CompanySkillsApiService } from '../../data-access/company-skills-api.service';
import { SkillsChart } from '../../components/skills-chart/skills-chart';
import { CompanyCandidates } from './company-candidates';

const candidate = {
  id: 'candidate-1',
  name: 'Ana',
  lastName: 'Silva',
  email: 'ana@example.com',
  cpf: 'private',
  description: 'Desenvolvedora',
  birthDate: '1995-01-01',
  skills: [{ skillId: 'java', skillName: 'Java', level: 'ADVANCED' }],
  addresses: [
    {
      id: 'address-1',
      userId: 'candidate-1',
      cep: '',
      street: '',
      number: '',
      complement: '',
      neighborhood: '',
      city: 'São Paulo',
      state: 'SP',
      countryId: 'br',
      countryName: 'Brasil',
      countryCode: 'BR',
    },
  ],
};
const metadata = (number = 0, totalPages = 1) => ({
  number,
  size: 1,
  totalPages,
  totalElements: totalPages,
});

describe('CompanyCandidates HTTP integration', () => {
  let fixture: ComponentFixture<CompanyCandidates>;
  let http: HttpTestingController;
  let token: ReturnType<typeof signal<string | null>>;
  const base = environment.apiUrl;

  beforeEach(async () => {
    token = signal<string | null>('test-token');
    TestBed.configureTestingModule({
      imports: [CompanyCandidates],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthSession, useValue: { token } },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: of(convertToParamMap({ companyId: 'company-1' })) },
        },
        { provide: CompanySkillsApiService, useValue: { load: () => of([]) } },
      ],
    });
    TestBed.overrideComponent(SkillsChart, { set: { template: '' } });
    vi.spyOn(SkillsChart.prototype, 'ngAfterViewInit').mockImplementation(() => {});
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(CompanyCandidates);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  function load(liked = false, totalPages = 1) {
    const candidates = http.expectOne(`${base}/core/candidates?page=0`);
    expect(candidates.request.headers.get('Authorization')).toBe('Bearer test-token');
    candidates.flush({ content: [candidate], page: metadata(0, totalPages) });
    http.expectOne(`${base}/core/companies/likes?page=0`).flush({
      content: liked ? [{ companyId: 'company-1', candidateId: candidate.id }] : [],
      page: metadata(),
    });
    fixture.detectChanges();
  }

  it('shows loading, anonymized API data and locations', () => {
    expect(fixture.nativeElement.textContent).toContain('Carregando candidatos');
    load();
    expect(fixture.nativeElement.textContent).toContain('Candidato #001');
    expect(fixture.nativeElement.textContent).toContain('SP — Brasil');
    expect(fixture.nativeElement.textContent).not.toContain('ana@example.com');
    expect(fixture.nativeElement.textContent).not.toContain('private');
  });

  it('reads all like pages to identify previously liked candidates', () => {
    http
      .expectOne(`${base}/core/candidates?page=0`)
      .flush({ content: [candidate], page: metadata() });
    http
      .expectOne(`${base}/core/companies/likes?page=0`)
      .flush({ content: [], page: metadata(0, 2) });
    expect(fixture.componentInstance.loadingCandidates()).toBe(true);
    http.expectOne(`${base}/core/companies/likes?page=1`).flush({
      content: [{ companyId: 'company-1', candidateId: candidate.id }],
      page: metadata(1, 2),
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.btn-interest').textContent).toContain(
      'Remover interesse',
    );
  });

  it('posts interest once, waits for confirmation and supports DELETE', () => {
    load();
    const button = fixture.nativeElement.querySelector('.btn-interest');
    button.click();
    fixture.componentInstance.onInterest(candidate.id);
    fixture.detectChanges();
    expect(button.disabled).toBe(true);
    expect(fixture.componentInstance.candidates()[0].liked).toBe(false);
    const post = http.expectOne(`${base}/core/companies/likes/${candidate.id}`);
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toBeNull();
    expect(post.request.headers.get('Authorization')).toBe('Bearer test-token');
    post.flush(null);
    fixture.detectChanges();
    expect(button.textContent).toContain('Remover interesse');
    button.click();
    const deletion = http.expectOne(`${base}/core/companies/likes/${candidate.id}`);
    expect(deletion.request.method).toBe('DELETE');
    expect(deletion.request.headers.get('Authorization')).toBe('Bearer test-token');
    deletion.flush(null);
    fixture.detectChanges();
    expect(button.textContent).toContain('Demonstrar interesse');
  });

  it.each([false, true])(
    'keeps confirmed state on mutation failure (liked: %s) and retries',
    (liked) => {
      load(liked);
      fixture.nativeElement.querySelector('.btn-interest').click();
      http
        .expectOne(`${base}/core/companies/likes/${candidate.id}`)
        .flush({}, { status: 500, statusText: 'Error' });
      fixture.detectChanges();
      expect(fixture.componentInstance.candidates()[0].liked).toBe(liked);
      expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
        'Não foi possível',
      );
      expect(fixture.componentInstance.pendingLikes().size).toBe(0);
      fixture.nativeElement.querySelector('.btn-interest').click();
      http.expectOne(`${base}/core/companies/likes/${candidate.id}`).flush(null);
      fixture.detectChanges();
      expect(fixture.componentInstance.candidates()[0].liked).toBe(!liked);
      expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    },
  );

  it('navigates candidate pages and restores likes from the backend', async () => {
    load(false, 2);
    fixture.componentInstance.changePage(1);
    fixture.detectChanges();
    await fixture.whenStable();
    http
      .expectOne(`${base}/core/candidates?page=1`)
      .flush({
        content: [{ ...candidate, id: 'candidate-2', addresses: [] }],
        page: metadata(1, 2),
      });
    http.expectOne(`${base}/core/companies/likes?page=0`).flush({ content: [], page: metadata() });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Candidato #002');
    expect(fixture.nativeElement.textContent).toContain('Página 2 de 2');
    expect(fixture.nativeElement.querySelectorAll('.pagination button')[1].disabled).toBe(true);
  });

  it('shows an empty state', () => {
    http.expectOne(`${base}/core/candidates?page=0`).flush({ content: [], page: metadata(0, 0) });
    http
      .expectOne(`${base}/core/companies/likes?page=0`)
      .flush({ content: [], page: metadata(0, 0) });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nenhum candidato disponível');
  });

  it.each(['candidates', 'likes'])(
    'blocks incorrect like states when %s fails and allows retry',
    (resource) => {
      const candidates = http.expectOne(`${base}/core/candidates?page=0`);
      const likes = http.expectOne(`${base}/core/companies/likes?page=0`);
      if (resource === 'candidates') {
        likes.flush({ content: [], page: metadata() });
        candidates.flush({}, { status: 500, statusText: 'Error' });
      } else {
        candidates.flush({ content: [candidate], page: metadata() });
        likes.flush({}, { status: 500, statusText: 'Error' });
      }
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('app-candidate-card')).toBeNull();
      expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
      fixture.nativeElement.querySelector('button').click();
      load();
    },
  );

  it('clears data and cancels pending writes when the session ends', async () => {
    load();
    fixture.componentInstance.onInterest(candidate.id);
    const request = http.expectOne(`${base}/core/companies/likes/${candidate.id}`);
    token.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(request.cancelled).toBe(true);
    expect(fixture.componentInstance.candidates()).toEqual([]);
    expect(fixture.componentInstance.pendingLikes().size).toBe(0);
    expect(fixture.nativeElement.textContent).toContain('Entre na sua conta');
  });
});
