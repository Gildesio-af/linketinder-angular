import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { signal } from '@angular/core';
import { BehaviorSubject, Subject, of } from 'rxjs';
import { CompanyCandidates } from './company-candidates';
import { SkillsChart } from '../../components/skills-chart/skills-chart';
import { AuthSession } from '../../../../core/auth/auth-session';
import { CompanySkillsApiService } from '../../data-access/company-skills-api.service';
import { CandidatesApi } from '../../../candidates/data-access/candidates-api';
import { CompanyLikesApiService } from '../../data-access/company-likes-api.service';
import type { SkillCount } from '../../models/skill-count';

describe('CompanyCandidates', () => {
  const params = new BehaviorSubject(convertToParamMap({ companyId: 'company-1' }));
  const token = signal<string | null>('test-token');
  const load = vi.fn();

  beforeEach(() => {
    params.next(convertToParamMap({ companyId: 'company-1' }));
    token.set('test-token');
    load.mockReset();
    TestBed.configureTestingModule({
      imports: [CompanyCandidates],
      providers: [
        { provide: ActivatedRoute, useValue: { paramMap: params } },
        { provide: AuthSession, useValue: { token } },
        { provide: CompanySkillsApiService, useValue: { load } },
        {
          provide: CandidatesApi,
          useValue: {
            list: () =>
              of({
                content: [
                  { id: 'candidate-1', description: 'Desenvolvedora', skills: [], addresses: [] },
                ],
                page: { number: 0, size: 20, totalPages: 1, totalElements: 1 },
              }),
          },
        },
        { provide: CompanyLikesApiService, useValue: { list: () => of([]) } },
      ],
    });
    TestBed.overrideComponent(SkillsChart, { set: { template: '' } });
    vi.spyOn(SkillsChart.prototype, 'ngAfterViewInit').mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it('shows loading and API counts independently from the candidates', async () => {
    const response = new Subject<readonly SkillCount[]>();
    load.mockReturnValue(response);
    const fixture = TestBed.createComponent(CompanyCandidates);
    await fixture.whenStable();
    expect(load).toHaveBeenCalledWith('company-1', 'test-token');
    expect(fixture.nativeElement.textContent).toContain('Carregando competências');
    expect(fixture.nativeElement.querySelector('app-candidate-card')).toBeTruthy();
    response.next([{ id: 'sql', name: 'SQL', count: 0 }]);
    await fixture.whenStable();
    expect(fixture.componentInstance.skills()).toEqual([{ id: 'sql', name: 'SQL', count: 0 }]);
    expect(fixture.nativeElement.querySelector('app-skills-chart')).toBeTruthy();
  });

  it('clears stale counts and recovers from errors when the company changes', async () => {
    const response = new Subject<readonly SkillCount[]>();
    load.mockReturnValueOnce(response).mockReturnValue(of([]));
    const fixture = TestBed.createComponent(CompanyCandidates);
    await fixture.whenStable();
    response.error(new Error('failed'));
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain(
      'Não foi possível carregar as competências',
    );
    params.next(convertToParamMap({ companyId: 'company-2' }));
    await fixture.whenStable();
    expect(load).toHaveBeenLastCalledWith('company-2', 'test-token');
    expect(fixture.componentInstance.skillsError()).toBeNull();
    expect(fixture.componentInstance.skills()).toEqual([]);
  });

  it('cancels obsolete requests when the route changes', async () => {
    const first = new Subject<readonly SkillCount[]>();
    const second = new Subject<readonly SkillCount[]>();
    load.mockReturnValueOnce(first).mockReturnValueOnce(second);
    const fixture = TestBed.createComponent(CompanyCandidates);
    await fixture.whenStable();
    params.next(convertToParamMap({ companyId: 'company-2' }));
    await fixture.whenStable();
    first.next([{ name: 'Old', count: 5 }]);
    expect(fixture.componentInstance.skills()).toEqual([]);
    second.next([{ id: 'new', name: 'New', count: 2 }]);
    await fixture.whenStable();
    expect(fixture.componentInstance.skills()[0].name).toBe('New');
  });

  it.each(['token', 'companyId'])('avoids requests when %s is missing', async (missing) => {
    if (missing === 'token') token.set(null);
    else params.next(convertToParamMap({}));
    const fixture = TestBed.createComponent(CompanyCandidates);
    await fixture.whenStable();
    expect(load).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
  });
});
