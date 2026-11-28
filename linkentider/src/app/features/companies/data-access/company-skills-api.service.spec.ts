import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CompanySkillsApiService } from './company-skills-api.service';
import { environment } from '../../../../environments/environment';
import type { SkillCount } from '../models/skill-count';

describe('CompanySkillsApiService', () => {
  let api: CompanySkillsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(CompanySkillsApiService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('deduplicates job skills and joins counts by ID, including zero counts', () => {
    let result: readonly SkillCount[] = [];
    api.load('company-1', 'test-token').subscribe((value) => result = value);
    const jobs = http.expectOne(`${environment.apiUrl}/core/jobs/companies/company-1?page=0`);
    expect(jobs.request.method).toBe('GET');
    expect(jobs.request.headers.get('Authorization')).toBe('Bearer test-token');
    jobs.flush({ content: [
      { skills: [{ skillId: 'java', skillName: 'Java' }, { skillId: 'sql', skillName: 'SQL' }] },
      { skills: [{ skillId: 'java', skillName: 'Java' }, { skillId: 'angular', skillName: 'Angular' }] },
    ], page: { number: 0, totalPages: 1 } });
    const counts = http.expectOne((request) => request.url === `${environment.apiUrl}/core/candidates/skills/count`);
    expect(counts.request.params.get('skillIds')).toBe('java,sql,angular');
    expect(counts.request.headers.get('Authorization')).toBe('Bearer test-token');
    counts.flush([{ skillId: 'sql', count: 0 }, { skillId: 'java', count: 3 }]);
    expect(result).toEqual([
      { id: 'java', name: 'Java', count: 3 },
      { id: 'angular', name: 'Angular', count: 0 },
      { id: 'sql', name: 'SQL', count: 0 },
    ]);
  });

  it.each([{ jobs: [] }, { jobs: [{ skills: [] }] }])('skips candidate counts when there are no job skills (%j)', ({ jobs }) => {
    let result: readonly SkillCount[] | undefined;
    api.load('company-1', 'test-token').subscribe((value) => result = value);
    http.expectOne(`${environment.apiUrl}/core/jobs/companies/company-1?page=0`).flush({ content: jobs, page: { number: 0, totalPages: 1 } });
    expect(result).toEqual([]);
    http.expectNone((request) => request.url.includes('/skills/count'));
  });

  it('collects skills from all job pages before requesting candidate counts', () => {
    let result: readonly SkillCount[] = [];
    api.load('company-1', 'test-token').subscribe((value) => result = value);
    http.expectOne(`${environment.apiUrl}/core/jobs/companies/company-1?page=0`).flush({
      content: [{ skills: [{ skillId: 'java', skillName: 'Java' }] }],
      page: { number: 0, totalPages: 2 },
    });
    http.expectNone((request) => request.url.includes('/skills/count'));
    http.expectOne(`${environment.apiUrl}/core/jobs/companies/company-1?page=1`).flush({
      content: [{ skills: [{ skillId: 'sql', skillName: 'SQL' }] }],
      page: { number: 1, totalPages: 2 },
    });
    const counts = http.expectOne((request) => request.url.includes('/skills/count'));
    expect(counts.request.params.get('skillIds')).toBe('java,sql');
    counts.flush([{ skillId: 'sql', count: 2 }, { skillId: 'java', count: 1 }]);
    expect(result.map((item) => item.name)).toEqual(['SQL', 'Java']);
  });

  it.each(['jobs', 'counts'])('propagates errors from %s', (stage) => {
    let status: number | undefined;
    api.load('company-1', 'test-token').subscribe({ error: (error) => status = error.status });
    const jobs = http.expectOne(`${environment.apiUrl}/core/jobs/companies/company-1?page=0`);
    if (stage === 'jobs') {
      jobs.flush({}, { status: 500, statusText: 'Server error' });
    } else {
      jobs.flush({ content: [{ skills: [{ skillId: 'java', skillName: 'Java' }] }], page: { number: 0, totalPages: 1 } });
      http.expectOne((request) => request.url.includes('/skills/count'))
        .flush({}, { status: 500, statusText: 'Server error' });
    }
    expect(status).toBe(500);
  });
});
